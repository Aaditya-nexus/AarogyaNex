import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User as UserIcon,
  X
} from 'lucide-react';
import type { User } from '../types';
import { api } from '../services/api';
import { ROLE_CREDENTIALS } from '../utils/consultLogic';
import {
  ALLOWED_AVATAR_MIME_TYPES,
  MAX_AVATAR_BYTES,
  PROFILE_AVATAR_PRESETS,
  getUserInitials,
  validateProfileInput
} from '../utils/profileUtils';

export interface ProfileAvatarChange {
  kind: 'uploaded' | 'preset' | 'removed';
  dataUrl?: string;
  url?: string;
}

interface ProfileEditModalProps {
  isOpen: boolean;
  user: User;
  onClose: () => void;
  onSaved: (updatedUser: User, avatarChange?: ProfileAvatarChange) => void;
}

const MAX_RAW_SELECT_BYTES = 15 * 1024 * 1024; // Allow up to 15 MB phone photos and optimize automatically

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

async function prepareAvatarDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const mime = (file.type || '').toLowerCase();

  // Keep animated GIFs or already-compact small images intact
  if (mime === 'image/gif' || file.size <= 250 * 1024) {
    return rawDataUrl;
  }

  // Center-crop and downscale large photos (e.g. phone camera shots) to crisp 400x400
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        const targetSize = 400;
        const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        if (!side || side <= targetSize) {
          resolve(rawDataUrl);
          return;
        }
        const sx = Math.floor(((img.naturalWidth || img.width) - side) / 2);
        const sy = Math.floor(((img.naturalHeight || img.height) - side) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
        const outMime = mime === 'image/png' ? 'image/png' : 'image/jpeg';
        const optimized = canvas.toDataURL(outMime, 0.88);
        resolve(optimized || rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

const ROLE_BADGE_STYLES: Record<string, string> = {
  admin: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
  doctor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  receptionist: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  patient: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
};

export const ProfileEditModal: React.FC<ProfileEditModalProps> = ({
  isOpen,
  user,
  onClose,
  onSaved
}) => {
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [department, setDepartment] = useState(user.department || '');
  const [specialty, setSpecialty] = useState(user.specialty || '');
  const [bio, setBio] = useState(user.bio || '');

  // Avatar state: previewUrl drives what is displayed; upload/preset/remove flags drive payload
  const [previewUrl, setPreviewUrl] = useState<string>(user.avatar || '');
  const [pendingUploadDataUrl, setPendingUploadDataUrl] = useState<string | null>(null);
  const [pendingPresetUrl, setPendingPresetUrl] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState<boolean>(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [previewImgError, setPreviewImgError] = useState<boolean>(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(user.name || '');
    setEmail(user.email || '');
    setPhone(user.phone || '');
    setDepartment(user.department || '');
    setSpecialty(user.specialty || '');
    setBio(user.bio || '');
    setPreviewUrl(user.avatar || '');
    setPendingUploadDataUrl(null);
    setPendingPresetUrl(null);
    setRemoveAvatar(false);
    setSelectedFileName(null);
    setPreviewImgError(false);
    setFieldErrors({});
    setSubmitError(null);
    setIsSaving(false);
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const loginId = user.loginId || ROLE_CREDENTIALS[user.role]?.loginId || user.id;
  const roleLabel = ROLE_CREDENTIALS[user.role]?.label || user.role;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setSubmitError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const mime = (file.type || '').toLowerCase();
    if (!ALLOWED_AVATAR_MIME_TYPES.has(mime)) {
      setSubmitError('Please select a PNG, JPEG, WebP, or GIF image file.');
      e.target.value = '';
      return;
    }

    if (mime === 'image/gif' && file.size > MAX_AVATAR_BYTES) {
      setSubmitError('GIF profile pictures must be 2 MB or smaller.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_RAW_SELECT_BYTES) {
      setSubmitError('Selected photo is too large (max 15 MB).');
      e.target.value = '';
      return;
    }

    try {
      const preparedDataUrl = await prepareAvatarDataUrl(file);
      setPreviewUrl(preparedDataUrl);
      setPreviewImgError(false);
      setPendingUploadDataUrl(preparedDataUrl);
      setPendingPresetUrl(null);
      setRemoveAvatar(false);
      setSelectedFileName(file.name);
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to read the selected image file.');
    }
  };

  const handleSelectPreset = (presetUrl: string) => {
    setSubmitError(null);
    setPreviewUrl(presetUrl);
    setPreviewImgError(false);
    setPendingPresetUrl(presetUrl);
    setPendingUploadDataUrl(null);
    setRemoveAvatar(false);
    setSelectedFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemovePhoto = () => {
    setSubmitError(null);
    setPreviewUrl('');
    setPreviewImgError(false);
    setPendingUploadDataUrl(null);
    setPendingPresetUrl(null);
    setRemoveAvatar(true);
    setSelectedFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validation = validateProfileInput({
      name,
      email,
      phone,
      department,
      specialty,
      bio
    });

    if (!validation.valid || !validation.data) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setIsSaving(true);

    try {
      const payload: {
        name: string;
        email: string;
        phone?: string;
        department?: string;
        specialty?: string;
        bio?: string;
        avatar?: string;
        avatarDataUrl?: string;
        removeAvatar?: boolean;
      } = {
        ...validation.data
      };

      if (removeAvatar) {
        payload.removeAvatar = true;
      } else if (pendingUploadDataUrl) {
        payload.avatarDataUrl = pendingUploadDataUrl;
      } else if (pendingPresetUrl !== null) {
        payload.avatar = pendingPresetUrl;
      }

      const res = await api.updateUserProfile(user.id, payload);
      if (res?.user) {
        let avatarChange: ProfileAvatarChange | undefined;
        if (removeAvatar) {
          avatarChange = { kind: 'removed' };
        } else if (pendingUploadDataUrl) {
          avatarChange = { kind: 'uploaded', dataUrl: pendingUploadDataUrl, url: res.user.avatar };
        } else if (pendingPresetUrl !== null) {
          avatarChange = { kind: 'preset', url: pendingPresetUrl };
        }
        onSaved(res.user, avatarChange);
        onClose();
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to save profile changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-modal-title"
      data-testid="profile-edit-modal"
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-900 to-cyan-950 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <UserIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 id="edit-profile-modal-title" className="text-base font-bold tracking-tight">
                Edit Account Profile
              </h2>
              <p className="text-xs text-slate-300">
                Customize your display details &amp; profile picture for this login
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close Edit Profile"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Role & Login ID Info Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Active Role Login:
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md border uppercase tracking-wider ${
                  ROLE_BADGE_STYLES[user.role] || ROLE_BADGE_STYLES.admin
                }`}
              >
                {roleLabel}
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
              Login ID: {loginId}
            </span>
          </div>

          {/* Profile Picture Uploader */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="relative shrink-0 self-start sm:self-center">
                {previewUrl && !previewImgError ? (
                  <img
                    src={previewUrl}
                    alt={`${name || user.name} profile preview`}
                    data-testid="profile-avatar-preview"
                    onError={() => setPreviewImgError(true)}
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-cyan-500/60 shadow-md"
                  />
                ) : (
                  <div
                    data-testid="profile-avatar-initials"
                    className="w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-600 via-blue-600 to-indigo-600 text-white flex items-center justify-center font-extrabold text-2xl border-2 border-cyan-400/50 shadow-md"
                  >
                    {getUserInitials(name || user.name)}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Choose profile photo"
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white flex items-center justify-center shadow-md border-2 border-white dark:border-slate-900 transition"
                  title="Upload profile picture"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Profile Picture</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Upload any PNG, JPG, WebP, or GIF photo. It stays saved for this login until you change or remove it.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="profile-picture-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFileChange}
                    aria-label="Upload profile picture"
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition shadow-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                  </button>
                  {previewUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-semibold transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                  {selectedFileName && (
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate max-w-[180px]">
                      Selected: {selectedFileName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Avatar Presets */}
            <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-700/60">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2 flex items-center space-x-1">
                <Sparkles className="w-3 h-3 text-cyan-500" />
                <span>Or pick a quick portrait:</span>
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {PROFILE_AVATAR_PRESETS.map(preset => {
                  const selected = previewUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.url)}
                      aria-label={`Select ${preset.label} avatar`}
                      title={preset.label}
                      className={`relative rounded-xl p-0.5 transition ${
                        selected
                          ? 'ring-2 ring-cyan-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-300 dark:border-slate-700"
                      />
                      {selected && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-cyan-600 text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-start space-x-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Profile Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
              >
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={e => {
                  setName(e.target.value);
                  if (fieldErrors.name) setFieldErrors(prev => ({ ...prev, name: '' }));
                }}
                placeholder="Enter your full name"
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              {fieldErrors.name && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
              >
                Email Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors(prev => ({ ...prev, email: '' }));
                  }}
                  placeholder="name@aihms.org"
                  required
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              {fieldErrors.email && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              {fieldErrors.phone && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.phone}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-department"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
              >
                Department / Subtitle
              </label>
              <input
                id="profile-department"
                type="text"
                value={department}
                onChange={e => setDepartment(e.target.value)}
                placeholder="e.g. Cardiology, Hospital Administration"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              {fieldErrors.department && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.department}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="profile-specialty"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
              >
                Title / Specialty
              </label>
              <input
                id="profile-specialty"
                type="text"
                value={specialty}
                onChange={e => setSpecialty(e.target.value)}
                placeholder="e.g. Lead Architect, Interventional Cardiology, Patient Member"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              {fieldErrors.specialty && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.specialty}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="profile-bio"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Short Bio / Note
                </label>
                <span className="text-[11px] text-slate-400">{bio.length}/240</span>
              </div>
              <textarea
                id="profile-bio"
                rows={2}
                maxLength={240}
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="Optional note, shift info, or health preferences..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-none"
              />
              {fieldErrors.bio && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.bio}</p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center space-x-2 px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-bold shadow-md shadow-cyan-950/20 transition"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Profile</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
