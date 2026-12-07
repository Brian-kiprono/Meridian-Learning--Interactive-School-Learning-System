import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { isFirebaseConfigured, storage } from '../firebase/config';

const MAX_ASSET_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_ASSET_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
  'video/mp4',
]);

export interface StoredFileRecord {
  id: string;
  name: string;
  size: number;
  contentType: string;
  url: string;
  storagePath: string;
  provider: 'firebase-storage' | 'local-dev-adapter';
  uploadedAt: string;
}

export function validateUploadFile(file: File, kind: 'avatar' | 'course-asset' | 'submission'): string | null {
  if (!file || file.size === 0) return 'Selected file is empty.';
  const limit = kind === 'avatar' ? MAX_AVATAR_BYTES : MAX_ASSET_BYTES;
  if (file.size > limit) {
    return `File exceeds the ${Math.round(limit / (1024 * 1024))} MB upload limit.`;
  }
  if (kind === 'avatar' && !file.type.startsWith('image/')) {
    return 'Profile avatars must be PNG, JPEG, or WebP images.';
  }
  if (!ALLOWED_ASSET_TYPES.has(file.type)) {
    return 'Unsupported file type. Allowed formats: PNG, JPEG, WebP, PDF, TXT, MP4.';
  }
  return null;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

const LOCAL_FILES_KEY = 'meridian_local_dev_files_v1';

export function listLocalUploadedFiles(): StoredFileRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_FILES_KEY);
    return raw ? (JSON.parse(raw) as StoredFileRecord[]) : [];
  } catch {
    return [];
  }
}

export async function uploadResourceFile(params: {
  file: File;
  kind: 'avatar' | 'course-asset' | 'submission';
  scopeId: string;
  userId: string;
  useCloud: boolean;
  onProgress?: (percent: number) => void;
}): Promise<StoredFileRecord> {
  const { file, kind, scopeId, userId, useCloud, onProgress } = params;
  const validationError = validateUploadFile(file, kind);
  if (validationError) {
    throw new Error(validationError);
  }

  const safeName = `${Date.now()}-${sanitizeFilename(file.name)}`;
  const storagePath =
    kind === 'avatar'
      ? `avatars/${userId}/${safeName}`
      : kind === 'course-asset'
      ? `course-assets/${scopeId}/${safeName}`
      : `submissions/${scopeId}/${userId}/${safeName}`;

  if (useCloud && isFirebaseConfigured && storage) {
    const fileRef = ref(storage, storagePath);
    const task = uploadBytesResumable(fileRef, file, { contentType: file.type });

    return new Promise<StoredFileRecord>((resolve, reject) => {
      task.on(
        'state_changed',
        (snapshot) => {
          const pct = snapshot.totalBytes > 0
            ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
            : 0;
          onProgress?.(pct);
        },
        (err) => reject(new Error(`Storage upload failed: ${err.message}`)),
        async () => {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({
            id: safeName,
            name: file.name,
            size: file.size,
            contentType: file.type,
            url,
            storagePath,
            provider: 'firebase-storage',
            uploadedAt: new Date().toISOString(),
          });
        },
      );
    });
  }

  // Honest Local Development Adapter (never pretends to upload to cloud)
  onProgress?.(50);
  const objectUrl = URL.createObjectURL(file);
  const record: StoredFileRecord = {
    id: safeName,
    name: file.name,
    size: file.size,
    contentType: file.type,
    url: objectUrl,
    storagePath,
    provider: 'local-dev-adapter',
    uploadedAt: new Date().toISOString(),
  };

  const existing = listLocalUploadedFiles();
  window.localStorage.setItem(LOCAL_FILES_KEY, JSON.stringify([record, ...existing].slice(0, 25)));
  onProgress?.(100);
  return record;
}

export async function deleteResourceFile(record: StoredFileRecord): Promise<void> {
  if (record.provider === 'firebase-storage' && storage) {
    await deleteObject(ref(storage, record.storagePath));
    return;
  }
  const existing = listLocalUploadedFiles().filter((item) => item.id !== record.id);
  window.localStorage.setItem(LOCAL_FILES_KEY, JSON.stringify(existing));
}
