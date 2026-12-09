export type FolderIconId =
  | 'folder'
  | 'briefcase'
  | 'user'
  | 'clapperboard'
  | 'gamepad'
  | 'code'
  | 'wallet'
  | 'shield'
  | 'message'
  | 'shopping'
  | 'music'
  | 'graduation'
  | 'star';

export interface FolderIconOption {
  id: FolderIconId;
  label: string;
}

export const FOLDER_ICON_OPTIONS: FolderIconOption[] = [
  { id: 'folder', label: 'Default' },
  { id: 'briefcase', label: 'Work' },
  { id: 'user', label: 'Personal' },
  { id: 'clapperboard', label: 'Editing' },
  { id: 'gamepad', label: 'Gaming' },
  { id: 'code', label: 'Cloud / Dev' },
  { id: 'wallet', label: 'Finance' },
  { id: 'shield', label: 'Security' },
  { id: 'message', label: 'Social' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'music', label: 'Music' },
  { id: 'graduation', label: 'Study' },
  { id: 'star', label: 'Other' },
];

export const FOLDER_ICONS_STORAGE_KEY = 'securepass-folder-icons';

export function normalizeGroupKey(groupName: string): string {
  return groupName.trim().toLowerCase();
}

export function getDefaultFolderIconId(groupName: string): FolderIconId {
  const key = normalizeGroupKey(groupName);
  if (!key || key === 'ungrouped') return 'folder';
  if (/\b(work|office|job|corp|company|business)\b/.test(key)) return 'briefcase';
  if (/\b(personal|home|private|family|me)\b/.test(key)) return 'user';
  if (/\b(edit|editing|video|photo|design|studio|media)\b/.test(key)) return 'clapperboard';
  if (/\b(gaming|game|games|steam|xbox|playstation|nintendo)\b/.test(key)) return 'gamepad';
  if (/\b(cloud|dev|api|code|server|infra|github)\b/.test(key)) return 'code';
  if (/\b(finance|bank|money|billing|crypto|wallet)\b/.test(key)) return 'wallet';
  if (/\b(security|vault|auth|2fa|recovery)\b/.test(key)) return 'shield';
  if (/\b(social|chat|community|forum)\b/.test(key)) return 'message';
  if (/\b(shop|shopping|store|order)\b/.test(key)) return 'shopping';
  if (/\b(music|audio|spotify|podcast)\b/.test(key)) return 'music';
  if (/\b(study|school|uni|college|learn)\b/.test(key)) return 'graduation';
  return 'folder';
}

export function loadFolderIconMap(): Record<string, FolderIconId> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FOLDER_ICONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const validIds = new Set<string>(FOLDER_ICON_OPTIONS.map((o) => o.id));
    const result: Record<string, FolderIconId> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && validIds.has(v)) {
        result[k] = v as FolderIconId;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function getFolderIconId(
  groupName: string,
  customMap?: Record<string, FolderIconId>
): FolderIconId {
  const key = normalizeGroupKey(groupName);
  const map = customMap ?? loadFolderIconMap();
  if (key && map[key]) {
    return map[key];
  }
  return getDefaultFolderIconId(groupName);
}

export function setFolderIconId(
  groupName: string,
  iconId: FolderIconId
): Record<string, FolderIconId> {
  const key = normalizeGroupKey(groupName);
  const current = loadFolderIconMap();
  if (!key) return current;
  const next = { ...current, [key]: iconId };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FOLDER_ICONS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('securepass-folder-icons-changed'));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
