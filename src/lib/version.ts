export const APP_VERSION = '1.3.6';

export interface ReleaseNote {
  version: string;
  date: string;
  title: string;
  changes: string[];
}

export const PATCH_NOTES: ReleaseNote[] = [
  {
    version: '1.3.6',
    date: '2026-12-10',
    title: 'Layout Stability, 2-Column Mobile Grid & List Risk Borders',
    changes: [
      'Added stable scrollbar gutter across all pages to prevent horizontal layout shift.',
      'Updated Vault Grid view to display 2 columns on mobile viewports.',
      'Added color-coded risk left borders to List view credential cards.',
      'Added an animated dot-matrix wave background, full strength on the unlock screen and subtle on other pages.',
    ],
  },
  {
    version: '1.3.5',
    date: '2026-12-09',
    title: 'Grid View Default & Risk Border Indicators',
    changes: [
      'Set Grid as the default vault layout across Accounts Vault, API Keys, and Recovery Codes.',
      'Replaced the bottom risk and folder badges on Grid cards with a color-coded left border reflecting the entry risk level (high, low, or incomplete).',
      'Disabled native browser auto-suggest and added folder search inside the Group / Folder dropdown in /add.',
    ],
  },
  {
    version: '1.3.4',
    date: '2026-12-09',
    title: 'SSO Parent Account Linking',
    changes: [
      'Added Sign-In Method selector (Password vs SSO Parent Account) for login credentials in /add.',
      'Added two-way SSO navigation in CredentialDetailModal (Open Parent from child SSO logins and Connected SSO Accounts list on parent accounts).',
      'SSO logins inherit password breach risk from their linked parent account while checking their own URL via Google Safe Browsing.',
      'Added parent-account deletion warnings to prevent accidental unlinking.',
    ],
  },
  {
    version: '1.3.3',
    date: '2026-12-09',
    title: 'Light Mode Contrast & Readability',
    changes: [
      'Improved Light Mode contrast across secondary surfaces, hairline borders, input outlines, and muted/faint mono labels.',
      'Deepened Light Mode status colors (success, warning, error) and Iris link/accent tokens for sharper WCAG readability.',
      'Set default inactivity auto-lock timeout to 5 minutes.',
      'Removed background boxes from service favicons and folder icon buttons for a cleaner transparent look.',
    ],
  },
  {
    version: '1.3.2',
    date: '2026-12-09',
    title: 'Separated Secret Vaults & Dashboard Counters',
    changes: [
      'Separated API Keys & Tokens (/api-keys) and Recovery Codes (/recovery-codes) into dedicated views excluded from Total Logins and Incomplete Assessments.',
      'Added dedicated Dashboard counters linking directly to /api-keys and /recovery-codes.',
    ],
  },
  {
    version: '1.3.1',
    date: '2026-12-09',
    title: 'Vault Item Types, View Modes & Custom Folder Icons',
    changes: [
      'Added support for storing Recovery Codes (multi-line backup codes with one-click copy and Copy All) inside the encrypted vault.',
      'Added support for storing API Keys and Tokens with optional key labels and endpoint URLs.',
      'Added a persistent List, Grid, and Table view switcher in /vault.',
      'Added customizable folder icons for Work, Personal, Editing, Gaming, Cloud / Dev, Finance, Security, and other categories.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-04',
    title: 'Security & Privacy Hardening',
    changes: [
      'Added Strict-Transport-Security (HSTS), upgrade-insecure-requests CSP directive, and Permissions-Policy headers in production.',
      'Moved the Google Safe Browsing API key from the URL query string into the X-Goog-Api-Key header.',
      'Added private, no-store Cache-Control headers on /api/security/check and /api/health responses.',
      'Hardened /api/favicon against SSRF (blocking private, loopback, link-local, CGNAT, and IPv6 local ranges) and added per-IP rate limiting.',
      'Added 30-second automatic clipboard clearing after copying a password in CredentialDetailModal.',
    ],
  },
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
