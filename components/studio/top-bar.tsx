'use client';

import { AccountMenu } from '@/components/account-menu';
import { SONCEIBE_HOME } from '@/lib/studio-paths';

import {
  Settings,
  Download,
  Undo2,
  Redo2,
  Hand,
  HardDrive,
  MoreVertical,
  Save,
  ExternalLink,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import { SONCEIBE_LOGO_DATA_URL } from '@/lib/sonceibe-logo-data';
import { useAudioEngineContext } from '@/lib/audio-engine-context';
import { hasExternalCopy } from '@/lib/recent-projects';
import { PENDING_PROJECT_TITLE_KEY } from '@/lib/project-title';
import { LyricsSyncDialog } from './lyrics/lyrics-sync-dialog';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCallback, useEffect, useState } from 'react';
import { ProjectVersions } from './project-versions';

export function TopBar() {
  const {
    currentProject,
    closeProject,
    setExportOpen,
    setSettingsOpen,
    updateSettings,
    undo,
    redo,
    undoStack,
    redoStack,
    autoSaveStatus,
    lastAutoSavedAt,
    saveProjectFile,
    externalCopies,
  } = useStore();
  const audio = useAudioEngineContext();
  const [lyricsSyncOpen, setLyricsSyncOpen] = useState(false);

  useEffect(() => {
    if (!currentProject) return;
    const pendingTitle = sessionStorage.getItem(PENDING_PROJECT_TITLE_KEY)?.trim();
    if (!pendingTitle) return;
    sessionStorage.removeItem(PENDING_PROJECT_TITLE_KEY);
    updateSettings({ title: pendingTitle });
  }, [currentProject?.id, updateSettings]);

  const handleExport = () => {
    setExportOpen(true);
  };

  const handleGoHome = () => {
    if (window.history.state?.sonCeibeView === 'project') {
      window.history.back();
      return;
    }
    closeProject();
  };

  const handleSaveProject = useCallback(async () => {
    if (!currentProject) return;
    await saveProjectFile(currentProject.id);
  }, [currentProject?.id, saveProjectFile]);

  useEffect(() => {
    const save = () => void handleSaveProject();
    window.addEventListener('sonceibe:save-project', save);
    return () => window.removeEventListener('sonceibe:save-project', save);
  }, [handleSaveProject]);


  const hasLyrics = (currentProject?.settings.lyrics.length ?? 0) > 0;
  const hasAudio = (audio.duration || currentProject?.settings.audioDuration || 0) > 0;

  return (
    <>
      <header className="studio-topbar h-14 shrink-0 flex items-center justify-between px-4 border-b border-border bg-card">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            className="h-9 gap-2 px-2 shrink-0"
            onClick={handleGoHome}
            aria-label="Volver al inicio de SonCeibe Studio"
            title="Inicio de SonCeibe Studio"
          >
            <span className="flex h-7 w-7 items-center justify-center">
              <img
                src={SONCEIBE_LOGO_DATA_URL}
                alt=""
                className="h-full w-full object-contain"
              />
            </span>
            <span className="studio-display hidden text-[var(--studio-copper)] 2xl:inline">Son Ceibe</span>
          </Button>

          <Button variant="ghost" size="sm" className="h-9 gap-1.5 px-2 shrink-0" asChild>
            <a href={SONCEIBE_HOME} aria-label="Volver a la web Son Ceibe">
              <ExternalLink className="h-4 w-4" />
              <span className="hidden xl:inline">SonCeibe.es</span>
            </a>
          </Button>

          <Separator orientation="vertical" className="studio-mobile-hide h-6" />

          <div className="flex items-center gap-2 min-w-0">
            <span className="studio-project-title max-w-[160px] text-sm font-medium truncate 2xl:max-w-[260px]">
              {currentProject?.settings.title || 'Sin título'}
            </span>
            {currentProject?.settings.artist && (
              <>
                <span className="studio-mobile-hide text-muted-foreground">·</span>
                <span className="studio-mobile-hide text-sm text-muted-foreground">
                  {currentProject.settings.artist}
                </span>
              </>
            )}
            <span
              className="hidden 2xl:flex items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground ml-1"
              title="El autoguardado del navegador es independiente del archivo .scs de tu equipo"
            >
              <HardDrive className="h-3 w-3" />
              {currentProject && hasExternalCopy(currentProject, externalCopies) ? 'Copia guardada en tu equipo' : 'Sólo en este navegador'}
            </span>
            <span
              className="hidden 2xl:flex items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground ml-1"
              title="El proyecto se guarda automáticamente en este navegador"
            >
              {autoSaveStatus === 'saving' ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Guardando…
                </>
              ) : autoSaveStatus === 'error' ? (
                <>
                  <AlertCircle className="h-3 w-3 text-destructive" />
                  Error al guardar
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  Guardado en este navegador
                  {lastAutoSavedAt ? ` · ${new Date(lastAutoSavedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : ''}
                </>
              )}
            </span>
          </div>
        </div>

        <div className="studio-mobile-hide flex items-center gap-1">
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={undo} disabled={undoStack.length === 0}>
                  <Undo2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Deshacer (Ctrl+Z)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={redo} disabled={redoStack.length === 0}>
                  <Redo2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Rehacer (Ctrl+Y)</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => void handleSaveProject()} aria-label="Guardar proyecto .scs" className="gap-1.5"><Save className="h-4 w-4" /><span className="studio-action-label hidden xl:inline">Guardar proyecto</span></Button>
          <ProjectVersions />
          <AccountMenu compact />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLyricsSyncOpen(true)}
            className="studio-mobile-icon-only gap-1.5"
            disabled={!hasLyrics || !hasAudio}
            title={!hasLyrics ? 'Primero carga una letra' : !hasAudio ? 'Primero carga un MP3' : 'Sincronizar letra con el MP3'}
            aria-label="Sincronizar letra"
          >
            <Hand className="h-4 w-4" />
            <span className="studio-action-label hidden xl:inline">Sincronizar</span>
          </Button>

          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="default"
                  size="sm"
                  className="studio-mobile-icon-only gap-1.5 bg-[var(--studio-gold)] text-[#201610] hover:bg-[#ffce96]"
                  onClick={handleExport}
                  disabled={!currentProject}
                  aria-label="Exportar"
                >
                  <Download className="h-4 w-4" />
                  <span className="studio-action-label hidden xl:inline">Exportar</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Exportar MP4, TXT o LRC (Ctrl+E)</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Más opciones">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onSelect={() => void handleSaveProject()} className="gap-2">
                <Save className="h-4 w-4" />
                Guardar proyecto .scs
                <DropdownMenuShortcut>Ctrl+S</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSettingsOpen(true)} className="gap-2">
                <Settings className="h-4 w-4" />
                Ajustes
              </DropdownMenuItem>

            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <LyricsSyncDialog open={lyricsSyncOpen} onOpenChange={setLyricsSyncOpen} />
    </>
  );
}
