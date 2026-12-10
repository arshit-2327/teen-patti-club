import { create } from 'zustand';
import type { RoomConfig, RoomCredentials, RoomStateView } from '../types/game';
import { soundEngine } from '../utils/sound';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'info' | 'error' | 'success';
}

interface GameStore {
  credentials: RoomCredentials | null;
  roomState: RoomStateView | null;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
  kickedReason: string | null;
  toasts: ToastItem[];
  muted: boolean;
  animationsEnabled: boolean;
  ws: WebSocket | null;

  addToast: (message: string, variant?: ToastItem['variant']) => void;
  removeToast: (id: string) => void;
  toggleMute: () => void;
  toggleAnimations: () => void;
  setCredentials: (creds: RoomCredentials | null) => void;
  connectWebSocket: (creds: RoomCredentials) => void;
  disconnectWebSocket: () => void;
  sendAction: (type: string, payload?: Record<string, unknown>) => void;
  updateConfig: (config: RoomConfig) => void;
  clearKicked: () => void;
}

let heartbeatTimer: number | null = null;
let reconnectTimer: number | null = null;

function makeActionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useGameStore = create<GameStore>((set, get) => ({
  credentials: null,
  roomState: null,
  connectionStatus: 'disconnected',
  kickedReason: null,
  toasts: [],
  muted: false,
  animationsEnabled: true,
  ws: null,

  addToast: (message, variant = 'info') => {
    const id = makeActionId();
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, variant }] }));
    window.setTimeout(() => get().removeToast(id), 3800);
  },

  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  toggleMute: () =>
    set((s) => {
      const next = !s.muted;
      soundEngine.muted = next;
      return { muted: next };
    }),

  toggleAnimations: () => set((s) => ({ animationsEnabled: !s.animationsEnabled })),

  setCredentials: (creds) => set({ credentials: creds }),

  clearKicked: () => set({ kickedReason: null }),

  connectWebSocket: (creds) => {
    const prev = get().ws;
    if (prev && (prev.readyState === WebSocket.OPEN || prev.readyState === WebSocket.CONNECTING)) {
      prev.close();
    }
    if (heartbeatTimer) window.clearInterval(heartbeatTimer);
    if (reconnectTimer) window.clearTimeout(reconnectTimer);

    set({ credentials: creds, connectionStatus: 'connecting', kickedReason: null });

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?roomCode=${encodeURIComponent(creds.roomCode)}&playerId=${encodeURIComponent(creds.playerId)}&sessionToken=${encodeURIComponent(creds.sessionToken)}`;
    const socket = new WebSocket(url);

    socket.onopen = () => {
      set({ connectionStatus: 'connected', ws: socket });
      heartbeatTimer = window.setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'PING' }));
        }
      }, 15000);
    };

    socket.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'STATE') {
        const prevPhase = get().roomState?.phase;
        const nextState: RoomStateView = msg.state;
        if (prevPhase !== 'PLAYING' && nextState.phase === 'PLAYING') {
          soundEngine.playDeal();
        } else if (prevPhase === 'PLAYING' && nextState.phase === 'SHOWDOWN') {
          soundEngine.playWin();
        }
        set({ roomState: nextState });
      } else if (msg.type === 'ERROR') {
        get().addToast(msg.message, 'error');
      } else if (msg.type === 'KICKED') {
        set({ kickedReason: msg.message, credentials: null, roomState: null, connectionStatus: 'disconnected' });
        socket.close();
      } else if (msg.type === 'LEFT_ROOM') {
        set({ credentials: null, roomState: null, connectionStatus: 'disconnected' });
        socket.close();
      }
    };

    socket.onclose = (ev) => {
      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
      const currentCreds = get().credentials;
      if (currentCreds && !get().kickedReason && ev.code !== 1000 && ev.code !== 1008) {
        set({ connectionStatus: 'reconnecting', ws: null });
        reconnectTimer = window.setTimeout(() => {
          const latest = get().credentials;
          if (latest) get().connectWebSocket(latest);
        }, 2000);
      } else {
        set({ connectionStatus: 'disconnected', ws: null });
      }
    };

    set({ ws: socket });
  },

  disconnectWebSocket: () => {
    if (heartbeatTimer) window.clearInterval(heartbeatTimer);
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    const socket = get().ws;
    set({ credentials: null, roomState: null, connectionStatus: 'disconnected', ws: null });
    if (socket) socket.close(1000, 'Client left');
  },

  sendAction: (type, payload = {}) => {
    const socket = get().ws;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      get().addToast('Connection not ready. Reconnecting...', 'error');
      return;
    }
    if (type === 'BET' || type === 'CALL_SHOW' || type === 'SIDE_SHOW') {
      soundEngine.playChip();
    } else if (type === 'SEE_CARDS') {
      soundEngine.playFlip();
    }
    socket.send(JSON.stringify({ type, actionId: makeActionId(), ...payload }));
  },

  updateConfig: (config) => {
    get().sendAction('UPDATE_CONFIG', { config });
  },
}));
