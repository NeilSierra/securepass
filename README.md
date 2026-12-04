# SecurePass

**Zero-Knowledge Encrypted Password Vault & Live Security Audit Progressive Web Application (v1.3.0)**

- **Live Web App:** https://securepass-encrypt.vercel.app/
- **Repository:** https://github.com/NeilSierra/securepass

---

## Overview

SecurePass is a privacy-first, installable Progressive Web Application (PWA) built with **Next.js 16.5 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS**. Credentials are encrypted locally in the browser using **PBKDF2** key derivation and **AES-256-GCM** before being stored in `localStorage`, while password breach and URL safety checks run through privacy-preserving APIs.

---

## Key Features

- **Zero-Knowledge Local Vault:** Master password key derivation (`PBKDF2`) and `AES-256-GCM` encryption/decryption run strictly client-side.
- **Have I Been Pwned (k-Anonymity) Check:** Computes `SHA-1` locally and sends only the first 5 hex characters to `POST /api/security/check` so plaintext passwords never leave the browser.
- **Google Safe Browsing v4 Check:** Audits normalized website URLs server-side using the `X-Goog-Api-Key` header against malware, phishing, and unwanted software lists.
- **Voice Search with Permission Handling:** Modal-based Web Speech API voice search in `/vault` that requests microphone access only on click, stages recognized text in an editable field before confirming, and falls back cleanly to manual typing.
- **Installable Offline PWA:** Caches the application shell (`public/sw.js` + `src/app/manifest.ts`) for desktop and mobile installation, keeping the local encrypted vault accessible offline.
- **Security Hardening (v1.3.0):** Production `Strict-Transport-Security` (HSTS), CSP `upgrade-insecure-requests`, `Permissions-Policy`, `Cache-Control: private, no-store` on API routes, SSRF-hardened `/api/favicon` with per-IP rate limiting, and 30-second automatic clipboard clearing on password copy.

---

## Local Development & Verification

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Typecheck, unit/route tests, and production build
npm run typecheck
npm test
npm run build
```

Configure `GOOGLE_SAFE_BROWSING_API_KEY` in `.env.local` (see `.env.example`) for live Google Safe Browsing v4 checks.

---

## Team (IT302WM)

- Allen Javee Braza
- Ino Bumanglag
- Mark Honrada
- Keith Moreto
- Kobe Palmenco
- Angelo Portugal
- Neil Sierra
