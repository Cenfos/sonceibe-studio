'use client';

import { useEffect, useState } from 'react';
import { FolderOpen, HardDrive, RefreshCw, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStore } from '@/lib/store';
import { useStudioUserId } from '@/lib/studio-user-context';
import {
  chooseWorkspaceFolder,
  getWorkspaceInfo,
  loadProjectsFromWorkspace,
  requestWorkspacePermission,
  saveProjectsToWorkspace,
  getProjectAudioFromWorkspace,
  type WorkspaceInfo,
} from '@/lib/local-workspace';
import { filterDeletedProjects, purgeDeletedWorkspaceProjects } from '@/lib/project-deletion';
import { toast } from 'sonner';

const initialInfo: WorkspaceInfo = {
  supported: false,
  configured: false,
  folderName: '',
  permission: 'prompt',
};

export function WorkspaceControl({ onChange }: { onChange: () => void }) {
  const { projects, importProject } = useStore();
  const userId = useStudioUserId();
  const [info, setInfo] = useState<WorkspaceInfo>(initialInfo);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getWorkspaceInfo(userId)
      .then(setInfo)
      .catch(() => setInfo({ ...initialInfo, supported: false, permission: 'unavailable' }));
  }, [userId]);

  const selectFolder = async () => {
    setBusy(true);
    try {
      const next = await chooseWorkspaceFolder(userId);
      setInfo(next);
      await purgeDeletedWorkspaceProjects(userId);
      const count = await saveProjectsToWorkspace(userId, projects);
      toast.success(`Carpeta de trabajo conectada · ${count} proyecto${count !== 1 ? 's' : ''} sincronizado${count !== 1 ? 's' : ''}`);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error('Failed to choose workspace:', error);
      toast.error(error instanceof Error ? error.message : 'No se pudo configurar la carpeta de trabajo');
    } finally {
      setBusy(false);
      onChange();
    }
  };

  const reconnect = async () => {
    setBusy(true);
    try {
      const granted = await requestWorkspacePermission(userId);
      const next = await getWorkspaceInfo(userId);
      setInfo(next);
      if (!granted) {
        toast.error('No se concedió permiso para usar la carpeta de trabajo');
        return;
      }
      await purgeDeletedWorkspaceProjects(userId);
      const count = await saveProjectsToWorkspace(userId, projects);
      toast.success(`Carpeta reconectada · ${count} proyecto${count !== 1 ? 's' : ''} sincronizado${count !== 1 ? 's' : ''}`);
    } catch (error) {
      console.error('Failed to reconnect workspace:', error);
      toast.error('No se pudo reconectar la carpeta de trabajo');
    } finally {
      setBusy(false);
      onChange();
    }
  };

  const recover = async () => {
    setBusy(true);
    try {
      await purgeDeletedWorkspaceProjects(userId);
      const recovered = filterDeletedProjects(userId, await loadProjectsFromWorkspace(userId));
      if (recovered.length === 0) {
        toast.info('No hay proyectos recuperables en esta carpeta');
        return;
      }

      let restored = 0;
      for (const project of recovered) {
        const existing = projects.find(item => item.id === project.id);
        if (existing && existing.settings.updatedAt >= project.settings.updatedAt) continue;
        const audio = await getProjectAudioFromWorkspace(userId, project.id, project.settings.audioName);
        if (!await importProject(project, audio, false)) break;
        restored += 1;
      }
      if (restored) toast.success(`${restored} proyecto${restored !== 1 ? 's' : ''} recuperado${restored !== 1 ? 's' : ''} desde la carpeta del PC`);
    } catch (error) {
      console.error('Failed to recover workspace projects:', error);
      toast.error('No se pudieron recuperar los proyectos de la carpeta');
    } finally {
      setBusy(false);
    }
  };

  if (!info.supported) return null;

  const connected = info.configured && info.permission === 'granted';

  return (
    <div className="rounded-lg border border-border bg-card/50 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15">
          <HardDrive className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium">Carpeta de trabajo</div>
          <div className="text-xs text-muted-foreground break-words">
            {connected
              ? `Carpeta elegida: ${info.folderName} · copias locales automáticas`
              : info.configured
                ? `${info.folderName} · necesita permiso`
                : 'Conecta una carpeta para guardar copias automáticas de tus proyectos y audios'}
          </div>
        </div>
        {!info.configured ? (
          <Button size="sm" variant="outline" onClick={selectFolder} disabled={busy} className="gap-1.5 shrink-0">
            <FolderOpen className="h-4 w-4" />
            Conectar carpeta
          </Button>
        ) : connected ? (
          <div className="flex items-center gap-1 shrink-0">
            <Button size="sm" variant="ghost" onClick={onChange} disabled={busy} aria-label="Actualizar carpeta de trabajo" title="Actualizar carpeta de trabajo">
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={recover} disabled={busy} title="Recuperar proyectos desde esta carpeta">
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={selectFolder} disabled={busy} title="Cambiar carpeta">
              <FolderOpen className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="outline" onClick={reconnect} disabled={busy} className="gap-1.5 shrink-0">
            <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
            Reconectar
          </Button>
        )}
      </div>
    </div>
  );
}
