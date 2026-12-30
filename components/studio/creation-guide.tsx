'use client';

import { useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { useAudioEngineContext } from '@/lib/audio-engine-context';
import { useStudioUserId } from '@/lib/studio-user-context';
import { LOCAL_AUDIO_URL, saveProjectAudio } from '@/lib/local-media-storage';
import { isDefaultProjectTitle, titleFromAudioFilename } from '@/lib/project-title';
import { VideoBackgroundControls } from './properties/video-background-controls';
import { Button } from '@/components/ui/button';
import { FormatSection, StyleSection } from './properties/design-sections';
import { cleanParsedLyrics, parseLrcLyrics, parseTxtLyrics, readLyricsFile } from '@/lib/lyrics-utils';
import { toast } from 'sonner';
import { ReelControls } from './reel-controls';
import { ReelLyricsEditor } from './reel-lyrics-editor';
import { LyricsSyncDialog } from './lyrics/lyrics-sync-dialog';

export function CreationGuide({ guided, onGuidedChange, step, onStepChange: setStep }: { guided: boolean; onGuidedChange: (guided: boolean) => void; step: number; onStepChange: (step: number) => void }) {
  const { currentProject, updateSettings, setExportOpen, setLyrics, setTab, saveVersion } = useStore();
  const audio = useAudioEngineContext();
  const userId = useStudioUserId();
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const audioInput = useRef<HTMLInputElement>(null);
  const lyricsInput = useRef<HTMLInputElement>(null);
  if (!currentProject) return null;
  const settings = currentProject.settings;
  const hasAudio = !!audio.audioBuffer;
  const reel = settings.editingTarget !== 'full' ? settings.reel : undefined;
  const steps = reel ? ['Audio', 'Fragmento', 'Letra', 'Formato', 'Estilo', 'Exportar'] : ['Audio', 'Letra', 'Formato', 'Estilo', 'Exportar'];
  const currentStep = Math.min(step, steps.length - 1);
  const stage = steps[currentStep];
  const lyricCount = settings.lyrics.filter(line => line.text.trim()).length;
  const canSync = lyricCount > 0 && hasAudio && !!audio.audioEl && !audio.mediaBusy && !audio.mediaError;
  const importAudio = async (file?: File) => {
    if (!file || loadingAudio) return;
    setLoadingAudio(true);
    try {
      await saveVersion('Antes de reemplazar el audio');
      await audio.loadFile(file);
      await saveProjectAudio(userId, currentProject.id, file);
      const title = isDefaultProjectTitle(settings.title) ? titleFromAudioFilename(file.name) : undefined;
      updateSettings({ audioName: file.name, audioUrl: LOCAL_AUDIO_URL, ...(title ? { title } : {}) });
      toast.success(`MP3 cargado y guardado en este equipo: ${file.name}`);
    } catch (error) {
      console.error('Failed to load or persist audio:', error);
      toast.error('No se pudo guardar la versión anterior o el nuevo audio. Los ajustes guardados se conservan.');
    } finally {
      setLoadingAudio(false);
    }
  };
  const importLyrics = async (file?: File) => {
    if (!file) return;
    setLoadingLyrics(true);
    try {
      const imported = await readLyricsFile(file);
      const lines = imported.format === 'lrc'
        ? cleanParsedLyrics(parseLrcLyrics(imported.text)).lyrics
        : parseTxtLyrics(imported.text, audio.duration || settings.audioDuration);
      if (!lines.some(line => line.text.trim())) throw new Error('El archivo no contiene líneas de letra utilizables');
      updateSettings({ editingTarget: 'full' });
      setLyrics(lines);
      toast.success('Letra cargada. Puedes continuar o editar su sincronización.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo cargar la letra');
    } finally { setLoadingLyrics(false); }
  };
  return <section aria-label="Creación guiada de vídeo" className="mb-4 space-y-3 rounded-xl border border-primary/25 bg-card p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="studio-display text-base text-primary">{reel ? 'Tu Reel o vídeo corto, paso a paso' : 'Tu vídeo, paso a paso'}</h2>
      <Button size="sm" variant="ghost" onClick={() => onGuidedChange(!guided)}>{guided ? 'Editar manualmente' : 'Abrir guía'}</Button>
    </div>
    {guided && <>
      <nav aria-label="Pasos para crear un vídeo" className="flex flex-wrap gap-1">
        {steps.map((label, index) => <Button key={label} className="flex-1 basis-24" size="sm" variant={currentStep === index ? 'default' : 'outline'} aria-current={currentStep === index ? 'step' : undefined} onClick={() => setStep(index)}>{index + 1}. {label}</Button>)}
      </nav>
      {stage === 'Audio' && <>
        <div className="space-y-2 rounded-xl border border-border bg-background p-3">
          <h3 className="text-sm font-semibold">1. Elige el audio (MP3)</h3>
          <p className="text-sm text-muted-foreground" role="status">{hasAudio ? `Audio listo: ${settings.audioName || 'Canción cargada'}` : 'Empieza cargando la canción que sonará en el vídeo.'}</p>
          <input ref={audioInput} type="file" aria-label="Archivo de audio de la guía" accept=".mp3,audio/*" className="hidden" disabled={loadingAudio} onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void importAudio(file);
          }} />
          <Button variant="outline" disabled={loadingAudio} onClick={() => audioInput.current?.click()}>{loadingAudio ? 'Cargando audio…' : hasAudio ? 'Cambiar MP3' : 'Elegir MP3'}</Button>
        </div>
        <VideoBackgroundControls />
      </>}
      {stage === 'Fragmento' && <ReelControls />}
      {stage === 'Letra' && reel ? <ReelLyricsEditor reel={reel} patch={value => updateSettings({ reel: { ...reel, ...value } })} active={guided && stage === 'Letra'} advanced /> : stage === 'Letra' && <>
        <p className="text-sm">La letra es opcional. Puedes cargar un archivo, escribirla en el editor o continuar sin letra.</p>
        <p className="text-xs text-muted-foreground" role="status">{lyricCount ? `Letra cargada: ${lyricCount} ${lyricCount === 1 ? 'frase' : 'frases'}. Revisa su sincronización antes de exportar.` : 'Todavía no has añadido letra.'}</p>
        <input ref={lyricsInput} type="file" aria-label="Archivo de letra de la guía" className="hidden" accept=".txt,.lrc,.odt,.docx,.rtf,.html,.htm,.md,.markdown,text/plain,application/rtf,application/vnd.oasis.opendocument.text,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void importLyrics(file); }} />
        <div className="flex flex-wrap gap-2">
          {lyricCount > 0 && <Button disabled={!canSync || loadingLyrics} onClick={() => setSyncOpen(true)}>Sincronizar letra con la canción</Button>}
          <Button variant="outline" disabled={loadingLyrics} onClick={() => lyricsInput.current?.click()}>{loadingLyrics ? 'Cargando letra…' : lyricCount ? 'Cambiar archivo de letra' : 'Cargar archivo de letra'}</Button>
          <Button variant="outline" disabled={loadingLyrics} onClick={() => { updateSettings({ editingTarget: 'full' }); setTab('lyrics'); }}>Abrir editor de letra</Button>
        </div>
      </>}
      {stage === 'Formato' && <FormatSection guided={!reel} />}
      {stage === 'Estilo' && <StyleSection />}
      {stage === 'Exportar' && <><p className="text-sm">{reel ? `Reel · ${reel.start.toFixed(1)}–${reel.end.toFixed(1)} s · ${(reel.end - reel.start).toFixed(1)} s · Vertical 9:16` : `Vídeo completo · ${settings.audioDuration.toFixed(1)} s · ${settings.exportConfig.orientation === 'portrait' ? 'Vertical 9:16' : 'Horizontal 16:9'}`}. Revisa la vista previa y confirma los detalles al exportar.</p><Button disabled={!hasAudio} onClick={() => setExportOpen(true)}>{reel ? 'Revisar y exportar Reel' : 'Revisar y exportar vídeo'}</Button>{!hasAudio && <p className="text-xs text-muted-foreground">Carga el audio para exportar.</p>}</>}
      {currentStep < steps.length - 1 && <Button size="sm" disabled={loadingAudio || loadingLyrics || (stage === 'Audio' && !hasAudio) || (stage === 'Fragmento' && reel?.selectionConfirmed === false)} onClick={() => setStep(currentStep + 1)}>{stage === 'Letra' && !reel && !lyricCount ? 'Continuar sin letra' : 'Continuar'}</Button>}
    </>}
    <p className="text-xs text-muted-foreground">Formato: orientación y fotos. Estilo: estilos preparados. Usa las herramientas de arriba para la edición manual.</p>
    {syncOpen && <LyricsSyncDialog open={syncOpen} onOpenChange={setSyncOpen} />}
  </section>;
}
