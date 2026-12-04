import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as healthGET } from '@/app/api/health/route';
import { GET as faviconGET } from '@/app/api/favicon/route';
import { POST as securityCheckPOST } from '@/app/api/security/check/route';
import { securityRateLimiter } from '@/lib/rateLimiter';
import { clearHibpCache } from '@/lib/hibp';
import { clearSafeBrowsingCache } from '@/lib/safeBrowsing';

describe('API Route Handlers', () => {
  beforeEach(() => {
    securityRateLimiter.reset();
    clearHibpCache();
    clearSafeBrowsingCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  });

  it('GET /api/health reports safeBrowsingConfigured=false when key missing', async () => {
    delete process.env.GOOGLE_SAFE_BROWSING_API_KEY;
    const res = await healthGET();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const data = await res.json();
    expect(data.status).toBe('ok');
    expect(data.safeBrowsingConfigured).toBe(false);
  });

  it('POST /api/security/check rejects invalid prefix with 400', async () => {
    const req = new NextRequest('http://localhost/api/security/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: 'plaintext', url: 'https://github.com' }),
    });
    const res = await securityCheckPOST(req);
    expect(res.status).toBe(400);
  });

  it('POST /api/security/check rejects oversized payload with 413', async () => {
    const req = new NextRequest('http://localhost/api/security/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prefix: '5BAA6',
        url: `https://example.com/${'a'.repeat(11_000)}`,
      }),
    });
    const res = await securityCheckPOST(req);
    expect(res.status).toBe(413);
  });

  it('POST /api/security/check returns HIBP range entries and Safe Browsing verdict', async () => {
    process.env.GOOGLE_SAFE_BROWSING_API_KEY = 'test-real-key';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('pwnedpasswords.com/range/5BAA6')) {
          return new Response(
            '1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493\r\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:0\r\n',
            { status: 200 }
          );
        }
        if (url.includes('safebrowsing.googleapis.com')) {
          return new Response(JSON.stringify({}), { status: 200 });
        }
        throw new Error(`Unexpected fetch URL: ${url}`);
      });

    const req = new NextRequest('http://localhost/api/security/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: '5baa6', url: 'github.com' }),
    });

    const res = await securityCheckPOST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const data = await res.json();
    expect(data.hibpRange.status).toBe('ok');
    expect(data.hibpRange.entries).toEqual([
      { suffix: '1E4C9B93F3F0682250B6CF8331B7EE68FD8', count: 3861493 },
    ]);
    expect(data.safeBrowsing.status).toBe('safe');
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const sbCall = fetchSpy.mock.calls.find(([input]) =>
      String(input).includes('safebrowsing.googleapis.com')
    );
    expect(sbCall).toBeDefined();
    expect(String(sbCall![0])).not.toContain('key=');
    expect((sbCall![1]?.headers as Record<string, string>)['X-Goog-Api-Key']).toBe(
      'test-real-key'
    );
  });

  it('GET /api/favicon blocks private, metadata, and local SSRF targets without fetching', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const targets = [
      'http://169.254.169.254/latest/meta-data/',
      'http://172.16.0.1/',
      'http://[::1]/',
      'http://router.local/',
    ];

    for (const target of targets) {
      const req = new NextRequest(
        `http://localhost/api/favicon?url=${encodeURIComponent(target)}`
      );
      const res = await faviconGET(req);
      expect([400, 404]).toContain(res.status);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
