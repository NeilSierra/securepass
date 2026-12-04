import { NextResponse } from 'next/server';
import { isSafeBrowsingConfigured } from '@/lib/safeBrowsing';
import { APP_VERSION } from '@/lib/version';

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'SecurePass Security API',
      version: APP_VERSION,
      timestamp: new Date().toISOString(),
      safeBrowsingConfigured: isSafeBrowsingConfigured(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  );
}
