import Fastify, { type FastifyInstance } from 'fastify';
import { Server, type Socket } from 'socket.io';
import { CLUBS, DEFAULT_GEAR, GUEST_ID_RE, guestName, lookFromSeed, type ClientToServer, type ServerToClient } from '@pa/shared';
import type { ServerConfig } from './config';
import type { AuthVerifier, MatchRepository, PlayerProfile } from './repo';
import { Room } from './room';

type GameSocket = Socket<ClientToServer, ServerToClient, Record<string, never>, { userId: string; profile: PlayerProfile; guestIp?: string }>;

interface QueueEntry {
  userId: string;
  joinedAt: number;
  timeoutSent: boolean;
}

export interface GameServer {
  app: FastifyInstance;
  io: Server<ClientToServer, ServerToClient>;
  listen: (port?: number) => Promise<number>;
  close: () => Promise<void>;
  stats: () => { online: number; queue: number; rooms: number };
}

/** Limitador simple por conexión (token bucket). */
function rateLimiter(perSecond: number, burst: number) {
  let tokens = burst;
  let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(burst, tokens + ((now - last) / 1000) * perSecond);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}

export function createGameServer(cfg: ServerConfig, verifier: AuthVerifier, repo: MatchRepository): GameServer {
  const app = Fastify({ logger: false });
  const io = new Server<ClientToServer, ServerToClient>(app.server, {
    cors: { origin: cfg.corsOrigins, methods: ['GET', 'POST'] },
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });

  const log = (msg: string, extra?: object) => console.log(JSON.stringify({ t: new Date().toISOString(), msg, ...extra }));
  /** Conexión activa de cada usuario (una sola por usuario). */
  const sockets = new Map<string, GameSocket>();
  const queue: QueueEntry[] = [];
  const rooms = new Map<string, Room>();
  const roomOf = new Map<string, Room>();

  /** Conexiones de invitado por IP (para limitar abusos). */
  const guestsPerIp = new Map<string, number>();
  const clubIds = new Set(CLUBS.map((c) => c.id));

  const removeFromQueue = (userId: string) => {
    const i = queue.findIndex((q) => q.userId === userId);
    if (i >= 0) queue.splice(i, 1);
  };

  const channelOf = (s: GameSocket) => ({
    emit: (event: keyof ServerToClient, ...args: unknown[]) => (s.emit as (e: string, ...a: unknown[]) => void)(event, ...args),
  });

  const tryMatch = () => {
    while (queue.length >= 2) {
      const a = queue.shift()!;
      const b = queue.shift()!;
      const sa = sockets.get(a.userId);
      const sb = sockets.get(b.userId);
      if (!sa || !sb) {
        if (sa) queue.unshift(a);
        if (sb) queue.unshift(b);
        continue;
      }
      const room = new Room(sa.data.profile, sb.data.profile, cfg, repo, (r) => {
        rooms.delete(r.id);
        for (const uid of r.userIds()) if (roomOf.get(uid) === r) roomOf.delete(uid);
      }, log);
      rooms.set(room.id, room);
      roomOf.set(a.userId, room);
      roomOf.set(b.userId, room);
      log('partida creada', { room: room.id });
      room.start(channelOf(sa), channelOf(sb));
    }
  };

  const queueTicker = setInterval(() => {
    const now = Date.now();
    for (const q of queue) {
      const s = sockets.get(q.userId);
      if (!s) continue;
      const waited = now - q.joinedAt;
      s.emit('queue:status', {
        waitingSeconds: Math.floor(waited / 1000),
        timeoutSeconds: Math.round(cfg.queueTimeoutMs / 1000),
        playersOnline: sockets.size,
      });
      if (!q.timeoutSent && waited >= cfg.queueTimeoutMs) {
        q.timeoutSent = true;
        s.emit('queue:timeout');
      }
    }
  }, 1000);

  // ------------------------------------------------------------ autenticación
  const clientIp = (socket: Socket) => {
    const fwd = socket.handshake.headers['x-forwarded-for'];
    const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim();
    return first || socket.handshake.address || 'desconocida';
  };

  io.use(async (socket, next) => {
    try {
      const auth = (socket.handshake.auth ?? {}) as { token?: unknown; guest?: unknown };
      const token = auth.token;
      // Invitado: sin cuenta, no suma puntos ni estadísticas.
      if ((typeof token !== 'string' || token === '') && auth.guest && typeof auth.guest === 'object') {
        if (!cfg.allowGuests) return next(new Error('no_autenticado'));
        const g = auth.guest as { guestId?: unknown; clubId?: unknown; kit?: unknown };
        if (typeof g.guestId !== 'string' || !GUEST_ID_RE.test(g.guestId)) return next(new Error('invitado_invalido'));
        const ip = clientIp(socket);
        if ((guestsPerIp.get(ip) ?? 0) >= cfg.maxGuestsPerIp) return next(new Error('demasiados_invitados'));
        const clubId = typeof g.clubId === 'string' && clubIds.has(g.clubId) ? g.clubId : null;
        socket.data.userId = `invitado:${g.guestId}`;
        socket.data.profile = {
          userId: socket.data.userId,
          username: guestName(g.guestId),
          avatarId: 'a01',
          clubId,
          kit: g.kit === 'away' ? 'away' : 'home',
          guest: true,
          look: lookFromSeed(g.guestId),
          titles: 0,
          gear: DEFAULT_GEAR,
        };
        socket.data.guestIp = ip;
        return next();
      }
      if (typeof token !== 'string') return next(new Error('no_autenticado'));
      const userId = await verifier.verify(token);
      if (!userId) return next(new Error('no_autenticado'));
      const profile = await repo.getProfile(userId);
      if (!profile?.username) return next(new Error('perfil_incompleto'));
      socket.data.userId = userId;
      socket.data.profile = profile;
      next();
    } catch {
      next(new Error('error_servidor'));
    }
  });

  io.on('connection', (raw) => {
    const socket = raw as GameSocket;
    const { userId, profile } = socket.data;
    const allow = rateLimiter(15, 30);

    // Una sola conexión por usuario: la nueva reemplaza a la anterior.
    const previous = sockets.get(userId);
    if (previous && previous.id !== socket.id) {
      previous.emit('server:error', { code: 'sesion_reemplazada', message: 'Abriste el juego en otra pestaña o dispositivo.' });
      previous.disconnect(true);
    }
    sockets.set(userId, socket);
    const guestIp = socket.data.guestIp;
    if (guestIp) guestsPerIp.set(guestIp, (guestsPerIp.get(guestIp) ?? 0) + 1);
    socket.emit('session', { userId, username: profile.username ?? 'Jugador', guest: profile.guest });

    // Reconexión a una partida en curso.
    const existing = roomOf.get(userId);
    if (existing && !existing.isEnded) {
      const slot = existing.slotOf(userId);
      if (slot !== null) existing.attach(slot, channelOf(socket));
    }

    const guard = (fn: () => void) => () => {
      if (!allow()) return socket.emit('server:error', { code: 'demasiados_mensajes', message: 'Demasiados mensajes.' });
      fn();
    };
    const guardArg = <T>(fn: (arg: T) => void) => (arg: T) => {
      if (!allow()) return socket.emit('server:error', { code: 'demasiados_mensajes', message: 'Demasiados mensajes.' });
      fn(arg);
    };

    socket.on('queue:join', guard(() => {
      const room = roomOf.get(userId);
      if (room && !room.isEnded) {
        const slot = room.slotOf(userId);
        if (slot !== null) socket.emit('match:state', room.snapshotFor(slot));
        return;
      }
      if (!queue.some((q) => q.userId === userId)) queue.push({ userId, joinedAt: Date.now(), timeoutSent: false });
      socket.emit('queue:status', { waitingSeconds: 0, timeoutSeconds: Math.round(cfg.queueTimeoutMs / 1000), playersOnline: sockets.size });
      tryMatch();
    }));

    socket.on('queue:leave', guard(() => {
      removeFromQueue(userId);
      socket.emit('queue:left');
    }));

    const roomAction = (action: (room: Room, slot: 0 | 1) => string | null | void) => {
      const room = roomOf.get(userId);
      if (!room || room.isEnded) return socket.emit('server:error', { code: 'sin_partida', message: 'No estás en una partida.' });
      const slot = room.slotOf(userId);
      if (slot === null) return;
      const err = action(room, slot);
      if (err) socket.emit('server:error', { code: 'accion_invalida', message: err });
    };

    socket.on('match:shot', guardArg((d: unknown) => roomAction((room, slot) => room.onShot(slot, d))));
    socket.on('match:dive', guardArg((d: unknown) => roomAction((room, slot) => room.onDive(slot, d))));
    socket.on('match:leave', guard(() => roomAction((room, slot) => room.onLeave(slot))));

    socket.on('disconnect', () => {
      if (guestIp) {
        const n = (guestsPerIp.get(guestIp) ?? 1) - 1;
        if (n <= 0) guestsPerIp.delete(guestIp);
        else guestsPerIp.set(guestIp, n);
      }
      if (sockets.get(userId)?.id !== socket.id) return; // ya reemplazada
      sockets.delete(userId);
      removeFromQueue(userId);
      const room = roomOf.get(userId);
      if (room && !room.isEnded) {
        const slot = room.slotOf(userId);
        if (slot !== null) room.detach(slot);
      }
    });
  });

  app.get('/health', async () => ({ ok: true, online: sockets.size, queue: queue.length, rooms: rooms.size }));
  app.get('/', async () => ({ name: 'PENALTY ARENA · servidor de partidas', ok: true }));

  return {
    app,
    io,
    listen: async (port = cfg.port) => {
      await app.listen({ port, host: '0.0.0.0' });
      const addr = app.server.address();
      return typeof addr === 'object' && addr ? addr.port : port;
    },
    close: async () => {
      clearInterval(queueTicker);
      io.close();
      await app.close();
    },
    stats: () => ({ online: sockets.size, queue: queue.length, rooms: rooms.size }),
  };
}
