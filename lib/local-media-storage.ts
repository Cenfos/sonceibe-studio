'use client';

const DB_NAME = 'sonceibe-studio-local-v1';
const DB_VERSION = 2;
const MEDIA_STORE = 'media';
const EXPORTS_STORE = 'exports';
const VIDEO_FOLDERS_STORE = 'video-folders';

export const LOCAL_AUDIO_URL = 'sonceibe-local://audio';

export type MediaKind = 'audio' | 'video' | `source-video/${string}`;

interface MediaRecord {
  key: string;
  userId: string;
  projectId: string;
  kind: MediaKind;
  name: string;
  type: string;
  blob: Blob;
  updatedAt: number;
  sourceUpdatedAt?: number;
}

export interface StoredProjectVideo {
  file: File;
  sourceUpdatedAt: number;
}

export interface StudioVideoExport {
  id: string;
  projectId: string;
  name: string;
  createdAt: number;
  scope: 'full' | 'reel';
}

interface ExportRecord extends StudioVideoExport {
  userId: string;
  blob: Blob;
}

export interface VideoDirectoryHandle {
  name: string;
  values(): AsyncIterableIterator<
    | { kind: 'file'; name: string; getFile(): Promise<File> }
    | ({ kind: 'directory' } & VideoDirectoryHandle)
  >;
  queryPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
  requestPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
}

function mediaKey(userId: string, projectId: string, kind: MediaKind): string {
  return `${userId}:${projectId}:${kind}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este navegador'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        const store = db.createObjectStore(MEDIA_STORE, { keyPath: 'key' });
        store.createIndex('project', ['userId', 'projectId'], { unique: false });
      }
      if (!db.objectStoreNames.contains(EXPORTS_STORE)) {
        db.createObjectStore(EXPORTS_STORE, { keyPath: 'id' }).createIndex('user', 'userId');
      }
      if (!db.objectStoreNames.contains(VIDEO_FOLDERS_STORE)) db.createObjectStore(VIDEO_FOLDERS_STORE);
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir el almacenamiento local'));
  });
}

export async function saveStudioVideoExport(userId: string, projectId: string, name: string, blob: Blob, scope: StudioVideoExport['scope']) {
  const db = await openDb();
  try {
    const tx = db.transaction(EXPORTS_STORE, 'readwrite');
    tx.objectStore(EXPORTS_STORE).put({ id: crypto.randomUUID(), userId, projectId, name, createdAt: Date.now(), scope, blob } satisfies ExportRecord);
    await transactionDone(tx);
  } finally { db.close(); }
}

export async function listStudioVideoExports(userId: string): Promise<StudioVideoExport[]> {
  const db = await openDb();
  try {
    const index = db.transaction(EXPORTS_STORE).objectStore(EXPORTS_STORE).index('user');
    const entries = await requestToPromise(index.getAll(userId) as IDBRequest<ExportRecord[]>);
    return entries.map(({ id, projectId, name, createdAt, scope }) => ({ id, projectId, name, createdAt, scope }));
  } finally { db.close(); }
}

export async function getStudioVideoExport(userId: string, id: string): Promise<File | null> {
  const db = await openDb();
  try {
    const store = db.transaction(EXPORTS_STORE).objectStore(EXPORTS_STORE);
    const record = await requestToPromise(store.get(id) as IDBRequest<ExportRecord | undefined>);
    return record?.userId === userId ? new File([record.blob], record.name, { type: 'video/mp4', lastModified: record.createdAt }) : null;
  } finally { db.close(); }
}

export async function getVideoDirectory(userId: string): Promise<VideoDirectoryHandle | undefined> {
  const db = await openDb();
  try {
    return await requestToPromise(db.transaction(VIDEO_FOLDERS_STORE).objectStore(VIDEO_FOLDERS_STORE).get(userId));
  } finally { db.close(); }
}

export async function saveVideoDirectory(userId: string, directory: VideoDirectoryHandle) {
  const db = await openDb();
  try {
    const tx = db.transaction(VIDEO_FOLDERS_STORE, 'readwrite');
    tx.objectStore(VIDEO_FOLDERS_STORE).put(directory, userId);
    await transactionDone(tx);
  } finally { db.close(); }
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error de almacenamiento local'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Error de almacenamiento local'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Operación de almacenamiento cancelada'));
  });
}

export async function saveProjectAudio(userId: string, projectId: string, file: File): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    const store = tx.objectStore(MEDIA_STORE);
    const record: MediaRecord = {
      key: mediaKey(userId, projectId, 'audio'),
      userId,
      projectId,
      kind: 'audio',
      name: file.name,
      type: file.type || 'audio/mpeg',
      blob: file,
      updatedAt: Date.now(),
    };
    store.put(record);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function getProjectAudio(userId: string, projectId: string): Promise<File | null> {
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readonly');
    const record = await requestToPromise(
      tx.objectStore(MEDIA_STORE).get(mediaKey(userId, projectId, 'audio')) as IDBRequest<MediaRecord | undefined>
    );
    if (!record?.blob) return null;
    return new File([record.blob], record.name || 'audio.mp3', {
      type: record.type || record.blob.type || 'audio/mpeg',
      lastModified: record.updatedAt,
    });
  } finally {
    db.close();
  }
}

export async function saveProjectVideo(
  userId: string,
  projectId: string,
  file: File,
  sourceUpdatedAt: number
): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    const record: MediaRecord = {
      key: mediaKey(userId, projectId, 'video'),
      userId,
      projectId,
      kind: 'video',
      name: file.name,
      type: file.type || 'video/mp4',
      blob: file,
      updatedAt: Date.now(),
      sourceUpdatedAt,
    };
    tx.objectStore(MEDIA_STORE).put(record);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function getProjectVideo(userId: string, projectId: string): Promise<StoredProjectVideo | null> {
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readonly');
    const record = await requestToPromise(
      tx.objectStore(MEDIA_STORE).get(mediaKey(userId, projectId, 'video')) as IDBRequest<MediaRecord | undefined>
    );
    if (!record?.blob) return null;
    return {
      file: new File([record.blob], record.name || 'sonceibe-video.mp4', {
        type: record.type || record.blob.type || 'video/mp4',
        lastModified: record.updatedAt,
      }),
      sourceUpdatedAt: record.sourceUpdatedAt ?? 0,
    };
  } finally {
    db.close();
  }
}

export async function deleteProjectMedia(userId: string, projectId: string): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    const index = tx.objectStore(MEDIA_STORE).index('project');
    const range = IDBKeyRange.only([userId, projectId]);

    await new Promise<void>((resolve, reject) => {
      const cursorRequest = index.openKeyCursor(range);
      cursorRequest.onerror = () => reject(cursorRequest.error ?? new Error('No se pudo borrar el contenido local'));
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) {
          resolve();
          return;
        }
        tx.objectStore(MEDIA_STORE).delete(cursor.primaryKey);
        cursor.continue();
      };
    });

    await transactionDone(tx);
  } finally {
    db.close();
  }
}

/** Source footage is separate from the generated MP4 cache. Immutable keys keep undo/history safe. */
export async function saveSourceVideo(userId: string, projectId: string, file: File): Promise<string> {
  const kind: MediaKind = `source-video/${crypto.randomUUID()}`;
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    tx.objectStore(MEDIA_STORE).put({ key: mediaKey(userId, projectId, kind), userId, projectId, kind, name: file.name, type: file.type || 'video/mp4', blob: file, updatedAt: Date.now() } satisfies MediaRecord);
    await transactionDone(tx);
    return `sonceibe-local://${kind}`;
  } finally { db.close(); }
}
export async function getSourceVideo(userId: string, projectId: string, url: string): Promise<File | null> {
  if (!url.startsWith('sonceibe-local://source-video/')) {
    if (!url) return null;
    const response = await fetch(url);
    if (!response.ok) throw new Error('No se pudo leer el vídeo de fondo');
    const blob = await response.blob();
    return new File([blob], 'video.mp4', { type: blob.type || 'video/mp4' });
  }
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readonly');
    const record = await requestToPromise(tx.objectStore(MEDIA_STORE).get(mediaKey(userId, projectId, url.slice('sonceibe-local://'.length) as MediaKind)) as IDBRequest<MediaRecord | undefined>);
    return record?.blob ? new File([record.blob], record.name, { type: record.type }) : null;
  } finally { db.close(); }
}
export async function deleteProjectAudio(userId: string, projectId: string): Promise<void> {
  const db = await openDb();
  try { const tx = db.transaction(MEDIA_STORE, 'readwrite'); tx.objectStore(MEDIA_STORE).delete(mediaKey(userId, projectId, 'audio')); await transactionDone(tx); }
  finally { db.close(); }
}
