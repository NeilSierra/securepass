'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Clapperboard,
  Code2,
  Folder,
  Gamepad2,
  GraduationCap,
  MessageSquare,
  Music,
  Shield,
  ShoppingBag,
  Star,
  User,
  Wallet,
} from 'lucide-react';
import {
  FOLDER_ICON_OPTIONS,
  getFolderIconId,
  loadFolderIconMap,
  setFolderIconId,
  type FolderIconId,
} from '@/lib/folderIcons';

export function useFolderIconMap(): Record<string, FolderIconId> {
  const [iconMap, setIconMap] = useState<Record<string, FolderIconId>>(() =>
    loadFolderIconMap()
  );

  useEffect(() => {
    const sync = () => setIconMap(loadFolderIconMap());
    window.addEventListener('securepass-folder-icons-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('securepass-folder-icons-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return iconMap;
}

export function FolderIconGlyph({
  iconId,
  className = 'h-3.5 w-3.5',
}: {
  iconId: FolderIconId;
  className?: string;
}) {
  switch (iconId) {
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'user':
      return <User className={className} />;
    case 'clapperboard':
      return <Clapperboard className={className} />;
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'message':
      return <MessageSquare className={className} />;
    case 'shopping':
      return <ShoppingBag className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'graduation':
      return <GraduationCap className={className} />;
    case 'star':
      return <Star className={className} />;
    default:
      return <Folder className={className} />;
  }
}

interface FolderIconPickerProps {
  groupName: string;
  align?: 'left' | 'right';
  size?: 'sm' | 'md';
  onChange?: (iconId: FolderIconId) => void;
}

export function FolderIconPicker({
  groupName,
  align = 'left',
  size = 'sm',
  onChange,
}: FolderIconPickerProps) {
  const iconMap = useFolderIconMap();
  const activeIcon = getFolderIconId(groupName || 'Ungrouped', iconMap);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const disabled = !groupName.trim();

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        title={
          disabled
            ? 'Enter a folder name to customize its icon'
            : `Customize icon for "${groupName}"`
        }
        aria-label={`Customize folder icon for ${groupName || 'folder'}`}
        aria-expanded={open}
        className={`inline-flex items-center justify-center rounded-[2px] border text-product-accent transition-colors hover:border-product-accent hover:bg-background-secondary disabled:cursor-not-allowed disabled:opacity-50 ${
          size === 'md'
            ? 'h-9 w-9 border-border bg-background'
            : 'h-6 w-6 border-transparent bg-transparent'
        }`}
      >
        <FolderIconGlyph
          iconId={activeIcon}
          className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'}
        />
      </button>

      {open && !disabled && (
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label={`Choose icon for ${groupName}`}
          className={`absolute top-full z-40 mt-1.5 w-60 rounded-[4px] border border-border bg-background p-2 shadow-lg ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <p className="mb-1.5 px-1 font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
            Folder Icon — {groupName}
          </p>
          <div className="grid grid-cols-3 gap-1">
            {FOLDER_ICON_OPTIONS.map((opt) => {
              const selected = opt.id === activeIcon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setFolderIconId(groupName, opt.id);
                    onChange?.(opt.id);
                    setOpen(false);
                  }}
                  className={`flex flex-col items-center gap-1 rounded-[2px] border px-1.5 py-2 text-[10px] transition-colors ${
                    selected
                      ? 'border-product-accent bg-promo-bg font-medium text-text-primary'
                      : 'border-transparent text-text-secondary hover:border-border hover:bg-background-secondary hover:text-text-primary'
                  }`}
                >
                  <FolderIconGlyph
                    iconId={opt.id}
                    className={`h-3.5 w-3.5 ${
                      selected ? 'text-product-accent' : 'text-text-secondary'
                    }`}
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
