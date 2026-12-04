import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SecurePass — Encrypted Vault & Breach Auditor',
    short_name: 'SecurePass',
    description:
      'Zero-knowledge encrypted password vault with HaveIBeenPwned breach detection and Google Safe Browsing URL threat analysis.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0d0d0d',
    icons: [
      {
        src: '/securepass-logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
