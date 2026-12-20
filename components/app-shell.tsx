'use client';

import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { parseTxtLyrics } from '@/lib/lyrics-utils';
import { toast } from 'sonner';
import { HomePage, type HomePageProps } from '@/components/home/home-page';
import { StudioLayout } from '@/components/studio/studio-layout';
import { MobileStudioWizard } from '@/components/mobile/mobile-studio-wizard';
import { MobilePreviewLauncher } from '@/components/mobile/mobile-preview-launcher';
import { ExportDialog } from '@/components/studio/export-dialog';
import { SettingsDialog } from '@/components/studio/settings-dialog';
import { isDefaultProjectTitle, PENDING_PROJECT_TITLE_KEY, titleFromAudioFilename } from '@/lib/project-title';

function usePhoneStudio(): boolean | null {
  const [isPhone, setIsPhone] = useState<boolean | null>(null);

  useEffect(() => {
    const pointer = window.matchMedia('(pointer: coarse)');
    const compact = window.matchMedia('(max-width: 1024px)');
    const narrow = window.matchMedia('(max-width: 767px)');
    const update = () => setIsPhone(narrow.matches || (pointer.matches && compact.matches));
    update();
    pointer.addEventListener?.('change', update);
    compact.addEventListener?.('change', update);
    narrow.addEventListener?.('change', update);
    return () => {
      pointer.removeEventListener?.('change', update);
      compact.removeEventListener?.('change', update);
      narrow.removeEventListener?.('change', update);
    };
  }, []);

  return isPhone;
}

export function AppShell(home: HomePageProps) {
  const { currentPage, currentProject, closeProject, createProject, updateSettings } = useStore();
  const isPhone = usePhoneStudio();
  const onHome = currentPage === 'home' || !currentProject;
  const projectId = currentProject?.id;
  const projectTitle = currentProject?.settings.title;
  const audioName = currentProject?.settings.audioName;
  const previousProjectId = useRef<string | null>(null);

  const lyricImports = useRef(new Map<string, 'pending' | 'done' | 'error'>());
  useEffect(() => {
    const sourceOrigin = 'https://son-ceibe-letras.vercel.app';

    async function importSong(event: MessageEvent) {
      const sender = window.opener as Window | null;
      if (!sender || event.source !== sender || event.origin !== sourceOrigin) return;
      const data = event.data;
      if (data?.type !== 'sonceibe:import-txt' ||
          typeof data.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(data.id) ||
          typeof data.title !== 'string' || data.title.length > 160 ||
          typeof data.lyrics !== 'string' || data.lyrics.length > 200000) return;

      function reply(result: 'done' | 'error') {
        sender?.postMessage({ type: 'sonceibe:import-txt:' + result, id: data.id }, sourceOrigin);
      }

      const previous = lyricImports.current.get(data.id);
      if (previous) {
        if (previous !== 'pending') reply(previous);
        return;
      }
      lyricImports.current.set(data.id, 'pending');
      let result: 'done' | 'error' = 'error';
      try {
        const lines = parseTxtLyrics(data.lyrics, 0);
        if (!lines.some(line => line.text.trim())) throw new Error('La letra está vacía.');
        if (await createProject(data.title.trim() || undefined, lines)) {
          result = 'done';
          toast.success('Letra cargada. Ya puedes añadir el MP3.');
        }
      } catch {
        toast.error('No se pudo importar la letra desde Pensando en Galego.');
      }
      lyricImports.current.set(data.id, result);
      reply(result);
    }

    window.addEventListener('message', importSong);
    return () => window.removeEventListener('message', importSong);
  }, [createProject]);

  useEffect(() => {
    if (projectId && previousProjectId.current !== projectId) {
      window.history.pushState(
        { ...window.history.state, sonCeibeView: 'project', projectId },
        '',
        window.location.href
      );
    }
    previousProjectId.current = projectId ?? null;
  }, [projectId]);

  useEffect(() => {
    const handleBack = () => {
      if (!currentProject) return;
      if (isPhone) {
        window.history.pushState({ ...window.history.state, sonCeibeView: 'project', projectId: currentProject.id }, '', window.location.href);
        const overlay = new Event('sonceibe:mobile-back-overlay', { cancelable: true });
        window.dispatchEvent(overlay);
        if (!overlay.defaultPrevented) window.dispatchEvent(new Event('sonceibe:mobile-project-back'));
      } else closeProject();
    };
    window.addEventListener('popstate', handleBack);
    return () => window.removeEventListener('popstate', handleBack);
  }, [currentProject, closeProject, isPhone]);

  useEffect(() => {
    if (!projectId || projectTitle === undefined) return;

    const pendingTitle = sessionStorage.getItem(PENDING_PROJECT_TITLE_KEY)?.trim();
    if (pendingTitle) {
      sessionStorage.removeItem(PENDING_PROJECT_TITLE_KEY);
      if (projectTitle !== pendingTitle) updateSettings({ title: pendingTitle });
      return;
    }

    if (audioName && isDefaultProjectTitle(projectTitle)) {
      const derived = titleFromAudioFilename(audioName);
      if (derived) updateSettings({ title: derived });
    }
  }, [projectId, audioName, projectTitle, updateSettings]);

  return (
    <div className="h-screen w-screen flex flex-col bg-background text-foreground">
      {onHome ? (
        <HomePage {...home} />
      ) : isPhone === null ? (
        <div className="h-full w-full bg-background" />
      ) : isPhone ? (
        <>
          <MobileStudioWizard />
          <MobilePreviewLauncher />
        </>
      ) : (
        <StudioLayout />
      )}
      {currentProject && (
        <>
          <ExportDialog />
          <SettingsDialog />
        </>
      )}
    </div>
  );
}
