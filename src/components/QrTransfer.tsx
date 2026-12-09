'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  ImageUp,
  KeyRound,
  QrCode,
  ScanLine,
  ShieldAlert,
} from 'lucide-react';
import { useVault } from '@/context/VaultContext';
import { loadEncryptedVault } from '@/lib/cryptoVault';
import { validateVaultEnvelope } from '@/lib/validation';

type TransferTab = 'send' | 'receive';

const CONFIRM_PHRASE = 'CONFIRM QR';
const CHUNK_SIZE = 1800;
const AUTO_HIDE_SECONDS = 30;

interface ChunkPayload {
  type: 'securepass-vault-chunk';
  part: number;
  total: number;
  data: string;
}

export function QrTransfer() {
  const router = useRouter();
  const { importVault, addToast } = useVault();
  const [tab, setTab] = useState<TransferTab>('send');

  // --- Send State ---
  const [confirmText, setConfirmText] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [chunkIndex, setChunkIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [sendChunks, setSendChunks] = useState<string[]>([]);

  // --- Receive State ---
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [chunkParts, setChunkParts] = useState<Map<number, string>>(new Map());
  const [expectedTotal, setExpectedTotal] = useState<number | null>(null);
  const [assembledJson, setAssembledJson] = useState<string | null>(null);
  const [manualPayload, setManualPayload] = useState('');
  const [receivePassword, setReceivePassword] = useState('');
  const [receiveError, setReceiveError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScannedRef = useRef<string>('');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (tab === 'send') {
      stopCamera();
    } else {
      setRevealed(false);
      setConfirmText('');
    }
  }, [tab, stopCamera]);

  // --- Send Effects ---
  useEffect(() => {
    if (!revealed) {
      setSecondsLeft(0);
      return;
    }
    setSecondsLeft(AUTO_HIDE_SECONDS);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRevealed(false);
          setConfirmText('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [revealed]);

  useEffect(() => {
    let cancelled = false;
    if (!revealed) {
      setSendChunks([]);
      return;
    }

    loadEncryptedVault()
      .then((envelope) => {
        if (cancelled) return;
        if (!envelope) {
          setSendChunks([]);
          return;
        }
        const serialized = JSON.stringify(envelope, null, 0);
        if (serialized.length <= CHUNK_SIZE) {
          setSendChunks([serialized]);
          return;
        }
        const parts: string[] = [];
        const total = Math.ceil(serialized.length / CHUNK_SIZE);
        for (let i = 0; i < total; i += 1) {
          const slice = serialized.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
          const payload: ChunkPayload = {
            type: 'securepass-vault-chunk',
            part: i + 1,
            total,
            data: slice,
          };
          parts.push(JSON.stringify(payload));
        }
        setSendChunks(parts);
      })
      .catch(() => {
        if (!cancelled) {
          setSendChunks([]);
          setQrError('Failed to read encrypted vault from IndexedDB.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [revealed]);

  const safeIndex = Math.min(chunkIndex, Math.max(0, sendChunks.length - 1));
  const currentSendPayload = sendChunks[safeIndex] ?? '';

  useEffect(() => {
    let cancelled = false;
    if (!revealed || !currentSendPayload) {
      setQrDataUrl(null);
      setQrError(null);
      return;
    }

    QRCode.toDataURL(currentSendPayload, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'L',
      color: { dark: '#0d0d0d', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setQrError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null);
          setQrError('Unable to generate QR code for the encrypted vault.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [revealed, currentSendPayload]);

  // --- Receive Handlers ---
  const processScannedPayload = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed || trimmed === lastScannedRef.current) return;
      lastScannedRef.current = trimmed;
      setReceiveError(null);

      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (validateVaultEnvelope(parsed)) {
          setAssembledJson(trimmed);
          setExpectedTotal(null);
          setChunkParts(new Map());
          stopCamera();
          addToast('success', 'Encrypted vault QR scanned. Enter master password to decrypt.');
          return;
        }

        if (
          parsed &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed) &&
          (parsed as ChunkPayload).type === 'securepass-vault-chunk'
        ) {
          const chunk = parsed as ChunkPayload;
          if (
            typeof chunk.part === 'number' &&
            typeof chunk.total === 'number' &&
            typeof chunk.data === 'string' &&
            chunk.part >= 1 &&
            chunk.part <= chunk.total
          ) {
            setExpectedTotal(chunk.total);
            setChunkParts((prev) => {
              const next = new Map(prev);
              next.set(chunk.part, chunk.data);
              if (next.size === chunk.total) {
                const combined = Array.from({ length: chunk.total }, (_, i) =>
                  next.get(i + 1) ?? ''
                ).join('');
                try {
                  const fullParsed = JSON.parse(combined) as unknown;
                  if (validateVaultEnvelope(fullParsed)) {
                    setAssembledJson(combined);
                    stopCamera();
                    addToast(
                      'success',
                      `All ${chunk.total} QR parts scanned! Enter master password to decrypt.`
                    );
                  } else {
                    setReceiveError('Reassembled QR payload is not a valid vault.');
                  }
                } catch {
                  setReceiveError('Reassembled QR payload is corrupted or incomplete.');
                }
              } else {
                addToast(
                  'info',
                  `Scanned part ${chunk.part} of ${chunk.total} (${next.size}/${chunk.total} collected).`
                );
              }
              return next;
            });
            return;
          }
        }

        setReceiveError('Scanned QR code is not a valid SecurePass encrypted vault.');
      } catch {
        setReceiveError('Scanned QR code does not contain valid JSON.');
      }
    },
    [addToast, stopCamera]
  );

  useEffect(() => {
    if (!scanning) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;

    let active = true;
    video.srcObject = stream;
    void video.play().catch(() => {
      if (active) {
        stopCamera();
        setCameraError(
          'Unable to start camera preview. Upload a QR image or paste the payload below.'
        );
      }
    });

    const scanFrame = () => {
      if (!active || !streamRef.current || !videoRef.current || !canvasRef.current) {
        return;
      }
      const v = videoRef.current;
      const c = canvasRef.current;
      if (v.readyState >= v.HAVE_CURRENT_DATA && v.videoWidth > 0) {
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const imgData = ctx.getImageData(0, 0, c.width, c.height);
          const code = jsQR(imgData.data, imgData.width, imgData.height, {
            inversionAttempts: 'attemptBoth',
          });
          if (code?.data) {
            processScannedPayload(code.data);
          }
        }
      }
      if (active) {
        rafRef.current = requestAnimationFrame(scanFrame);
      }
    };

    rafRef.current = requestAnimationFrame(scanFrame);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scanning, processScannedPayload, stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    setReceiveError(null);
    lastScannedRef.current = '';

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        'Camera access is not supported in this browser. Upload a QR image or paste the payload below.'
      );
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      streamRef.current = stream;
      setScanning(true);
    } catch (err) {
      stopCamera();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError(
          'No camera device found. Upload a QR image or paste the payload below.'
        );
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError(
          'Camera is in use by another app. Close it and retry, or upload a QR image below.'
        );
      } else {
        setCameraError(
          'Camera permission denied. Allow camera access in your browser site settings, or upload a QR image below.'
        );
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setReceiveError(null);
    lastScannedRef.current = '';
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setReceiveError('Could not process the selected image.');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (code?.data) {
          processScannedPayload(code.data);
        } else {
          setReceiveError('No QR code detected in the uploaded image.');
        }
      };
      img.onerror = () => setReceiveError('Failed to load the selected image.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDecryptAndImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assembledJson) return;
    setReceiveError(null);
    setImporting(true);
    try {
      await importVault(assembledJson, receivePassword);
      router.push('/vault');
    } catch (err) {
      setReceiveError(
        err instanceof Error
          ? err.message
          : 'Incorrect master password or corrupted vault QR.'
      );
    } finally {
      setImporting(false);
    }
  };

  const isPhraseMatch = confirmText.trim().toUpperCase() === CONFIRM_PHRASE;

  return (
    <div className="w-full px-3 pt-6 pb-16 sm:px-6 sm:pt-8 sm:pb-20">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <span className="font-mono text-[11px] tracking-[0.04em] text-link uppercase">
            Encrypted Storage Sync
          </span>
          <h1 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-text-primary sm:text-3xl">
            QR Transfer
          </h1>
        </div>
        <Link
          href="/vault"
          className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-border px-3 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Vault</span>
        </Link>
      </div>

      {/* Mode Switcher */}
      <div className="mt-6 flex w-full rounded-[4px] border border-border bg-background-secondary p-1">
        <button
          type="button"
          onClick={() => setTab('send')}
          className={`inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-[2px] px-4 text-xs font-medium transition-colors ${
            tab === 'send'
              ? 'bg-background-inverted text-text-primary-inverted'
              : 'text-text-secondary hover:bg-background hover:text-text-primary'
          }`}
        >
          <QrCode className="h-3.5 w-3.5" />
          <span>Send Vault QR</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('receive')}
          className={`inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-[2px] px-4 text-xs font-medium transition-colors ${
            tab === 'receive'
              ? 'bg-background-inverted text-text-primary-inverted'
              : 'text-text-secondary hover:bg-background hover:text-text-primary'
          }`}
        >
          <ScanLine className="h-3.5 w-3.5" />
          <span>Receive Vault QR</span>
        </button>
      </div>

      <div className="mt-6 w-full">
        {tab === 'send' ? (
          <div className="w-full rounded-[4px] border border-border bg-background p-4 sm:p-6">
          <h2 className="text-base font-medium text-text-primary">
            Send Whole Encrypted Storage
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            Generates QR code(s) for your entire AES-256-GCM encrypted vault
            (accounts, API keys, and recovery codes) to scan into another
            device.
          </p>

          {!revealed ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isPhraseMatch) {
                  setChunkIndex(0);
                  setRevealed(true);
                }
              }}
              className="mt-4 space-y-4"
            >
              <div className="flex items-start gap-2.5 rounded-[4px] border border-status-warning/40 bg-status-warning/10 p-3">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
                <p className="text-xs leading-relaxed text-text-secondary">
                  To prevent accidental exposure, type{' '}
                  <code className="rounded-[2px] border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
                    {CONFIRM_PHRASE}
                  </code>{' '}
                  below before displaying the vault QR code.
                </p>
              </div>

              <div>
                <label
                  htmlFor="qr-send-confirm"
                  className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
                >
                  Type {CONFIRM_PHRASE} to confirm
                </label>
                <input
                  id="qr-send-confirm"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={CONFIRM_PHRASE}
                  className="mt-1.5 h-10 w-full rounded-[2px] border border-border-input bg-background px-3 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!isPhraseMatch}
                className="btn-wipe inline-flex h-9 items-center gap-1.5 rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted disabled:cursor-not-allowed disabled:opacity-40"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Show Vault QR</span>
              </button>
            </form>
          ) : (
            <div className="mt-5 flex flex-col items-center rounded-[4px] border border-border bg-background-secondary/50 p-5 text-center">
              {sendChunks.length === 0 ? (
                <p className="py-6 text-xs text-text-secondary">
                  No encrypted vault data found in local storage.
                </p>
              ) : qrError ? (
                <p className="py-6 text-xs text-status-error">{qrError}</p>
              ) : qrDataUrl ? (
                <>
                  <div className="rounded-[4px] border border-border bg-white p-3">
                    <img
                      src={qrDataUrl}
                      alt={`Encrypted vault QR code part ${safeIndex + 1} of ${sendChunks.length}`}
                      width={230}
                      height={230}
                      className="block h-[230px] w-[230px]"
                    />
                  </div>

                  {sendChunks.length > 1 && (
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safeIndex <= 0}
                        onClick={() =>
                          setChunkIndex((i) => Math.max(0, i - 1))
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[2px] border border-border bg-background px-2.5 text-xs text-text-primary hover:bg-background-secondary disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>Prev</span>
                      </button>
                      <span className="font-mono text-xs text-text-secondary">
                        Part {safeIndex + 1} of {sendChunks.length}
                      </span>
                      <button
                        type="button"
                        disabled={safeIndex >= sendChunks.length - 1}
                        onClick={() =>
                          setChunkIndex((i) =>
                            Math.min(sendChunks.length - 1, i + 1)
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[2px] border border-border bg-background px-2.5 text-xs text-text-primary hover:bg-background-secondary disabled:opacity-40"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-2" aria-live="polite">
                    <span className="font-mono text-[11px] text-status-warning">
                      Auto-hides in {secondsLeft}s
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRevealed(false);
                        setConfirmText('');
                      }}
                      className="inline-flex items-center gap-1 rounded-[2px] border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-text-secondary hover:bg-background-secondary hover:text-text-primary"
                    >
                      <EyeOff className="h-3 w-3" />
                      <span>Hide now</span>
                    </button>
                  </div>
                </>
              ) : null}

              <p className="mt-3 font-mono text-[10px] text-text-faint">
                AES-256-GCM encrypted payload — generated locally with zero network requests.
              </p>
            </div>
          )}
            </div>
          ) : (
            <div className="w-full rounded-[4px] border border-border bg-background p-4 sm:p-6">
          <h2 className="text-base font-medium text-text-primary">
            Receive &amp; Import Vault QR
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            Scan a vault QR code with your camera, upload a QR screenshot, or
            paste the payload to import an encrypted vault.
          </p>

          {!assembledJson ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {!scanning ? (
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="btn-wipe inline-flex h-9 items-center gap-1.5 rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Start Camera Scan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-status-error/40 bg-status-error/10 px-4 text-xs font-medium text-status-error"
                  >
                    <CameraOff className="h-3.5 w-3.5" />
                    <span>Stop Camera</span>
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-border bg-background px-3.5 text-xs font-medium text-text-primary hover:bg-background-secondary"
                >
                  <ImageUp className="h-3.5 w-3.5" />
                  <span>Upload QR Image</span>
                </button>
              </div>

              {scanning && (
                <div className="overflow-hidden rounded-[4px] border border-border bg-black">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="max-h-72 w-full object-contain"
                  />
                </div>
              )}
              <canvas ref={canvasRef} className="hidden" />

              {expectedTotal !== null && (
                <div
                  aria-live="polite"
                  className="rounded-[4px] border border-border bg-background-secondary px-3 py-2 font-mono text-xs text-text-primary"
                >
                  Multi-part QR progress: {chunkParts.size} / {expectedTotal}{' '}
                  parts scanned
                </div>
              )}

              {cameraError && (
                <p className="rounded-[2px] border border-status-warning/40 bg-status-warning/10 px-3 py-2 text-xs text-status-warning">
                  {cameraError}
                </p>
              )}

              <div className="border-t border-border pt-4">
                <label
                  htmlFor="qr-manual-payload"
                  className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
                >
                  Or Paste QR Payload
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="qr-manual-payload"
                    type="text"
                    value={manualPayload}
                    onChange={(e) => setManualPayload(e.target.value)}
                    placeholder='{"version":1,"salt":...}'
                    className="h-10 flex-1 rounded-[2px] border border-border-input bg-background px-3 font-mono text-xs text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!manualPayload.trim()}
                    onClick={() => {
                      lastScannedRef.current = '';
                      processScannedPayload(manualPayload);
                    }}
                    className="inline-flex h-10 items-center rounded-[2px] border border-border bg-background px-4 text-xs font-medium text-text-primary hover:bg-background-secondary disabled:opacity-40"
                  >
                    Load
                  </button>
                </div>
              </div>

              {receiveError && (
                <p className="rounded-[2px] border border-status-error/40 bg-status-error/10 px-3 py-2 text-xs text-status-error">
                  {receiveError}
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleDecryptAndImport} className="mt-4 space-y-4">
              <div className="flex items-center gap-2 rounded-[4px] border border-status-success/40 bg-status-success/10 px-3 py-2.5 text-xs text-status-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Encrypted vault payload received and validated. Enter its
                  master password to unlock and import.
                </span>
              </div>

              <div>
                <label
                  htmlFor="qr-import-password"
                  className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
                >
                  Incoming Vault Master Password
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
                  <input
                    id="qr-import-password"
                    type="password"
                    required
                    autoFocus
                    value={receivePassword}
                    onChange={(e) => setReceivePassword(e.target.value)}
                    placeholder="Enter master password"
                    className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-3 pl-9 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
                  />
                </div>
              </div>

              {receiveError && (
                <p className="text-xs text-status-error">{receiveError}</p>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setAssembledJson(null);
                    setReceivePassword('');
                    setReceiveError(null);
                    setChunkParts(new Map());
                    setExpectedTotal(null);
                  }}
                  className="inline-flex h-9 items-center rounded-[2px] border border-border px-3 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
                >
                  Scan Another
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="btn-wipe inline-flex h-9 items-center rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted disabled:opacity-60"
                >
                  {importing ? 'Decrypting…' : 'Decrypt & Import Vault'}
                </button>
              </div>
            </form>
          )}
            </div>
          )}
      </div>
    </div>
  );
}
