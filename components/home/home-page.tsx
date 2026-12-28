'use client';

import { useStudioUserId } from '@/lib/studio-user-context';
import { prepareWorkspacePickerDirectory } from '@/lib/local-workspace';
import { openProjectFilePicker } from '@/lib/project/open-project-file';
import { AccountMenu } from '@/components/account-menu';
import { studioPath, SONCEIBE_HOME } from '@/lib/studio-paths';
import { parseLrcLyrics, parseTxtLyrics } from '@/lib/lyrics-utils';

import { ArrowRight, Download, ExternalLink, Plus, MoreVertical, Trash2, HardDrive, FolderOpen, Copy, Monitor, Film, RefreshCw } from 'lucide-react';
import Image from 'next/image';
import { SONCEIBE_LOGO_DATA_URL } from '@/lib/sonceibe-logo-data';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { readPortableProjectFile } from '@/lib/project/download-current-project';
import { toast } from 'sonner';
import { MAX_RECENT_PROJECTS, hasExternalCopy } from '@/lib/recent-projects';
import { DeviceProjectLibrary, type DeviceProject } from './device-project-library';
import { ProjectCard, projectCardDetails, projectGrid } from './project-card';
import { VideoLibrary } from './video-library';

const PENDING_LYRICS_KEY = 'sonceibe-pending-lyrics-v1';

export interface HomePageProps {
  projectTab: string;
  setProjectTab: (tab: string) => void;
  selectedProjects: DeviceProject[];
  setSelectedProjects: React.Dispatch<React.SetStateAction<DeviceProject[]>>;
  selectedVideoFolder: File[] | null;
  setSelectedVideoFolder: (files: File[] | null) => void;
}

export function HomePage({ projectTab, setProjectTab, selectedProjects, setSelectedProjects, selectedVideoFolder, setSelectedVideoFolder }: HomePageProps) {
  const userId = useStudioUserId();
  const [pickerReady, setPickerReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void prepareWorkspacePickerDirectory(userId).catch(() => {}).finally(() => { if (!cancelled) setPickerReady(true); });
    return () => { cancelled = true; };
  }, [userId]);
  const { projects, openProject, createProject, deleteProject, duplicateProject, importProject, saveProjectFile, externalCopies, trimRecentProjects } = useStore();
  const [retryLyrics, setRetryLyrics] = useState(false);
  const lyricsOpening = useRef(false);
  const lyricsChecked = useRef(false);
  const openPreparedLyrics = useCallback(async () => {
    if (lyricsOpening.current) return;
    lyricsOpening.current = true;
    let canRetry = false;
    try {
      const raw = sessionStorage.getItem(PENDING_LYRICS_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data?.title !== 'string' || data.title.length > 160 || typeof data?.text !== 'string'
        || data.text.length > 200000 || (data.format !== 'txt' && data.format !== 'lrc')) {
        sessionStorage.removeItem(PENDING_LYRICS_KEY);
        toast.error('No se pudo leer la letra preparada.');
        return;
      }
      if (data.account && data.account !== userId) {
        toast.error('Abre Studio con la cuenta desde la que preparaste la letra.');
        return;
      }
      const lyrics = data.format === 'lrc' ? parseLrcLyrics(data.text) : parseTxtLyrics(data.text, 0);
      if (!lyrics.some(line => line.text.trim())) {
        sessionStorage.removeItem(PENDING_LYRICS_KEY);
        toast.error('Añade versos antes de abrir la letra en Studio.');
        return;
      }
      canRetry = true;
      if (!await createProject(data.title || undefined, lyrics)) {
        setRetryLyrics(true);
        return;
      }
      sessionStorage.removeItem(PENDING_LYRICS_KEY);
      toast.success('Letra cargada. Ya puedes añadir el MP3.');
    } catch {
      setRetryLyrics(canRetry);
      toast.error('No se pudo abrir la letra en Studio.');
    } finally { lyricsOpening.current = false; }
  }, [createProject, userId]);

  useEffect(() => {
    if (lyricsChecked.current || new URLSearchParams(location.search).get('desde') !== 'letra') return;
    lyricsChecked.current = true;
    void openPreparedLyrics();
  }, [openPreparedLyrics]);

  const [createOpen, setCreateOpen] = useState(false);
  const [projectTitle, setProjectTitle] = useState('');
  const [duplicating, setDuplicating] = useState(false);
  const duplicateBusy = useRef(false);
  const handleDuplicate = async (id: string) => {
    if (duplicateBusy.current) return;
    duplicateBusy.current = true; setDuplicating(true);
    try { if (await duplicateProject(id)) toast.success('Proyecto duplicado con sus archivos y ajustes'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'No se pudo duplicar el proyecto'); }
    finally { duplicateBusy.current = false; setDuplicating(false); }
  };
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const handleCreateProject = () => {
    setProjectTitle('');
    setCreateOpen(true);
  };

  const confirmCreateProject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = projectTitle.trim();
    setCreateOpen(false);
    try { await createProject(title); }
    catch { toast.error('No se pudo crear el proyecto. Los proyectos anteriores se conservan.'); }
  };

  const handleProjectImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    await importFile(file);
  };

  const importFile = async (file: File) => {
    try {
      const imported = await readPortableProjectFile(file);
      if (await importProject(imported.project, imported.audioFile)) toast.success('Proyecto abierto desde el archivo .scs');
    } catch (error) {
      console.error('Project import failed:', error);
      toast.error(error instanceof Error ? error.message : 'No se pudo importar el proyecto');
    }
  };

  const openFromDevice = () => {
    const selection = openProjectFilePicker(userId);
    if (!selection) { importInputRef.current?.click(); return; }
    void selection.then(file => { if (file) return importFile(file); }).catch(error => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      importInputRef.current?.click();
    });
  };

  return (
    <div className="h-full overflow-y-auto scrollbar-thin bg-background">
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo proyecto</DialogTitle>
            <DialogDescription>Puedes dejar el título en blanco: al cargar el audio se usará el nombre del archivo.</DialogDescription>
          </DialogHeader>
          <form onSubmit={confirmCreateProject} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="new-project-title" className="text-sm font-medium">Título de la canción (opcional)</label>
              <Input id="new-project-title" value={projectTitle} onChange={event => setProjectTitle(event.target.value)} placeholder="Nombre de tu canción" autoFocus />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
              <Button type="submit">Crear proyecto</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <header className="border-b border-border bg-card/30">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <Image src={SONCEIBE_LOGO_DATA_URL} alt="Son Ceibe" width={44} height={44} unoptimized className="rounded-lg object-contain" />
            <div><h1 className="text-xl font-bold tracking-tight sm:text-2xl">SonCeibe Studio</h1><p className="text-xs text-muted-foreground">Tu espacio para crear vídeos musicales</p></div>
          </div>
          <nav aria-label="Enlaces de Studio" className="flex flex-wrap items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="sm" className="gap-2" onClick={() => {
              if (!navigator.onLine) { toast.info('Conéctate a internet para actualizar Studio.'); return; }
              window.location.reload();
            }}><RefreshCw className="h-4 w-4" />Actualizar Studio</Button>
            <Button variant="outline" size="sm" className="gap-2" asChild><a href={studioPath('/download/windows')}><Download className="h-4 w-4" />Windows</a></Button>
            <Button variant="ghost" size="sm" className="gap-2" asChild><a href={SONCEIBE_HOME}><ExternalLink className="h-4 w-4" />SonCeibe.es</a></Button>
            <AccountMenu />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-9 px-4 py-7 sm:px-8 sm:py-10">
        <section aria-labelledby="home-intro" className="relative grid gap-5 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_13rem] lg:items-center lg:gap-8">
          <div className="min-w-0">
            <h2 id="home-intro" className="text-2xl font-semibold tracking-tight sm:text-3xl">De tu canción al vídeo final</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              Empieza con una canción, tus fotos o un vídeo del móvil. Añade y sincroniza letras, ajusta el encuadre y mezcla el sonido. Exporta el vídeo completo o un Reel en MP4, en vertical u horizontal.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {retryLyrics && <Button size="lg" variant="outline" onClick={() => void openPreparedLyrics()}>Reintentar abrir la letra</Button>}
              <Button size="lg" onClick={handleCreateProject} className="gap-2"><Plus className="h-5 w-5" />Nuevo Proyecto</Button>
              <Button size="lg" variant="outline" className="gap-2" disabled={!pickerReady} onClick={openFromDevice}><FolderOpen className="h-5 w-5" />Abrir proyecto .scs</Button>
              <input ref={importInputRef} type="file" aria-label="Archivo de proyecto .scs" accept=".scs,application/json" className="hidden" onChange={handleProjectImport} />
            </div>
          </div>
          <Button
            asChild
            variant="outline"
            className="h-auto min-h-[4rem] w-full gap-3 rounded-xl border-2 border-[#b87a4b] bg-gradient-to-br from-[#112d48] to-[#201c27] px-4 py-2.5 text-base font-semibold text-[#ffe2be] hover:border-[#edb77b] hover:from-[#193e5d] hover:to-[#292130] hover:text-[#fff2de] focus-visible:ring-[#edb77b] sm:w-fit lg:min-h-[9.5rem] lg:w-full lg:flex-col lg:gap-2 lg:py-4 lg:text-lg"
          >
            <a href={studioPath('/crear-letras.html')} onClick={() => {
              try { sessionStorage.setItem('sonceibe-lyrics-account', userId); } catch { /* Saving to a file is still available. */ }
            }}>
              <Image src={SONCEIBE_LOGO_DATA_URL} alt="" width={64} height={64} unoptimized className="h-10 w-10 shrink-0 object-contain lg:h-16 lg:w-16" />
              <span className="inline-flex items-center gap-2">Crear letras <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
            </a>
          </Button>
        </section>
        <section>
          <div className="flex items-start justify-between gap-3 mb-5">
            <h2 className="text-xl font-semibold">Tus proyectos</h2>
            <Button variant="ghost" size="sm" onClick={handleCreateProject} className="gap-1">
              <Plus className="h-4 w-4" />
              Nuevo
            </Button>
          </div>

          <Tabs value={projectTab} onValueChange={setProjectTab}>
            <TabsList aria-label="Biblioteca de Studio" className="grid h-auto w-full max-w-xl grid-cols-3">
              <TabsTrigger value="studio" className="gap-1.5 py-2"><Monitor className="h-4 w-4" />En Studio</TabsTrigger>
              <TabsTrigger value="device" className="min-w-0 gap-1.5 whitespace-normal px-2 py-2"><HardDrive className="h-4 w-4 shrink-0" />En este dispositivo</TabsTrigger>
              <TabsTrigger value="videos" className="min-w-0 gap-1.5 whitespace-normal px-2 py-2"><Film className="h-4 w-4 shrink-0" />Vídeos guardados</TabsTrigger>
            </TabsList>
            <TabsContent value="studio" className="mt-4 space-y-4">
              <p className="text-sm text-muted-foreground">{projects.length} {projects.length === 1 ? 'proyecto reciente' : 'proyectos recientes'} en este navegador</p>
              {projects.length > MAX_RECENT_PROJECTS && <div role="status" className="space-y-2 rounded-lg border p-3 text-sm"><p>Se han recuperado {projects.length} proyectos. Guarda o descarta los más antiguos para conservar {MAX_RECENT_PROJECTS} recientes.</p><Button variant="outline" onClick={() => void trimRecentProjects()}>Revisar proyectos antiguos</Button></div>}
              <div className={projectGrid}>
                {projects.length === 0 && <div className="col-span-full rounded-xl border border-dashed border-border bg-card/30 px-5 py-10 text-center"><FolderOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><h3 className="font-medium">Tu próximo vídeo empieza aquí</h3><p className="mt-2 text-sm text-muted-foreground">Crea un proyecto nuevo o abre un archivo .scs para continuar trabajando.</p></div>}
                {projects.map(project => (
                  <ProjectCard
                    key={project.id}
                    details={projectCardDetails(project)}
                    onOpen={() => openProject(project.id)}
                    source={hasExternalCopy(project, externalCopies) ? 'Copia guardada en tu equipo' : 'Sólo en este navegador · guarda una copia .scs'}
                  >
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="secondary"
                          size="icon"
                          className="h-8 w-8 bg-black/50 border-0 hover:bg-black/70"
                          aria-label={`Opciones de ${project.settings.title}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuItem className="gap-2" onSelect={() => void saveProjectFile(project.id)}><FolderOpen className="h-4 w-4" />Guardar proyecto .scs</DropdownMenuItem>
                        <DropdownMenuItem className="gap-2" disabled={duplicating} onSelect={() => void handleDuplicate(project.id)}>
                          <Copy className="h-4 w-4" />Duplicar proyecto
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive gap-2"
                          onClick={() => setConfirmId(project.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </ProjectCard>
                ))}
                {projects.length === MAX_RECENT_PROJECTS - 1 && (
                  <button type="button" onClick={handleCreateProject} className="hidden min-h-44 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/30 p-5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:flex">
                    <Plus className="h-6 w-6" aria-hidden="true" />
                    Crear otro proyecto
                  </button>
                )}
              </div>
            </TabsContent>
            <TabsContent value="device" className="mt-4">
              <DeviceProjectLibrary selectedProjects={selectedProjects} setSelectedProjects={setSelectedProjects} />
            </TabsContent>
            <TabsContent value="videos" className="mt-4"><VideoLibrary selectedFolder={selectedVideoFolder} setSelectedFolder={setSelectedVideoFolder} /></TabsContent>
          </Tabs>

          {confirmId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
              <Card className="p-6 max-w-sm mx-4">
                <h3 className="font-semibold mb-2">¿Eliminar proyecto?</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Esta acción no se puede deshacer.
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setConfirmId(null)}>
                    Cancelar
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={async () => {
                      try { await deleteProject(confirmId); setConfirmId(null); }
                      catch { toast.error('No se pudo actualizar el almacenamiento. El proyecto se conserva.'); }
                    }}
                  >
                    Eliminar
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </section>

        <footer className="space-y-4 border-t border-border pt-5">
          <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><HardDrive className="mt-0.5 h-4 w-4 shrink-0" /><span>Guarda una copia .scs para llevar el proyecto completo a otro ordenador, un móvil o una unidad externa.</span></p>
        </footer>
      </main>
    </div>
  );
}
