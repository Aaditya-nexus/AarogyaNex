export interface ProfileUpdateInput {
  name: string;
  email: string;
  phone?: string;
  department?: string;
  specialty?: string;
  bio?: string;
  avatar?: string;
}

export interface ValidatedProfileData {
  name: string;
  email: string;
  phone: string;
  department: string;
  specialty: string;
  bio: string;
}

export interface ProfileValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  data?: ValidatedProfileData;
}

export interface AvatarBufferValidationResult {
  valid: boolean;
  extension?: 'png' | 'jpg' | 'webp' | 'gif';
  error?: string;
}

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_AVATAR_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif'
]);

export const PROFILE_AVATAR_PRESETS: Array<{ id: string; label: string; url: string }> = [
  {
    id: 'preset-admin',
    label: 'Executive Cyan',
    url: '/avatars/admin-executive.png'
  },
  {
    id: 'preset-doctor-f',
    label: 'Clinical Emerald',
    url: '/avatars/doctor-specialist.png'
  },
  {
    id: 'preset-doctor-m',
    label: 'Physician Indigo',
    url: '/avatars/doctor-senior.png'
  },
  {
    id: 'preset-care',
    label: 'Care Violet',
    url: '/avatars/care-coordinator.png'
  },
  {
    id: 'preset-patient',
    label: 'Wellness Amber',
    url: '/avatars/patient-member.png'
  }
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateProfileInput(input: Partial<ProfileUpdateInput>): ProfileValidationResult {
  const errors: Record<string, string> = {};

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim() : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  const department = typeof input.department === 'string' ? input.department.trim() : '';
  const specialty = typeof input.specialty === 'string' ? input.specialty.trim() : '';
  const bio = typeof input.bio === 'string' ? input.bio.trim() : '';

  if (name.length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  } else if (name.length > 80) {
    errors.name = 'Full name must be 80 characters or fewer.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (email.length > 120 || !EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (phone.length > 30) {
    errors.phone = 'Phone number must be 30 characters or fewer.';
  }

  if (department.length > 80) {
    errors.department = 'Department must be 80 characters or fewer.';
  }

  if (specialty.length > 80) {
    errors.specialty = 'Specialty / Title must be 80 characters or fewer.';
  }

  if (bio.length > 240) {
    errors.bio = 'Bio must be 240 characters or fewer.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      name,
      email,
      phone,
      department,
      specialty,
      bio
    }
  };
}

export function validateAvatarUrl(url?: string | null): { valid: boolean; sanitized?: string; error?: string } {
  if (!url || !url.trim()) {
    return { valid: true, sanitized: '' };
  }

  const trimmed = url.trim();
  if (trimmed.length > 500) {
    return { valid: false, error: 'Avatar URL is too long.' };
  }

  // Allow SQLite-backed avatar endpoint (/api/v1/users/<id>/avatar?v=...)
  if (/^\/api\/v1\/users\/[a-zA-Z0-9_-]+\/avatar(\?v=\d+)?$/.test(trimmed)) {
    return { valid: true, sanitized: trimmed };
  }

  // Allow local uploaded avatar paths (/uploads/avatars/) and built-in presets (/avatars/)
  if (trimmed.startsWith('/uploads/avatars/') || trimmed.startsWith('/avatars/')) {
    if (trimmed.includes('..') || /[^a-zA-Z0-9/_.-]/.test(trimmed)) {
      return { valid: false, error: 'Invalid local avatar path.' };
    }
    return { valid: true, sanitized: trimmed };
  }

  // Allow only https:// URLs (strictly reject javascript:, data:, http:, file:, etc.)
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, error: 'Avatar URL must use https:// or an uploaded image file.' };
    }
    return { valid: true, sanitized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Enter a valid https:// image URL or upload an image file.' };
  }
}

export function validateAvatarImageBuffer(buffer: Uint8Array, mimeType: string): AvatarBufferValidationResult {
  const normalizedMime = String(mimeType || '').trim().toLowerCase();
  if (!ALLOWED_AVATAR_MIME_TYPES.has(normalizedMime)) {
    return {
      valid: false,
      error: 'Unsupported image format. Please upload a PNG, JPEG, WebP, or GIF image.'
    };
  }

  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded image is empty.' };
  }

  if (buffer.length > MAX_AVATAR_BYTES) {
    return { valid: false, error: 'Profile picture must be 2 MB or smaller.' };
  }

  if (buffer.length < 12) {
    return { valid: false, error: 'Uploaded file is not a valid image.' };
  }

  // Verify raster magic bytes (prevents disguised HTML/SVG payloads)
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  const isWebp =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  const isGif =
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61;

  if (isPng) return { valid: true, extension: 'png' };
  if (isJpeg) return { valid: true, extension: 'jpg' };
  if (isWebp) return { valid: true, extension: 'webp' };
  if (isGif) return { valid: true, extension: 'gif' };

  return {
    valid: false,
    error: 'File content does not match a valid PNG, JPEG, WebP, or GIF image.'
  };
}

export function getUserInitials(name?: string): string {
  const cleaned = String(name || '').trim();
  if (!cleaned) return 'US';
  const parts = cleaned
    .replace(/^(dr\.?|mr\.?|ms\.?|mrs\.?)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return cleaned.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const PERSISTED_AVATARS_STORAGE_KEY = 'aihms-saved-avatars';

export interface PersistedAvatarEntry {
  kind: 'uploaded' | 'preset' | 'removed';
  dataUrl?: string;
  url?: string;
  updatedAt: number;
}

export type PersistedAvatarMap = Record<string, PersistedAvatarEntry>;

const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

export function isSafeRasterDataUrl(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  return SAFE_RASTER_DATA_URL_REGEX.test(value.trim());
}

export function isUploadedServerAvatar(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    /^\/api\/v1\/users\/[a-zA-Z0-9_-]+\/avatar(\?v=\d+)?$/.test(trimmed) ||
    trimmed.startsWith('/uploads/avatars/')
  );
}

export function readPersistedAvatarMap(raw: string | null): PersistedAvatarMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: PersistedAvatarMap = {};
    for (const [userId, entry] of Object.entries(parsed as Record<string, any>)) {
      if (!userId || !entry || typeof entry !== 'object') continue;
      const updatedAt = typeof entry.updatedAt === 'number' ? entry.updatedAt : 0;
      if (entry.kind === 'uploaded' && isSafeRasterDataUrl(entry.dataUrl)) {
        clean[userId] = {
          kind: 'uploaded',
          dataUrl: String(entry.dataUrl),
          url: typeof entry.url === 'string' && validateAvatarUrl(entry.url).valid ? entry.url : undefined,
          updatedAt
        };
      } else if (entry.kind === 'preset' && typeof entry.url === 'string' && validateAvatarUrl(entry.url).valid) {
        clean[userId] = {
          kind: 'preset',
          url: entry.url,
          updatedAt
        };
      } else if (entry.kind === 'removed') {
        clean[userId] = {
          kind: 'removed',
          updatedAt
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function writePersistedAvatarEntry(
  currentMap: PersistedAvatarMap,
  userId: string,
  entry: PersistedAvatarEntry
): PersistedAvatarMap {
  return {
    ...currentMap,
    [userId]: entry
  };
}

export function resolvePersistedUserAvatar(
  serverAvatar: string | undefined,
  persistedEntry?: PersistedAvatarEntry
): {
  avatar: string | undefined;
  fallbackDataUrl?: string;
  needsServerResync: boolean;
} {
  // Server already has a persisted uploaded avatar -> use it directly and keep local dataUrl as instant fallback
  if (isUploadedServerAvatar(serverAvatar)) {
    return {
      avatar: serverAvatar,
      fallbackDataUrl:
        persistedEntry?.kind === 'uploaded' && isSafeRasterDataUrl(persistedEntry.dataUrl)
          ? persistedEntry.dataUrl
          : undefined,
      needsServerResync: false
    };
  }

  // User previously uploaded a photo in this browser, but server doesn't have it (e.g. ephemeral container reset)
  if (persistedEntry?.kind === 'uploaded' && isSafeRasterDataUrl(persistedEntry.dataUrl)) {
    return {
      avatar: persistedEntry.dataUrl,
      fallbackDataUrl: persistedEntry.dataUrl,
      needsServerResync: true
    };
  }

  if (persistedEntry?.kind === 'removed') {
    return {
      avatar: undefined,
      needsServerResync: Boolean(serverAvatar)
    };
  }

  if (persistedEntry?.kind === 'preset' && persistedEntry.url) {
    return {
      avatar: persistedEntry.url,
      needsServerResync: serverAvatar !== persistedEntry.url
    };
  }

  return {
    avatar: serverAvatar,
    needsServerResync: false
  };
}

