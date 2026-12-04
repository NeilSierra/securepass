'use client';

import React, { useState } from 'react';
import { Globe } from 'lucide-react';

interface ServiceLogoProps {
  url: string;
  name: string;
  size?: 'sm' | 'md';
}

export function ServiceLogo({ url, name, size = 'md' }: ServiceLogoProps) {
  const [failed, setFailed] = useState(false);

  const boxClass =
    size === 'sm'
      ? 'h-6 w-6 rounded-[2px]'
      : 'h-7 w-7 rounded-[2px]';
  const iconClass = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  if (failed || !url) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center border border-border bg-background-secondary text-text-faint ${boxClass}`}
      >
        <Globe className={iconClass} />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-border bg-background-secondary ${boxClass}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/favicon?url=${encodeURIComponent(url)}`}
        alt={`${name} icon`}
        width={size === 'sm' ? 16 : 20}
        height={size === 'sm' ? 16 : 20}
        className={`${iconClass} object-contain`}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </span>
  );
}
