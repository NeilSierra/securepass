'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, Wand2, X } from 'lucide-react';
import { generateSecurePassword } from '@/lib/passwordGenerator';
import { copyText } from '@/lib/clipboard';

interface PasswordGeneratorModalProps {
  open: boolean;
  onClose: () => void;
  onUsePassword: (password: string) => void;
}

export function PasswordGeneratorModal({
  open,
  onClose,
  onUsePassword,
}: PasswordGeneratorModalProps) {
  const [length, setLength] = useState(20);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [generated, setGenerated] = useState('');
  const [copied, setCopied] = useState(false);

  const regenerate = useCallback(() => {
    setGenerated(
      generateSecurePassword({
        length,
        uppercase,
        lowercase,
        numbers,
        symbols,
      })
    );
    setCopied(false);
  }, [length, uppercase, lowercase, numbers, symbols]);

  useEffect(() => {
    if (open) {
      regenerate();
    }
  }, [open, regenerate]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    const ok = await copyText(generated);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-gen-title"
    >
      <div className="w-full max-w-md rounded-[4px] border border-border bg-background p-4 sm:p-6">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-product-accent" />
            <h2
              id="password-gen-title"
              className="text-base font-medium text-text-primary"
            >
              Cryptographic Password Generator
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close password generator"
            className="rounded-[2px] p-1 text-text-faint hover:bg-background-secondary hover:text-text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* #141414 Monospace Output Box */}
        <div className="mt-4 rounded-[4px] border border-[#303030] bg-[#141414] p-4">
          <div className="flex items-center justify-between gap-2">
            <code className="break-all font-mono text-sm text-[#5cffb8]">
              {generated}
            </code>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={regenerate}
                aria-label="Regenerate password"
                className="rounded-[2px] p-1.5 text-[#aaaaaa] hover:bg-[#272727] hover:text-white"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                aria-label="Copy generated password"
                className="rounded-[2px] p-1.5 text-[#aaaaaa] hover:bg-[#272727] hover:text-white"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-[#5cffb8]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Length Slider */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="pw-length"
              className="font-mono text-xs text-text-secondary uppercase"
            >
              Length
            </label>
            <span className="font-mono text-sm font-medium text-text-primary">
              {length} chars
            </span>
          </div>
          <input
            id="pw-length"
            type="range"
            min={8}
            max={64}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            className="mt-2 w-full accent-[#6c35f5]"
          />
        </div>

        {/* Character Set Checkboxes */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {[
            { label: 'Uppercase (A-Z)', checked: uppercase, set: setUppercase },
            { label: 'Lowercase (a-z)', checked: lowercase, set: setLowercase },
            { label: 'Numbers (0-9)', checked: numbers, set: setNumbers },
            { label: 'Symbols (!@#$)', checked: symbols, set: setSymbols },
          ].map((opt) => (
            <label
              key={opt.label}
              className="flex cursor-pointer items-center gap-2 rounded-[2px] border border-border bg-background-secondary px-3 py-2 text-xs font-medium text-text-primary"
            >
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={(e) => opt.set(e.target.checked)}
                className="accent-[#6c35f5]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-[2px] border border-border px-4 text-sm font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onUsePassword(generated);
              onClose();
            }}
            className="btn-wipe h-9 rounded-[2px] bg-background-inverted px-4 text-sm font-medium text-text-primary-inverted"
          >
            Use Password
          </button>
        </div>
      </div>
    </div>
  );
}
