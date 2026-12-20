import { useEffect, useMemo, useRef, useState } from 'react';
import { FolderOpen, Pencil, Play, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getStudioVideoExport, getVideoDirectory, listStudioVideoExports, saveVideoDirectory, type VideoDirectoryHandle } from '@/lib/local-media-storage';
import { listWorkspaceProjects } from '@/lib/local-workspace';
import { MAX_SOURCE_VIDEO_BYTES, openSourceVideo, releaseVideo } from '@/lib/source-video';
import { useStore } from '@/lib/store';
import { useStudioUserId } from '@/lib/studio-user-context';
import { createDefaultProjectSettings } from '@/lib/types';
import { VideoCover } from './video-cover';

const videoExtension = /\.(mp4|m4v|mov|webm)$/i;

interface LibraryVideo {
  id: string;
  name: string;
  location: string;
  projectId?: string;
  read: () => Promise<File | null>;
}

function selectedVideo(file: File): LibraryVideo {
  return {
    id: file.webkitRelativePath || `${file.name}:${file.size}:${file.lastModified}`,
    name: file.name,
    location: file.webkitRelativePath.split('/').slice(0, -1).join('/') || 'En este dispositivo',
    read: async () => file,
  };
}

type VideoWindow = Window & {
  showDirectoryPicker?: (options: { id: string; mode: 'read'; startIn: 'videos' }) => Promise<VideoDirectoryHandle>;
};

async function* folderVideos(directory: VideoDirectoryHandle, path = directory.name): AsyncGenerator<LibraryVideo> {
  for await (const entry of directory.values()) {
    const relativePath = `${path}/${entry.name}`;
    if (entry.kind === 'directory') yield* folderVideos(entry, relativePath);
    else if (videoExtension.test(entry.name)) {
      yield { id: relativePath, name: entry.name, location: path, read: () => entry.getFile() };
    }
  }
}

export function VideoLibrary({ selectedFolder, setSelectedFolder }: {
  selectedFolder: File[] | null;
  setSelectedFolder: (files: File[] | null) => void;
}) {
  const userId = useStudioUserId();
  const { projects, openProject, importProject } = useStore();
  const [stored, setStored] = useState<LibraryVideo[]>([]);
  const [files, setFiles] = useState<LibraryVideo[]>([]);
  const [pickedFiles, setPickedFiles] = useState<LibraryVideo[]>([]);
  const [query, setQuery] = useState('');
  const [directory, setDirectory] = useState<VideoDirectoryHandle>();
  const [needsPermission, setNeedsPermission] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string>();
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  const folderInput = useRef<HTMLInputElement>(null);
  const filesInput = useRef<HTMLInputElement>(null);
  const alreadySelectedFolder = useRef(selectedFolder !== null);
  const folderFiles = useMemo(() => selectedFolder?.map(selectedVideo), [selectedFolder]);

  useEffect(() => {
    let active = true;
    const savedFolder = alreadySelectedFolder.current ? undefined : getVideoDirectory(userId);
    void Promise.allSettled([listStudioVideoExports(userId), savedFolder]).then(async ([exports, savedDirectory]) => {
      if (!active) return;
      if (exports.status === 'fulfilled') {
        setStored(exports.value.sort((a, b) => b.createdAt - a.createdAt).map(entry => ({
          id: entry.id, name: entry.name, location: entry.scope === 'reel' ? 'Reel de Studio' : 'Exportación de Studio',
          projectId: entry.projectId, read: () => getStudioVideoExport(userId, entry.id),
        })));
      } else toast.error('No se pudieron leer las exportaciones guardadas');
      if (savedDirectory.status !== 'fulfilled' || !savedDirectory.value) return;
      const handle = savedDirectory.value;
      setDirectory(handle);
      if (handle.queryPermission && await handle.queryPermission({ mode: 'read' }) !== 'granted') {
        if (active) setNeedsPermission(true);
        return;
      }
      const entries: LibraryVideo[] = [];
      for await (const entry of folderVideos(handle)) entries.push(entry);
      if (active) setFiles(entries);
    }).catch(() => {
      if (active) { setNeedsPermission(true); toast.error('No se pudo leer la carpeta de vídeos'); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  const scanFolder = async (handle: VideoDirectoryHandle) => {
    const entries: LibraryVideo[] = [];
    for await (const entry of folderVideos(handle)) entries.push(entry);
    setFiles(entries);
    setNeedsPermission(false);
  };

  const selectFolder = async () => {
    if (typeof (window as VideoWindow).showDirectoryPicker !== 'function') {
      folderInput.current?.click();
      return;
    }
    setLoading(true);
    try {
      const handle = await (window as VideoWindow).showDirectoryPicker!({ id: 'studio-videos', mode: 'read', startIn: 'videos' });
      await scanFolder(handle);
      setDirectory(handle);
      setSelectedFolder(null);
      await saveVideoDirectory(userId, handle).catch(() => toast.warning('Carpeta abierta. Studio no pudo recordarla para la próxima sesión.'));
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        if (error instanceof DOMException && ['SecurityError', 'NotSupportedError'].includes(error.name)) folderInput.current?.click();
        else toast.error('No se pudo abrir la carpeta de vídeos');
      }
    } finally { setLoading(false); }
  };

  const refreshFolder = async () => {
    if (!directory) return;
    setLoading(true);
    try {
      if (directory.requestPermission && await directory.requestPermission({ mode: 'read' }) !== 'granted') {
        setNeedsPermission(true);
        return;
      }
      await scanFolder(directory);
    } catch { setNeedsPermission(true); toast.error('No se pudo actualizar la carpeta de vídeos'); }
    finally { setLoading(false); }
  };

  const showVideo = async (entry: LibraryVideo) => {
    setBusy(entry.id);
    try {
      const file = await entry.read();
      if (!file) throw new Error('Ese vídeo ya no está disponible');
      setPreview({ file, url: URL.createObjectURL(file) });
    } catch { toast.error('No se pudo abrir el vídeo'); }
    finally { setBusy(undefined); }
  };

  const editVideo = async (entry: LibraryVideo) => {
    if (entry.projectId && projects.some(project => project.id === entry.projectId)) {
      openProject(entry.projectId);
      return;
    }
    setBusy(entry.id);
    try {
      if (entry.projectId) {
        for await (const backup of listWorkspaceProjects(userId)) {
          if (backup.project.id !== entry.projectId) continue;
          const project = await backup.open();
          await importProject(project, await backup.readAudio(project.settings.audioName), true, 'workspace');
          return;
        }
      }
      const file = await entry.read();
      if (!file) throw new Error('Ese vídeo ya no está disponible');
      if (file.size > MAX_SOURCE_VIDEO_BYTES) throw new Error('Para editarlo como vídeo, el archivo debe ocupar 100 MB o menos');
      const url = URL.createObjectURL(file);
      try {
        const video = await openSourceVideo(url);
        const { duration, videoHeight, videoWidth } = video;
        releaseVideo(video);
        if (!Number.isFinite(duration) || duration <= 0) throw new Error('No se pudo leer la duración del vídeo');
        const settings = createDefaultProjectSettings();
        settings.title = file.name.replace(videoExtension, '');
        settings.showTitle = false;
        settings.exportConfig.orientation = videoHeight > videoWidth ? 'portrait' : 'landscape';
        settings.background = { ...settings.background, type: 'video', videoUrl: url, videoName: file.name, videoDuration: duration, videoEnd: duration, overlay: 0 };
        await importProject({ id: crypto.randomUUID(), settings }, null, false);
      } finally { URL.revokeObjectURL(url); }
    } catch (error) { toast.error(error instanceof Error ? error.message : 'No se pudo abrir el proyecto'); }
    finally { setBusy(undefined); }
  };

  const localFiles = Array.from(new Map([...pickedFiles, ...(folderFiles ?? files)].map(entry => [entry.id, entry])).values());
  const entries = [...stored, ...localFiles.sort((a, b) => a.name.localeCompare(b.name, 'es'))];
  const visible = entries.filter(entry => entry.name.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" className="gap-2" disabled={loading} onClick={() => void selectFolder()}><FolderOpen className="h-4 w-4" />{directory || selectedFolder ? 'Cambiar carpeta de vídeos' : 'Elegir carpeta de vídeos'}</Button>
        <Button size="sm" variant="outline" onClick={() => filesInput.current?.click()}>Elegir archivos de vídeo</Button>
        {directory && <Button size="sm" variant="ghost" className="gap-2" disabled={loading} onClick={() => void refreshFolder()}><RefreshCw className="h-4 w-4" />{needsPermission ? 'Reconectar carpeta' : 'Actualizar carpeta'}</Button>}
        <input ref={folderInput} type="file" aria-label="Carpeta de vídeos" {...{ webkitdirectory: '' }} className="hidden" onChange={event => {
          const selected = Array.from(event.target.files ?? []);
          if (!selected.length) return;
          event.target.value = '';
          setDirectory(undefined);
          setNeedsPermission(false);
          setSelectedFolder(selected.filter(file => videoExtension.test(file.name)));
        }} />
        <input ref={filesInput} type="file" aria-label="Archivos de vídeo del PC" accept=".mp4,.m4v,.mov,.webm" multiple className="hidden" onChange={event => {
          const selected = Array.from(event.target.files ?? []).filter(file => videoExtension.test(file.name)).map(selectedVideo);
          event.target.value = '';
          setPickedFiles(previous => Array.from(new Map([...previous, ...selected].map(entry => [entry.id, entry])).values()));
        }} />
      </div>
      {entries.length > 0 && <Input type="search" aria-label="Buscar vídeos" placeholder="Buscar por nombre" className="max-w-sm" value={query} onChange={event => setQuery(event.target.value)} />}
      <p role="status" className="text-sm text-muted-foreground">{loading ? 'Buscando vídeos…' : query.trim() ? `${visible.length} de ${entries.length} vídeos` : `${entries.length} ${entries.length === 1 ? 'vídeo disponible' : 'vídeos disponibles'}`}</p>
      {!entries.length && !loading && <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Exporta un vídeo desde Studio o elige la carpeta donde ya guardas tus vídeos.</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {visible.map(entry => <li key={entry.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
          <VideoCover read={entry.read} />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium" title={entry.name}>{entry.name}</p><p className="truncate text-xs text-muted-foreground">{entry.location}</p></div>
          <div className="flex flex-wrap gap-1">
            <Button size="sm" variant="ghost" aria-label={`Ver ${entry.name}`} disabled={!!busy} onClick={() => void showVideo(entry)}><Play className="mr-1 h-4 w-4" />Ver</Button>
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void editVideo(entry)}><Pencil className="mr-1 h-4 w-4" />{entry.projectId ? 'Seguir editando' : 'Editar como vídeo'}</Button>
          </div>
        </li>)}
      </ul>
      <Dialog open={Boolean(preview)} onOpenChange={open => { if (!open) setPreview(undefined); }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle className="break-all">{preview?.file.name}</DialogTitle><DialogDescription>Reproducción del vídeo guardado</DialogDescription></DialogHeader>
          {preview && <><video src={preview.url} controls playsInline className="max-h-[65vh] w-full rounded-lg bg-black" onError={() => toast.error('Studio no pudo reproducir este formato de vídeo')} />
            <Button variant="outline" asChild><a href={preview.url} download={preview.file.name}>Guardar una copia</a></Button></>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
