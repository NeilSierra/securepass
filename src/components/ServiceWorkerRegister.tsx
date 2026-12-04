'use client';

import { useEffect } from 'react';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    if (process.env.NODE_ENV !== 'production') {
      // Prevent stale SW-cached SSR HTML from causing hydration mismatches in next dev
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const reg of registrations) {
            void reg.unregister();
          }
        })
        .catch(() => {});
      if ('caches' in window) {
        caches
          .keys()
          .then((keys) => {
            for (const key of keys) {
              if (key.startsWith('securepass-')) {
                void caches.delete(key);
              }
            }
          })
          .catch(() => {});
      }
      return;
    }

    const register = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      } catch (err) {
        console.warn('Service worker registration failed:', err);
      }
    };

    void register();
  }, []);

  return null;
}
