'use client';

import { getSourceVideo } from './local-media-storage';
import { validateProject } from './project-validation';
import type { Project } from './types';

const DB_NAME = 'sonceibe-studio-workspace-v1';
const DB_VERSION = 1;
const HANDLE_STORE = 'handles';
const APP_FOLDER = 'SonCeibe Studio';
const USERS_FOLDER = 'users';
const PROJECTS_FOLDER = 'projects';

type PermissionMode = 'read' | 'readwrite';
type HandlePermission = 'granted' | 'denied' | 'prompt';

interface WritableLike {
  write(data: Blob | string): Promise<void>;
  close(): Promise<void>;
}

interface FileHandleLike {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<WritableLike>;
}

type FileSystemHandleLike = FileHandleLike | DirectoryHandleLike;

interface DirectoryHandleLike {
  kind: 'directory';
  name: string;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryHandleLike>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike>;
  values?: () => AsyncIterableIterator<FileSystemHandleLike>;
  queryPermission?(options?: { mode?: PermissionMode }): Promise<HandlePermission>;
  requestPermission?(options?: { mode?: PermissionMode }): Promise<HandlePermission>;
}

const pickerDirectories = new Map<string, DirectoryHandleLike>();
export function cachedWorkspacePickerDirectory(userId: string) {
  return pickerDirectories.get(userId);
}
export async function prepareWorkspacePickerDirectory(userId: string): Promise<void> {
  const handle = await getStoredHandle(userId);
  if (handle) pickerDirectories.set(userId, handle);
  else pickerDirectories.delete(userId);
}

interface PickerWindow extends Window {
  showDirectoryPicker?: (options?: { mode?: PermissionMode }) => Promise<DirectoryHandleLike>;
}

interface StoredHandle {
  userId: string;
  handle: DirectoryHandleLike;
  updatedAt: number;
}

export interface WorkspaceInfo {
  supported: boolean;
  configured: boolean;
  folderName: string;
  permission: HandlePermission | 'unavailable';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(HANDLE_STORE)) {
        request.result.createObjectStore(HANDLE_STORE, { keyPath: 'userId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir la configuración de carpeta local'));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error al acceder a la carpeta local'));
  });
}

async function saveHandle(userId: string, handle: DirectoryHandleLike): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(HANDLE_STORE, 'readwrite');
    tx.objectStore(HANDLE_STORE).put({ userId, handle, updatedAt: Date.now() } satisfies StoredHandle);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('No se pudo recordar la carpeta local'));
      tx.onabort = () => reject(tx.error ?? new Error('No se pudo recordar la carpeta local'));
    });
    pickerDirectories.set(userId, handle);
  } finally {
    db.close();
  }
}

async function getStoredHandle(userId: string): Promise<DirectoryHandleLike | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openDb();
  try {
    const tx = db.transaction(HANDLE_STORE, 'readonly');
    const record = await requestToPromise(
      tx.objectStore(HANDLE_STORE).get(userId) as IDBRequest<StoredHandle | undefined>
    );
    return record?.handle ?? null;
  } finally {
    db.close();
  }
}

async function permissionFor(handle: DirectoryHandleLike): Promise<HandlePermission> {
  if (!handle.queryPermission) return 'granted';
  try {
    return await handle.queryPermission({ mode: 'readwrite' });
  } catch {
    return 'prompt';
  }
}

async function usableHandle(userId: string, requestPermission: boolean): Promise<DirectoryHandleLike | null> {
  const handle = await getStoredHandle(userId);
  if (!handle) return null;

  let permission = await permissionFor(handle);
  if (permission === 'prompt' && requestPermission && handle.requestPermission) {
    permission = await handle.requestPermission({ mode: 'readwrite' });
  }
  return permission === 'granted' ? handle : null;
}

function safeFolderName(value: string): string {
  return (value || 'user')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'user';
}

async function getAppRoot(handle: DirectoryHandleLike, create: boolean): Promise<DirectoryHandleLike> {
  return handle.getDirectoryHandle(APP_FOLDER, { create });
}

async function getUserRoot(handle: DirectoryHandleLike, userId: string, create: boolean): Promise<DirectoryHandleLike> {
  const root = await getAppRoot(handle, create);
  const users = await root.getDirectoryHandle(USERS_FOLDER, { create });
  return users.getDirectoryHandle(safeFolderName(userId), { create });
}

async function getProjectsDirectory(handle: DirectoryHandleLike, userId: string, create: boolean): Promise<DirectoryHandleLike> {
  const userRoot = await getUserRoot(handle, userId, create);
  return userRoot.getDirectoryHandle(PROJECTS_FOLDER, { create });
}

async function getProjectDirectory(
  handle: DirectoryHandleLike,
  userId: string,
  projectId: string,
  create: boolean
): Promise<DirectoryHandleLike> {
  const projects = await getProjectsDirectory(handle, userId, create);
  return projects.getDirectoryHandle(projectId, { create });
}

function safeFileName(value: string): string {
  return (value || 'audio.mp3')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180) || 'audio.mp3';
}

async function writeFile(handle: FileHandleLike, data: Blob | string): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}

export function isWorkspaceFolderSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as PickerWindow).showDirectoryPicker === 'function';
}

export async function chooseWorkspaceFolder(userId: string): Promise<WorkspaceInfo> {
  const picker = (window as PickerWindow).showDirectoryPicker;
  if (!picker) throw new Error('Este navegador no permite seleccionar una carpeta de trabajo. Usa Chrome o Edge actualizado.');

  const handle = await picker.call(window, { mode: 'readwrite' });
  await saveHandle(userId, handle);
  await getUserRoot(handle, userId, true);
  return {
    supported: true,
    configured: true,
    folderName: handle.name,
    permission: await permissionFor(handle),
  };
}

export async function getWorkspaceInfo(userId: string): Promise<WorkspaceInfo> {
  const supported = isWorkspaceFolderSupported();
  if (!supported) {
    return { supported: false, configured: false, folderName: '', permission: 'unavailable' };
  }

  const handle = await getStoredHandle(userId);
  if (!handle) {
    return { supported: true, configured: false, folderName: '', permission: 'prompt' };
  }

  return {
    supported: true,
    configured: true,
    folderName: handle.name,
    permission: await permissionFor(handle),
  };
}

export async function requestWorkspacePermission(userId: string): Promise<boolean> {
  return Boolean(await usableHandle(userId, true));
}

export async function saveProjectSnapshotToWorkspace(userId: string, project: Project): Promise<boolean> {
  const handle = await usableHandle(userId, false);
  if (!handle) return false;

  const projectDir = await getProjectDirectory(handle, userId, project.id, true);
  const fileHandle = await projectDir.getFileHandle('project.json', { create: true });
  await saveWorkspaceVideo(userId, project, projectDir);
  const payload = JSON.stringify({
    format: 'sonceibe-studio-project',
    version: 1,
    savedAt: Date.now(),
    project,
  }, null, 2);
  await writeFile(fileHandle, payload);
  return true;
}

export async function saveProjectsToWorkspace(userId: string, projects: Project[]): Promise<number> {
  const handle = await usableHandle(userId, false);
  if (!handle) return 0;

  let saved = 0;
  for (const project of projects) {
    const projectDir = await getProjectDirectory(handle, userId, project.id, true);
    const fileHandle = await projectDir.getFileHandle('project.json', { create: true });
    await saveWorkspaceVideo(userId, project, projectDir);
    const payload = JSON.stringify({
      format: 'sonceibe-studio-project',
      version: 1,
      savedAt: Date.now(),
      project,
    }, null, 2);
    await writeFile(fileHandle, payload);
    saved += 1;
  }
  return saved;
}

async function readWorkspaceProject(entry: DirectoryHandleLike): Promise<Project> {
  const file = await (await entry.getFileHandle('project.json')).getFile();
  const parsed = JSON.parse(await file.text());
  return validateProject(parsed?.project ?? parsed);
}

async function readWorkspaceProjectWithVideo(entry: DirectoryHandleLike, project: Project): Promise<Project> {
  const bg = project.settings.background;
  if (!bg.videoUrl) return project;
  const video = await (await entry.getFileHandle('source-video.bin')).getFile();
  bg.videoUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(new Blob([video], { type: 'video/mp4' }));
  });
  return project;
}

export async function* listWorkspaceProjects(userId: string) {
  const handle = await usableHandle(userId, false);
  if (!handle) return;
  let projectsDir: DirectoryHandleLike;
  try {
    projectsDir = await getProjectsDirectory(handle, userId, false);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return;
    throw error;
  }
  if (!projectsDir.values) return;
  for await (const entry of projectsDir.values()) {
    if (entry.kind !== 'directory') continue;
    try {
      const project = await readWorkspaceProject(entry);
      yield {
        project,
        open: async () => readWorkspaceProjectWithVideo(entry, await readWorkspaceProject(entry)),
        readAudio: (name: string) => readWorkspaceAudio(entry, name),
      };
    } catch {
      // Continue listing valid projects when one folder is incomplete.
    }
  }
}

export async function loadProjectsFromWorkspace(userId: string): Promise<Project[]> {
  try {
    const recovered: Project[] = [];
    for await (const entry of listWorkspaceProjects(userId)) {
      try { recovered.push(await entry.open()); }
      catch { /* Continue recovering projects whose media is available. */ }
    }
    return recovered;
  } catch {
    return [];
  }
}

export async function saveProjectAudioToWorkspace(
  userId: string,
  projectId: string,
  file: File
): Promise<boolean> {
  const handle = await usableHandle(userId, false);
  if (!handle) return false;

  const projectDir = await getProjectDirectory(handle, userId, projectId, true);
  const audioDir = await projectDir.getDirectoryHandle('audio', { create: true });
  const fileHandle = await audioDir.getFileHandle(safeFileName(file.name), { create: true });
  await writeFile(fileHandle, file);
  return true;
}

async function readWorkspaceAudio(projectDir: DirectoryHandleLike, audioName: string): Promise<File | null> {
  if (!audioName) return null;
  try {
    const audioDir = await projectDir.getDirectoryHandle('audio', { create: false });
    const fileHandle = await audioDir.getFileHandle(safeFileName(audioName), { create: false });
    return await fileHandle.getFile();
  } catch {
    return null;
  }
}

export async function getProjectAudioFromWorkspace(userId: string, projectId: string, audioName: string): Promise<File | null> {
  const handle = await usableHandle(userId, false);
  if (!handle || !audioName) return null;
  try {
    return await readWorkspaceAudio(await getProjectDirectory(handle, userId, projectId, false), audioName);
  } catch {
    return null;
  }
}

async function saveWorkspaceVideo(userId: string, project: Project, directory: DirectoryHandleLike) {
  const url = project.settings.background.videoUrl;
  if (!url) return;
  try {
    const marker = await (await directory.getFileHandle('source-video.key')).getFile();
    const existing = await (await directory.getFileHandle('source-video.bin')).getFile();
    if (await marker.text() === url && existing.size > 0) return;
  } catch { /* First copy or an incomplete previous write. */ }
  const file = await getSourceVideo(userId, project.id, url);
  if (!file) throw new Error('No se encuentra el vídeo para la copia de la carpeta');
  await writeFile(await directory.getFileHandle('source-video.bin', { create: true }), file);
  await writeFile(await directory.getFileHandle('source-video.key', { create: true }), url);
}
