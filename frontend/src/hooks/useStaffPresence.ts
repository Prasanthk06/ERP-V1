import { useEffect } from 'react';
import { io } from 'socket.io-client';

import { getStoredAdminToken } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

export function useStaffPresence() {
  const adminUser = useAppStore(
    (state) => state.adminUser
  );

  const sessionExpired = useAppStore(
    (state) => state.adminSessionExpired
  );

  const userId = adminUser?.id;

  const token =
    userId && !sessionExpired
      ? getStoredAdminToken()
      : null;

  useEffect(() => {
    if (!userId || !token || sessionExpired) {
      return;
    }

    const socketUrl = (
      import.meta.env.VITE_SOCKET_URL ||
      'http://localhost:5000'
    ).replace(/\/+$/, '');

    const socket = io(`${socketUrl}/presence`, {
      auth: {
        token,
      },

      autoConnect: false,

      reconnection: true,

      reconnectionAttempts: Infinity,

      reconnectionDelay: 1000,

      reconnectionDelayMax: 5000,

      timeout: 10000,
    });

    socket.on('presence:connected', () => {
      console.info('[Presence] Employee online');
    });

    socket.on('disconnect', () => {
      console.info('[Presence] Employee disconnected');
    });

    socket.on('connect_error', (error) => {
      console.warn(
        '[Presence] Connection failed:',
        error.message
      );
    });

    socket.connect();

    function handlePageHide() {
      socket.disconnect();
    }

    function handlePageShow() {
      if (
        getStoredAdminToken() === token &&
        !useAppStore.getState().adminSessionExpired &&
        useAppStore.getState().adminUser?.id === userId
      ) {
        socket.connect();
      }
    }

    window.addEventListener(
      'pagehide',
      handlePageHide
    );

    window.addEventListener(
      'pageshow',
      handlePageShow
    );

    return () => {
      window.removeEventListener(
        'pagehide',
        handlePageHide
      );

      window.removeEventListener(
        'pageshow',
        handlePageShow
      );

      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [userId, token, sessionExpired]);
}