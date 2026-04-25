import { create } from 'zustand';
import useAuthStore from './authStore';

let wsInstance = null;

const useWsStore = create((set, get) => ({
  isConnected: false,
  onlineUsers: new Set(),
  typingUsers: new Map(), // Map<conversationId, Set<userId>>

  setConnected: (connected) => set({ isConnected: connected }),

  addOnlineUser: (userId) =>
    set((state) => {
      const updated = new Set(state.onlineUsers);
      updated.add(userId);
      return { onlineUsers: updated };
    }),

  removeOnlineUser: (userId) =>
    set((state) => {
      const updated = new Set(state.onlineUsers);
      updated.delete(userId);
      return { onlineUsers: updated };
    }),

  setOnlineUsers: (users) =>
    set({ onlineUsers: new Set(users) }),

  addTypingUser: (conversationId, userId) =>
    set((state) => {
      const updated = new Map(state.typingUsers);
      const conversationTyping = new Set(updated.get(conversationId));
      conversationTyping.add(userId);
      updated.set(conversationId, conversationTyping);
      return { typingUsers: updated };
    }),

  removeTypingUser: (conversationId, userId) =>
    set((state) => {
      const updated = new Map(state.typingUsers);
      const conversationTyping = new Set(updated.get(conversationId));
      conversationTyping.delete(userId);
      if (conversationTyping.size === 0) {
        updated.delete(conversationId);
      } else {
        updated.set(conversationId, conversationTyping);
      }
      return { typingUsers: updated };
    }),

  clearTypingUsers: (conversationId) =>
    set((state) => {
      const updated = new Map(state.typingUsers);
      updated.delete(conversationId);
      return { typingUsers: updated };
    }),

  connect: (token) => {
    if (wsInstance) {
      get().disconnect();
    }

    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/v1/ws?token=${token || useAuthStore.getState().accessToken}`;
    const ws = new WebSocket(wsUrl);
    wsInstance = ws;

    ws.onopen = () => {
      set({ isConnected: true });
    };

    ws.onclose = () => {
      set({ isConnected: false });
      wsInstance = null;

      // Auto-reconnect with exponential backoff
      const token = useAuthStore.getState().accessToken;
      if (token) {
        setTimeout(() => {
          if (useAuthStore.getState().accessToken) {
            get().connect(token);
          }
        }, 3000);
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const store = get();

        switch (data.type) {
          case 'pong':
            break;
          case 'presence':
            if (data.status === 'online') {
              store.addOnlineUser(data.user_id);
            } else if (data.status === 'offline') {
              store.removeOnlineUser(data.user_id);
            }
            break;
          case 'typing':
            store.addTypingUser(data.conversation_id, data.user_id);
            // Clear typing after 3 seconds
            setTimeout(() => {
              store.removeTypingUser(data.conversation_id, data.user_id);
            }, 3000);
            break;
          case 'message':
          case 'notification':
          case 'read_receipt':
            // These can be handled by component-level callbacks
            break;
          default:
            break;
        }
      } catch {
        // Ignore non-JSON messages
      }
    };

    ws.onerror = () => {
      // Error handling is done in onclose
    };
  },

  disconnect: () => {
    if (wsInstance) {
      wsInstance.onclose = null; // Prevent auto-reconnect
      wsInstance.close(1000, 'Manual disconnect');
      wsInstance = null;
    }
    set({ isConnected: false, onlineUsers: new Set(), typingUsers: new Map() });
  },

  sendMessage: (data) => {
    if (wsInstance?.readyState === WebSocket.OPEN) {
      wsInstance.send(typeof data === 'string' ? data : JSON.stringify(data));
      return true;
    }
    return false;
  },

  isUserOnline: (userId) => {
    return get().onlineUsers.has(userId);
  },

  isUserTyping: (conversationId, userId) => {
    const conversationTyping = get().typingUsers.get(conversationId);
    return conversationTyping?.has(userId) || false;
  },

  getTypingUsersForConversation: (conversationId) => {
    return get().typingUsers.get(conversationId) || new Set();
  },
}));

export default useWsStore;
