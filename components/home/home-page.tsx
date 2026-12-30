'use client';

import { useStudioUserId } from '@/lib/studio-user-context';
import { prepareWorkspacePickerDirectory } from '@/lib/local-workspace';
import { openProjectFilePicker } from '@/lib/project/open-project-file';
import { AccountMenu } from '@/components/account-menu';
import { studioPath, SONCEIBE_HOME } from '@/lib/studio-paths';
import { parseLrcLyrics, parseTxtLyrics } from '@/lib/lyrics-utils';

import { ArrowRight, Download, ExternalLink, Plus, MoreVertical, Trash2, HardDrive, FolderOpen, Copy, Monitor, Film } from 'lucide-react';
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

const libraryTabClass = 'min-h-11 min-w-0 gap-1.5 whitespace-normal rounded-lg px-2 py-2 text-xs leading-tight hover:text-foreground data-[state=active]:bg-accent data-[state=active]:text-primary sm:px-3 sm:text-sm';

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
    <div className="studio-home h-full overflow-y-auto scrollbar-thin bg-background text-foreground">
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
      <header className="border-b border-border bg-background/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Image src={SONCEIBE_LOGO_DATA_URL} alt="" width={42} height={42} unoptimized className="h-9 w-9 shrink-0 object-contain sm:h-[42px] sm:w-[42px]" />
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="studio-home-display text-xl text-[var(--studio-copper)] sm:text-2xl">Son Ceibe</span>
              <span className="text-sm font-semibold text-foreground">Studio</span>
            </p>
          </div>
          <nav aria-label="Enlaces de Studio" className="flex flex-wrap items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="sm" className="gap-1.5 px-2.5 text-muted-foreground" asChild>
              <a href={studioPath('/download/windows')}><Download className="h-4 w-4" />Windows</a>
            </Button>
            <Button variant="ghost" size="sm" className="gap-1.5 px-2.5 text-muted-foreground" asChild>
              <a href={SONCEIBE_HOME}><ExternalLink className="h-4 w-4" />SonCeibe.es</a>
            </Button>
            <AccountMenu compact />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl space-y-8 px-4 pb-8 pt-5 sm:space-y-10 sm:px-8 sm:pt-8">
        <section aria-labelledby="home-intro" className="relative isolate grid gap-5 overflow-hidden rounded-[1.25rem] border border-border bg-[#0d1722] p-5 shadow-[0_20px_60px_#03090f66] sm:p-8 md:grid-cols-[minmax(0,1fr)_15rem] md:items-end lg:gap-12 lg:px-11 lg:py-10">
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-full md:w-[75%]">
            <Image src={studioPath('/studio-costa.webp')} alt="" fill unoptimized loading="eager" fetchPriority="high" className="object-cover object-right" />
          </div>
          <div aria-hidden="true" className="studio-home-hero-shade pointer-events-none absolute inset-0 -z-10" />
          <div className="min-w-0">
            <h1 id="home-intro" className="studio-home-display text-[clamp(2rem,4.6vw,4rem)] leading-[1.07] tracking-[-0.035em]">
              De tu canción <span className="block text-primary">al vídeo final</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-foreground/90 sm:text-base">
              Monta tus fotos o vídeos al ritmo de una canción, sincroniza la letra y exporta el vídeo completo o un Reel en MP4.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5 sm:mt-7">
              {retryLyrics && <Button size="lg" variant="outline" onClick={() => void openPreparedLyrics()}>Reintentar abrir la letra</Button>}
              <Button size="lg" onClick={handleCreateProject} className="h-11 flex-1 gap-2 rounded-lg bg-[var(--studio-gold)] px-4 font-semibold text-[#201610] hover:bg-[#ffce96] sm:flex-none">
                <Plus className="h-5 w-5" />Nuevo Proyecto
              </Button>
              <Button size="lg" variant="outline" className="h-11 flex-1 gap-2 rounded-lg border-[#556779] bg-[#0d1926] px-4 sm:flex-none" disabled={!pickerReady} onClick={openFromDevice}>
                <FolderOpen className="h-5 w-5 text-primary" />Abrir proyecto .scs
              </Button>
              <input ref={importInputRef} type="file" aria-label="Archivo de proyecto .scs" accept=".scs,application/json" className="hidden" onChange={handleProjectImport} />
            </div>
          </div>
          <Button
            asChild
            variant="outline"
            className="group h-auto min-h-[4.25rem] w-full justify-start gap-3 rounded-xl border-2 border-[#b87a4b] bg-gradient-to-br from-[#112d48] to-[#201c27] px-3 py-2.5 text-[#ffe2be] shadow-lg hover:border-[#edb77b] hover:from-[#193e5d] hover:to-[#292130] hover:text-[#fff2de] focus-visible:ring-[#edb77b] md:min-h-[5.25rem] md:px-4"
          >
            <a href={studioPath('/crear-letras.html')} aria-labelledby="create-lyrics-label" aria-describedby="create-lyrics-description" onClick={() => {
              try { sessionStorage.setItem('sonceibe-lyrics-account', userId); } catch { /* Saving to a file is still available. */ }
            }}>
              <Image src={SONCEIBE_LOGO_DATA_URL} alt="" width={48} height={48} unoptimized className="h-9 w-9 shrink-0 object-contain md:h-11 md:w-11" />
              <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                <span id="create-lyrics-label" className="text-base font-semibold md:text-lg">Crear letras</span>
                <span id="create-lyrics-description" className="whitespace-normal text-xs font-normal text-[#e3c9b0]">Editor TXT y LRC</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
          </Button>
        </section>
        <section aria-labelledby="home-projects">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="home-projects" className="studio-home-display text-2xl text-primary sm:text-3xl">Tus proyectos</h2>
            <Button variant="ghost" size="sm" onClick={handleCreateProject} className="gap-1.5 text-primary">
              <Plus className="h-4 w-4" />
              Nuevo
            </Button>
          </div>

          <Tabs value={projectTab} onValueChange={setProjectTab}>
            <TabsList aria-label="Biblioteca de Studio" className="grid h-auto w-full max-w-xl grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1">
              <TabsTrigger value="studio" className={libraryTabClass}><Monitor className="h-4 w-4 shrink-0" />En Studio</TabsTrigger>
              <TabsTrigger value="device" className={libraryTabClass}><HardDrive className="h-4 w-4 shrink-0" />En este dispositivo</TabsTrigger>
              <TabsTrigger value="videos" className={libraryTabClass}><Film className="h-4 w-4 shrink-0" />Vídeos guardados</TabsTrigger>
            </TabsList>
            <TabsContent value="studio" className="mt-4 space-y-4">
              {projects.length > 0 && <p className="text-sm text-muted-foreground">{projects.length} {projects.length === 1 ? 'proyecto reciente' : 'proyectos recientes'} en este navegador</p>}
              {projects.length > MAX_RECENT_PROJECTS && <div role="status" className="space-y-2 rounded-lg border p-3 text-sm"><p>Se han recuperado {projects.length} proyectos. Guarda o descarta los más antiguos para conservar {MAX_RECENT_PROJECTS} recientes.</p><Button variant="outline" onClick={() => void trimRecentProjects()}>Revisar proyectos antiguos</Button></div>}
              <div className={projectGrid}>
                {projects.length === 0 && (
                  <div className="col-span-full flex items-start gap-4 rounded-xl border border-dashed border-input bg-card/60 px-4 py-6 sm:items-center sm:px-6">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border bg-muted text-primary"><FolderOpen className="h-5 w-5" aria-hidden="true" /></span>
                    <div>
                      <h3 className="font-semibold">Tu próximo vídeo empieza aquí</h3>
                      <p className="mt-1 text-sm text-muted-foreground">Los proyectos recientes que crees o abras aparecerán aquí.</p>
                    </div>
                  </div>
                )}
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
