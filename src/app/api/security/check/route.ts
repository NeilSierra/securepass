import { NextRequest, NextResponse } from 'next/server';
import { checkHIBPPrefix } from '@/lib/hibp';
import { checkSafeBrowsing } from '@/lib/safeBrowsing';
import { securityRateLimiter } from '@/lib/rateLimiter';
import {
  MAX_REQUEST_BODY_BYTES,
  validateSecurityCheckPayload,
} from '@/lib/validation';

function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || '127.0.0.1';
}

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req);
  const rate = securityRateLimiter.check(ip);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please wait before retrying.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      }
    );
  }

  const contentLength = req.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_REQUEST_BODY_BYTES) {
    return NextResponse.json(
      {
        error: 'Payload Too Large',
        message: 'Request body exceeds the 10 KB limit.',
      },
      { status: 413 }
    );
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { error: 'Bad Request', message: 'Unable to read request body.' },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_REQUEST_BODY_BYTES) {
    return NextResponse.json(
      {
        error: 'Payload Too Large',
        message: 'Request body exceeds the 10 KB limit.',
      },
      { status: 413 }
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: 'Bad Request', message: 'Malformed JSON payload.' },
      { status: 400 }
    );
  }

  const validation = validateSecurityCheckPayload(parsedBody);
  if (!validation.valid || !validation.prefix || !validation.normalizedUrl) {
    return NextResponse.json(
      {
        error: 'Invalid Input',
        message: validation.error ?? 'Invalid request payload.',
      },
      { status: 400 }
    );
  }

  try {
    const hibpStart = performance.now();
    const sbStart = performance.now();

    let hibpDuration = 0;
    let sbDuration = 0;

    const [hibpSettled, sbSettled] = await Promise.allSettled([
      checkHIBPPrefix(validation.prefix).finally(() => {
        hibpDuration = Math.round(performance.now() - hibpStart);
      }),
      checkSafeBrowsing(validation.normalizedUrl).finally(() => {
        sbDuration = Math.round(performance.now() - sbStart);
      }),
    ]);

    const hibpRange =
      hibpSettled.status === 'fulfilled'
        ? hibpSettled.value
        : {
            status: 'unavailable' as const,
            entries: [],
            message: 'HIBP check failed unexpectedly.',
          };

    const safeBrowsing =
      sbSettled.status === 'fulfilled'
        ? sbSettled.value
        : {
            status: 'unavailable' as const,
            threats: [],
            message: 'Safe Browsing check failed unexpectedly.',
          };

    return NextResponse.json(
      {
        hibpRange,
        safeBrowsing,
        checkedAt: new Date().toISOString(),
        timings: {
          hibp: hibpDuration,
          safeBrowsing: sbDuration,
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'private, no-store',
        },
      }
    );
  } catch (err) {
    console.error(
      'Security check route error:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to complete security assessment.',
      },
      { status: 500 }
    );
  }
}
