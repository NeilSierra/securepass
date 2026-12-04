import { NextRequest, NextResponse } from 'next/server';
import { normalizeUrl } from '@/lib/validation';

const FAVICON_TIMEOUT_MS = 3500;

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get('url');
  if (!rawUrl) {
    return new NextResponse(null, { status: 400 });
  }

  const check = normalizeUrl(rawUrl);
  if (!check.valid || !check.normalizedUrl) {
    return new NextResponse(null, { status: 400 });
  }

  let hostname: string;
  try {
    hostname = new URL(check.normalizedUrl).hostname;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  if (!hostname || hostname === 'localhost' || /^127\.|^10\.|^192\.168\./.test(hostname)) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`;
    const upstream = await fetch(faviconUrl, {
      signal: AbortSignal.timeout(FAVICON_TIMEOUT_MS),
      cache: 'force-cache',
    });

    if (!upstream.ok) {
      return new NextResponse(null, { status: 404 });
    }

    const contentType = upstream.headers.get('content-type') || 'image/png';
    if (!contentType.startsWith('image/')) {
      return new NextResponse(null, { status: 404 });
    }

    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength === 0) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
