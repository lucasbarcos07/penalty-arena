import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import type { ClientToServer, QueueStatus, ServerToClient } from '@pa/shared';
import { useSession } from '../auth/session';
import { GAME_SERVER_URL } from '../lib/config';
import { supabase } from '../lib/supabase';
import { onlineSender, useGame } from '../game/store';

type GameSocket = Socket<ServerToClient, ClientToServer>;

export type OnlineStatus = 'idle' | 'connecting' | 'ready' | 'error';

interface OnlineState {
  status: OnlineStatus;
  error: string | null;
  slowStart: boolean;
  searching: boolean;
  queue: QueueStatus | null;
  queueTimedOut: boolean;
  connect: () => void;
  joinQueue: () => void;
  leaveQueue: () => void;
  disconnect: () => void;
}

let socket: GameSocket | null = null;
/** Con qué identidad se abrió la conexión actual ("usuario:<id>" o "invitado"). */
let socketIdentity: string | null = null;

const GUEST_ID_KEY = 'pa.guestId';

/** Identificador de invitado guardado en este dispositivo (permite reconectar a la partida). */
export function guestId(): string {
  try {
    const saved = localStorage.getItem(GUEST_ID_KEY);
    if (saved && /^[a-zA-Z0-9-]{16,64}$/.test(saved)) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem(GUEST_ID_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

const currentIdentity = () => {
  const p = useSession.getState().profile;
  return p ? `usuario:${p.id}` : 'invitado';
};
let slowTimer: ReturnType<typeof setTimeout> | null = null;

const ERRORS: Record<string, string> = {
  no_autenticado: 'Tu sesión venció. Volvé a iniciar sesión.',
  perfil_incompleto: 'Tu cuenta no tiene nombre de usuario.',
  error_servidor: 'El servidor tuvo un problema. Probá de nuevo.',
  invitado_invalido: 'No se pudo entrar como invitado. Recargá la página.',
  demasiados_invitados: 'Hay demasiadas partidas de invitado abiertas desde tu conexión. Cerrá alguna o creá una cuenta.',
};

export const onlineAvailable = () => GAME_SERVER_URL.length > 0;

export const useOnline = create<OnlineState>()((set, get) => ({
  status: 'idle',
  error: null,
  slowStart: false,
  searching: false,
  queue: null,
  queueTimedOut: false,

  connect: () => {
    if (!onlineAvailable()) {
      set({ status: 'error', error: 'El servidor online todavía no está publicado.' });
      return;
    }
    const identity = currentIdentity();
    if (socket?.connected && socketIdentity === identity) {
      set({ status: 'ready', error: null });
      return;
    }
    if (socket) socket.disconnect();
    socketIdentity = identity;
    set({ status: 'connecting', error: null, slowStart: false });
    // Los servidores gratuitos "duermen" sin uso: el primer arranque puede tardar.
    if (slowTimer) clearTimeout(slowTimer);
    slowTimer = setTimeout(() => {
      if (get().status === 'connecting') set({ slowStart: true });
    }, 3500);

    const s: GameSocket = io(GAME_SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
      timeout: 60000,
      auth: (cb) => {
        if (socketIdentity === 'invitado') {
          const { guest } = useSession.getState();
          cb({ guest: { guestId: guestId(), clubId: guest.clubId, kit: guest.preferredKit } });
          return;
        }
        void supabase()
          .auth.getSession()
          .then(({ data }) => cb({ token: data.session?.access_token ?? '' }));
      },
    });
    socket = s;

    s.on('connect', () => {
      set({ status: 'ready', error: null, slowStart: false });
      // Si estábamos buscando rival cuando se cortó, volvemos a la cola.
      if (get().searching) s.emit('queue:join');
    });
    s.on('connect_error', (err) => {
      const msg = ERRORS[err.message] ?? 'No se pudo conectar con el servidor de partidas.';
      if (ERRORS[err.message]) {
        s.disconnect();
        set({ status: 'error', error: msg, searching: false });
      } else if (get().status !== 'ready') {
        set({ status: 'connecting', error: msg });
      }
    });
    s.on('disconnect', (reason) => {
      if (reason === 'io client disconnect') set({ status: 'idle' });
      else set({ status: 'connecting' });
    });

    s.on('queue:status', (q) => set({ queue: q }));
    s.on('queue:timeout', () => set({ queueTimedOut: true }));
    s.on('queue:left', () => set({ searching: false, queue: null, queueTimedOut: false }));

    s.on('match:state', (snap) => {
      set({ searching: false, queue: null, queueTimedOut: false });
      useGame.getState().applyOnlineSnapshot(snap);
    });
    s.on('match:runup', (e) => useGame.getState().onlineRunup(e));
    s.on('match:resolved', (e) => useGame.getState().onlineResolved(e));
    s.on('match:opponent', (e) => useGame.getState().setOpponentConnected(e.connected, e.graceSeconds));
    s.on('match:ended', (e) => {
      useGame.getState().onlineEnded(e);
      void useSession.getState().refresh();
    });
    s.on('server:error', (e) => {
      if (e.code === 'sesion_reemplazada') set({ status: 'error', error: e.message, searching: false });
      else console.warn('Servidor:', e.message);
    });

    onlineSender.shot = (d) => s.emit('match:shot', d);
    onlineSender.dive = (d) => s.emit('match:dive', d);
    onlineSender.leave = () => s.emit('match:leave');
  },

  joinQueue: () => {
    set({ searching: true, queueTimedOut: false, queue: null });
    if (socket?.connected && socketIdentity === currentIdentity()) socket.emit('queue:join');
    else get().connect();
  },

  leaveQueue: () => {
    set({ searching: false, queue: null, queueTimedOut: false });
    socket?.emit('queue:leave');
  },

  disconnect: () => {
    socket?.disconnect();
    socket = null;
    socketIdentity = null;
    set({ status: 'idle', searching: false, queue: null, queueTimedOut: false });
  },
}));
