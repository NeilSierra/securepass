export const APP_VERSION = '1.2.0';

export interface ReleaseNote {
  version: string;
  date: string;
  title: string;
  changes: string[];
}

export const PATCH_NOTES: ReleaseNote[] = [
  {
    version: '1.2.0',
    date: '2026-12-04',
    title: 'Voice Search Input',
    changes: [
      'Added Web Speech API voice search button to the /vault search bar.',
      'Added explicit microphone permission verification via getUserMedia before starting speech recognition.',
      'Populates recognized speech directly into the editable search input while keeping manual typing always available.',
      'Added clear inline status messages for listening, success, permission-denied, unsupported-browser, and error states.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-04',
    title: 'Offline PWA & Patch Notes',
    changes: [
      'Added installable Web App Manifest (/manifest.webmanifest) with standalone mode.',
      'Added Service Worker (sw.js) caching the app shell (/, /vault, /add), static assets, and site favicons for offline access.',
      'Added real-time online/offline detection with clear offline status banner and automatic health recovery on reconnect.',
      'Enabled offline credential saving and editing in IndexedDB with Incomplete security status.',
      'Added clickable version badge opening this Patch Notes modal.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-04',
    title: 'Initial Release',
    changes: [
      'Zero-knowledge HaveIBeenPwned k-Anonymity checking (only 5-char SHA-1 prefix leaves the browser).',
      'Live Google Safe Browsing v4 URL threat analysis.',
      'Client-side AES-256-GCM encrypted IndexedDB vault (PBKDF2-SHA256 600,000 iterations) with .spvault.json export/import and inactivity auto-lock.',
      'Credential grouping, sorting, pagination, site favicon retrieval, and 320px responsive layout.',
    ],
  },
];
