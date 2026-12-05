import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import type { ClientToServer, EndedEvent, MatchSnapshot, ResolvedEvent, RunupEvent, ServerToClient } from '@pa/shared';
import { KICK_TIME } from '@pa/game-engine';
import { DEFAULT_GEAR, DEFAULT_LOOK } from '@pa/shared';
import { loadConfig, type ServerConfig } from '../src/config';
import { MemoryRepository, TokenTableVerifier } from '../src/repo';
import { createGameServer, type GameServer } from '../src/server';

type Client = Socket<ServerToClient, ClientToServer>;

const cfg: ServerConfig = {
  ...loadConfig({}),
  queueTimeoutMs: 1500,
  aimTimeoutMs: 800,
  reconnectGraceMs: 900,
  runupLeadMs: 50,
  diveNetworkAllowanceMs: 200,
  resultHoldMs: 100,
};

let server: GameServer;
let port: number;
let repo: MemoryRepository;
const tokens = new Map([
  ['tok-ana', 'u-ana'],
  ['tok-beto', 'u-beto'],
  ['tok-caro', 'u-caro'],
  ['tok-sinperfil', 'u-sinperfil'],
]);
const clients: Client[] = [];

function client(token: string): Client {
  const c = connect(`http://localhost:${port}`, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
  clients.push(c);
  return c;
}

function guestClient(guestId: string, extra: Record<string, unknown> = {}): Client {
  const c = connect(`http://localhost:${port}`, { auth: { guest: { guestId, ...extra } }, transports: ['websocket'], reconnection: false, forceNew: true });
  clients.push(c);
  return c;
}

function once<E extends keyof ServerToClient>(c: Client, event: E, filter?: (...a: Parameters<ServerToClient[E]>) => boolean, ms = 6000): Promise<Parameters<ServerToClient[E]>[0]> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout esperando ${String(event)}`)), ms);
    const handler = (...args: Parameters<ServerToClient[E]>) => {
      if (filter && !filter(...args)) return;
      clearTimeout(t);
      c.off(event, handler as never);
      resolve(args[0]);
    };
    c.on(event, handler as never);
  });
}

const connected = (c: Client) => (c.connected ? Promise.resolve() : new Promise<void>((r, j) => { c.once('connect', () => r()); c.once('connect_error', (e) => j(e)); }));

beforeEach(async () => {
  repo = new MemoryRepository();
  for (const [id, name] of [['u-ana', 'Ana'], ['u-beto', 'Beto'], ['u-caro', 'Caro']] as const) {
    repo.profiles.set(id, { userId: id, username: name, avatarId: 'a01', clubId: 'penarol', kit: 'home', guest: false, look: DEFAULT_LOOK, titles: 0, gear: DEFAULT_GEAR });
  }
  repo.profiles.set('u-sinperfil', { userId: 'u-sinperfil', username: null, avatarId: 'a01', clubId: null, kit: 'home', guest: false, look: DEFAULT_LOOK, titles: 0, gear: DEFAULT_GEAR });
  server = createGameServer(cfg, new TokenTableVerifier(tokens), repo);
  port = await server.listen(0);
});

afterEach(async () => {
  for (const c of clients.splice(0)) c.disconnect();
  await server.close();
});

async function pair() {
  const a = client('tok-ana');
  const b = client('tok-beto');
  await Promise.all([connected(a), connected(b)]);
  const sa = once(a, 'match:state');
  const sb = once(b, 'match:state');
  a.emit('queue:join');
  b.emit('queue:join');
  const [stA, stB] = await Promise.all([sa, sb]);
  return { a, b, stA, stB };
}

describe('autenticación', () => {
  it('rechaza conexiones sin token válido', async () => {
    const c = client('token-falso');
    await expect(connected(c)).rejects.toThrow(/no_autenticado/);
  });
  it('rechaza cuentas sin nombre de usuario', async () => {
    const c = client('tok-sinperfil');
    await expect(connected(c)).rejects.toThrow(/perfil_incompleto/);
  });
});

describe('invitados (sin cuenta)', () => {
  it('un invitado puede conectarse y jugar, pero la partida no suma ni se registra', async () => {
    const g = guestClient('invitado-abcdef1234567890', { clubId: 'nacional', kit: 'away' });
    const session = once(g, 'session');
    await connected(g);
    const sess = await session;
    expect(sess.guest).toBe(true);
    expect(sess.username).toMatch(/^Invitado [A-Z0-9]{4}$/);
    const a = client('tok-ana');
    await connected(a);
    const sa = once(a, 'match:state');
    const sg = once(g, 'match:state');
    a.emit('queue:join');
    g.emit('queue:join');
    const [stA, stG] = await Promise.all([sa, sg]);
    expect(stA.ranked).toBe(false);
    expect(stG.ranked).toBe(false);
    const guestPlayer = stG.players[stG.you];
    expect(guestPlayer.guest).toBe(true);
    expect(guestPlayer.clubId).toBe('nacional');
    // Se juega un penal y el invitado abandona: nada se registra.
    const shooterC = stA.shooter === stA.you ? a : g;
    const keeperC = shooterC === a ? g : a;
    const runup = once(keeperC, 'match:runup');
    shooterC.emit('match:shot', { aimU: 0.5, aimV: 0.5, power: 0.5, curve: 0 });
    await runup;
    const resolved = once(a, 'match:resolved');
    keeperC.emit('match:dive', { diveTime: 0.95, dirU: -0.5, dirV: 0.5 });
    await resolved;
    const ended = once(a, 'match:ended');
    g.emit('match:leave');
    const e = (await ended) as EndedEvent;
    expect(e.reason).toBe('abandono');
    expect(e.saved).toBe(false);
    expect(e.points).toBeNull();
    expect(repo.matches).toHaveLength(0);
  });

  it('dos usuarios registrados juegan una partida con puntos', async () => {
    const { stA } = await pair();
    expect(stA.ranked).toBe(true);
    expect(stA.players.every((p) => !p.guest)).toBe(true);
  });

  it('rechaza identificadores de invitado inválidos y club inexistente queda sin club', async () => {
    const bad = guestClient('corto');
    await expect(connected(bad)).rejects.toThrow(/invitado_invalido/);
    const g = guestClient('invitado-0000000000000000', { clubId: 'club-falso' });
    await connected(g);
    const c = client('tok-caro');
    await connected(c);
    const sg = once(g, 'match:state');
    g.emit('queue:join');
    c.emit('queue:join');
    const st = await sg;
    expect(st.players[st.you].clubId).toBeNull();
  });

  it('limita la cantidad de invitados por dirección IP', async () => {
    const list = Array.from({ length: cfg.maxGuestsPerIp }, (_, i) => guestClient(`invitado-limite-${String(i).padStart(8, '0')}`));
    await Promise.all(list.map(connected));
    const extra = guestClient('invitado-limite-extra0000');
    await expect(connected(extra)).rejects.toThrow(/demasiados_invitados/);
  });

  it('con invitados desactivados, se exige cuenta', async () => {
    await server.close();
    server = createGameServer({ ...cfg, allowGuests: false }, new TokenTableVerifier(tokens), repo);
    port = await server.listen(0);
    const g = guestClient('invitado-abcdef1234567890');
    await expect(connected(g)).rejects.toThrow(/no_autenticado/);
  });
});

describe('búsqueda de rivales', () => {
  it('empareja a dos jugadores y asigna turnos', async () => {
    const { stA, stB } = await pair();
    expect(stA.matchId).toBe(stB.matchId);
    expect(stA.you).toBe(0);
    expect(stB.you).toBe(1);
    expect(stA.phase).toBe('aiming');
    expect(stA.shooter).toBe(stB.shooter);
    expect(stA.keeper).toBe(1 - stA.shooter);
    expect(stA.players.map((p) => p.username)).toEqual(['Ana', 'Beto']);
  });

  it('avisa cuando no hay rival en el tiempo configurado y permite cancelar', async () => {
    const c = client('tok-caro');
    await connected(c);
    c.emit('queue:join');
    await once(c, 'queue:timeout');
    const left = once(c, 'queue:left');
    c.emit('queue:leave');
    await left;
    expect(server.stats().queue).toBe(0);
  });
});

describe('partida con autoridad del servidor', () => {
  it('el tiro no se revela hasta que el arquero decide; ambos reciben el mismo resultado', async () => {
    const { a, b, stA } = await pair();
    const shooterC = stA.shooter === 0 ? a : b;
    const keeperC = stA.shooter === 0 ? b : a;
    let leaked = false;
    keeperC.on('match:resolved', () => (leaked = true));
    const runK = once(keeperC, 'match:runup');
    shooterC.emit('match:shot', { aimU: 0.9, aimV: 0.85, power: 0.5, curve: 0 });
    const runup = (await runK) as RunupEvent;
    expect(runup.latestDive).toBeCloseTo(KICK_TIME + 0.08);
    expect(leaked).toBe(false); // el arquero todavía no conoce el tiro
    const r1 = once(a, 'match:resolved');
    const r2 = once(b, 'match:resolved');
    keeperC.emit('match:dive', { diveTime: 0.9, dirU: -0.8, dirV: 0.9 });
    const [ra, rb] = (await Promise.all([r1, r2])) as [ResolvedEvent, ResolvedEvent];
    expect(ra).toEqual(rb);
    expect(ra.shot).toEqual({ aimU: 0.9, aimV: 0.85, power: 0.5, curve: 0 });
    expect(['goal', 'save', 'miss', 'post']).toContain(ra.outcome);
  });

  it('rechaza acciones fuera de turno y datos inválidos', async () => {
    const { a, b, stA } = await pair();
    const keeperC = stA.shooter === 0 ? b : a;
    const shooterC = stA.shooter === 0 ? a : b;
    const e1 = once(keeperC, 'server:error');
    keeperC.emit('match:shot', { aimU: 0, aimV: 0.5, power: 0.5, curve: 0 });
    expect((await e1).message).toMatch(/No te toca/);
    const e2 = once(shooterC, 'server:error');
    shooterC.emit('match:shot', { aimU: 'hack', aimV: 0.5, power: 0.5, curve: 0 } as never);
    expect((await e2).message).toMatch(/inválido/);
  });

  it('si el pateador no patea a tiempo, cuenta como errado', async () => {
    const { a } = await pair();
    const res = (await once(a, 'match:resolved')) as ResolvedEvent;
    expect(res.reason).toBe('timeout');
    expect(res.outcome).toBe('miss');
  });

  it('si el arquero no decide a tiempo, el servidor resuelve igual (arquero quieto)', async () => {
    const { a, b, stA } = await pair();
    const shooterC = stA.shooter === 0 ? a : b;
    const r = once(a, 'match:resolved');
    shooterC.emit('match:shot', { aimU: 0.8, aimV: 0.2, power: 0.5, curve: 0 });
    const res = (await r) as ResolvedEvent;
    expect(res.keeper.diveTime).toBeNull();
  });

  it('una serie completa termina, se guarda y se informa la experiencia', async () => {
    const { a, b } = await pair();
    const byId = new Map<string, Client>([['u-ana', a], ['u-beto', b]]);
    // Cada vez que a alguien le toca patear, patea al ángulo; el arquero no se tira.
    const onState = (c: Client) => (s: MatchSnapshot) => {
      if (s.phase === 'aiming' && s.shooter === s.you) c.emit('match:shot', { aimU: s.you === 0 ? 0.9 : 1.35, aimV: 0.8, power: 0.45, curve: 0 });
    };
    a.on('match:state', onState(a));
    b.on('match:state', onState(b));
    // El primer estado ya llegó: disparar manualmente si corresponde.
    const ended = (await once(a, 'match:ended', undefined, 25000)) as EndedEvent;
    expect(ended.reason).toBe('normal');
    expect(ended.saved).toBe(true);
    expect(ended.points).not.toBeNull();
    expect(ended.points![0]).toBe(-ended.points![1]);
    expect(repo.matches).toHaveLength(1);
    expect(repo.matches[0]!.kicks.length).toBeGreaterThanOrEqual(3);
    expect(byId.size).toBe(2);
  }, 30000);
});

describe('desconexiones', () => {
  it('reconexión: el jugador vuelve a la misma partida con el estado completo', async () => {
    const { a, stA } = await pair();
    const oppNotice = once(a, 'match:opponent');
    clients[1]!.disconnect();
    expect((await oppNotice).connected).toBe(false);
    const back = client('tok-beto');
    const st = (await once(back, 'match:state')) as MatchSnapshot;
    expect(st.matchId).toBe(stA.matchId);
    expect(st.you).toBe(1);
    const reconnectNotice = await once(a, 'match:opponent');
    expect(reconnectNotice.connected).toBe(true);
  });

  it('si no vuelve a tiempo, pierde por desconexión', async () => {
    const { a } = await pair();
    clients[1]!.disconnect();
    const ended = (await once(a, 'match:ended')) as EndedEvent;
    expect(ended.reason).toBe('desconexion');
    expect(ended.winner).toBe(0);
  });

  it('abandono voluntario: gana el rival', async () => {
    const { a, b } = await pair();
    const ended = once(a, 'match:ended');
    b.emit('match:leave');
    const e = (await ended) as EndedEvent;
    expect(e.reason).toBe('abandono');
    expect(e.winner).toBe(0);
    // Sin penales pateados no se registra.
    expect(e.saved).toBe(false);
  });

  it('una sola sesión por usuario: la nueva conexión reemplaza a la anterior', async () => {
    const first = client('tok-ana');
    await connected(first);
    const replaced = once(first, 'server:error');
    const second = client('tok-ana');
    await connected(second);
    expect((await replaced).code).toBe('sesion_reemplazada');
  });
});
