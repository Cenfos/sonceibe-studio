import { useEffect, useRef, useState } from 'react';
import { FilePlus2, FolderOpen } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { listWorkspaceProjects } from '@/lib/local-workspace';
import { getDeletedProjectIds } from '@/lib/project-deletion';
import { readPortableProjectFile, readPortableProjectMetadata } from '@/lib/project/download-current-project';
import { useStore } from '@/lib/store';
import { useStudioUserId } from '@/lib/studio-user-context';
import { ProjectCard, projectCardDetails, projectGrid, type ProjectCardDetails } from './project-card';
import { WorkspaceControl } from './workspace-control';

export interface DeviceProject {
  key: string;
  details: ProjectCardDetails;
  source: string;
  open: () => ReturnType<typeof readPortableProjectFile>;
  workspace?: boolean;
}

export function DeviceProjectLibrary({ selectedProjects, setSelectedProjects }: {
  selectedProjects: DeviceProject[];
  setSelectedProjects: React.Dispatch<React.SetStateAction<DeviceProject[]>>;
}) {
  const { importProject } = useStore();
  const userId = useStudioUserId();
  const [refresh, setRefresh] = useState(0);
  const [workspaceResult, setWorkspaceResult] = useState<{ revision: number; cards: DeviceProject[]; error: boolean }>();
  const [readingFiles, setReadingFiles] = useState(false);
  const [opening, setOpening] = useState(false);
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    const scan = async () => {
      const deleted = getDeletedProjectIds(userId);
      const cards: DeviceProject[] = [];
      for await (const entry of listWorkspaceProjects(userId)) {
        if (cancelled) return;
        if (deleted.has(entry.project.id)) continue;
        cards.push({
          key: `workspace:${entry.project.id}`,
          details: projectCardDetails(entry.project),
          source: 'Copia de la carpeta de trabajo',
          workspace: true,
          open: async () => {
            const project = await entry.open();
            const audioFile = await entry.readAudio(project.settings.audioName);
            return { project, audioFile };
          },
        });
      }
      if (!cancelled) setWorkspaceResult({ revision: refresh, cards, error: false });
    };
    void scan().catch(() => {
      if (!cancelled) setWorkspaceResult({ revision: refresh, cards: [], error: true });
    });
    return () => { cancelled = true; };
  }, [userId, refresh]);

  const readFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).filter(file => /\.scs$/i.test(file.name));
    event.target.value = '';
    setReadingFiles(true);
    const cards: DeviceProject[] = [];
    for (const file of files) {
      try {
        const project = await readPortableProjectMetadata(file);
        const source = file.webkitRelativePath || file.name;
        cards.push({ key: `file:${project.id}:${source}`, details: projectCardDetails(project), source, open: () => readPortableProjectFile(file) });
      } catch { /* A damaged file should not hide the rest of the selection. */ }
    }
    setSelectedProjects(previous => Array.from(new Map([...previous, ...cards].map(card => [card.key, card])).values()));
    setReadingFiles(false);
    if (files.length === 0) toast.info('No se encontraron archivos .scs en la selección');
    else if (cards.length < files.length) toast.error(`No se pudieron leer ${files.length - cards.length} archivos .scs`);
  };

  const open = async (entry: DeviceProject) => {
    setOpening(true);
    try {
      const { project, audioFile } = await entry.open();
      await importProject(project, audioFile, true, entry.workspace ? 'workspace' : 'file');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo abrir el proyecto del dispositivo');
    } finally { setOpening(false); }
  };

  const loadingWorkspace = workspaceResult?.revision !== refresh;
  const cards = [...(loadingWorkspace ? [] : workspaceResult.cards), ...selectedProjects].sort((a, b) => b.details.updatedAt - a.details.updatedAt);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Explora los archivos .scs de una carpeta o selecciona varios archivos de este dispositivo.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" className="gap-2" onClick={() => folderInput.current?.click()} disabled={readingFiles}>
          <FolderOpen className="h-4 w-4" />Explorar carpeta
        </Button>
        <Button size="sm" variant="outline" className="gap-2" onClick={() => filesInput.current?.click()} disabled={readingFiles}>
          <FilePlus2 className="h-4 w-4" />Elegir archivos .scs
        </Button>
        <input ref={folderInput} type="file" aria-label="Carpeta con proyectos .scs" {...{ webkitdirectory: '' }} className="hidden" onChange={event => void readFiles(event)} />
        <input ref={filesInput} type="file" aria-label="Archivos de proyectos del dispositivo" accept=".scs" multiple className="hidden" onChange={event => void readFiles(event)} />
      </div>
      <WorkspaceControl onChange={() => setRefresh(value => value + 1)} />
      <p role="status" className="text-sm text-muted-foreground">
        {readingFiles || loadingWorkspace ? 'Buscando proyectos…' : `${cards.length} ${cards.length === 1 ? 'proyecto disponible' : 'proyectos disponibles'}`}
      </p>
      {!loadingWorkspace && workspaceResult.error && <p role="alert" className="text-sm text-destructive">No se pudo leer la carpeta de trabajo. Comprueba el acceso y vuelve a actualizar.</p>}
      {!cards.length && !readingFiles && !loadingWorkspace && <p className="rounded-xl border border-dashed border-border bg-card/30 px-5 py-8 text-center text-sm text-muted-foreground">Elige una carpeta o archivos .scs para ver tus proyectos aquí.</p>}
      <div className={projectGrid}>
        {cards.map(entry => <ProjectCard key={entry.key} details={entry.details} source={entry.source} onOpen={() => void open(entry)} disabled={opening} />)}
      </div>
    </div>
  );
}
