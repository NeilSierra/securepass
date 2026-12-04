'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import { useVoiceInput } from '@/hooks/useVoiceInput';

interface VoiceSearchModalProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
  onConfirm: (query: string) => void;
}

export function VoiceSearchModal({
  open,
  initialQuery = '',
  onClose,
  onConfirm,
}: VoiceSearchModalProps) {
  const [draft, setDraft] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  const voice = useVoiceInput({
    onTranscript: (text) => setDraft(text),
  });

  const startRef = useRef(voice.startListening);
  startRef.current = voice.startListening;
  const stopRef = useRef(voice.stopListening);
  stopRef.current = voice.stopListening;
  const clearRef = useRef(voice.clearStatus);
  clearRef.current = voice.clearStatus;

  useEffect(() => {
    if (!open) {
      stopRef.current();
      clearRef.current();
      return;
    }

    setDraft(initialQuery);
    void startRef.current();
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopRef.current();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleClose = () => {
    voice.stopListening();
    onClose();
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    voice.stopListening();
    onConfirm(draft.trim());
  };

  const isErrorState =
    voice.status === 'permission-denied' ||
    voice.status === 'unsupported-browser' ||
    voice.status === 'error';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-search-title"
      onClick={handleClose}
    >
      <form
        onSubmit={handleConfirm}
        className="w-full max-w-md rounded-[4px] border border-border bg-background p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border pb-3.5">
          <div>
            <span className="font-mono text-[11px] tracking-[0.04em] text-link uppercase">
              Voice Input
            </span>
            <h2
              id="voice-search-title"
              className="mt-0.5 text-lg font-medium tracking-tight text-text-primary"
            >
              Speak to Search Vault
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close voice search modal"
            className="rounded-[2px] p-1 text-text-faint hover:bg-background-secondary hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Listening / Status Prompt Box */}
        <div
          role="status"
          aria-live="polite"
          className={`mt-4 flex items-center justify-between gap-3 rounded-[4px] border p-3.5 ${
            voice.isListening
              ? 'border-product-accent/40 bg-product-accent/10'
              : voice.status === 'success'
                ? 'border-status-success/40 bg-status-success/10'
                : isErrorState
                  ? 'border-status-error/40 bg-status-error/10'
                  : 'border-border bg-background-secondary'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border ${
                voice.isListening
                  ? 'animate-pulse border-product-accent bg-product-accent text-white'
                  : voice.status === 'success'
                    ? 'border-status-success/40 bg-background text-status-success'
                    : isErrorState
                      ? 'border-status-error/40 bg-background text-status-error'
                      : 'border-border bg-background text-text-secondary'
              }`}
            >
              {voice.status === 'permission-denied' ||
              voice.status === 'unsupported-browser' ? (
                <MicOff className="h-4 w-4" />
              ) : voice.status === 'error' ? (
                <AlertTriangle className="h-4 w-4" />
              ) : voice.status === 'success' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </span>

            <p className="text-xs leading-relaxed font-medium text-text-primary">
              {voice.statusMessage ||
                'Click Listen to speak or type your query below.'}
            </p>
          </div>

          {voice.status !== 'unsupported-browser' && (
            <button
              type="button"
              onClick={() =>
                voice.isListening
                  ? voice.stopListening()
                  : void voice.startListening()
              }
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[2px] border border-border bg-background px-2.5 text-xs font-medium text-text-primary hover:bg-background-secondary"
            >
              {voice.isListening ? (
                <>
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-3 w-3" />
                  <span>Retry</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Editable Transcript Field */}
        <div className="mt-4">
          <label
            htmlFor="voice-transcript-input"
            className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
          >
            Recognized Text (Editable)
          </label>
          <input
            ref={inputRef}
            id="voice-transcript-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Your spoken words will appear here…"
            className="mt-1.5 h-10 w-full rounded-[2px] border border-border-input bg-background px-3 text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
          />
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-border pt-4">
          <button
            type="button"
            onClick={handleClose}
            className="h-9 rounded-[2px] border border-border px-4 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-wipe h-9 rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted"
          >
            Confirm
          </button>
        </div>
      </form>
    </div>
  );
}
