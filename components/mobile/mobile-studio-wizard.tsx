'use client';

import { studioFontFamily } from '@/lib/studio-fonts';

import { MobileTextControls } from './mobile-text-controls';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { MobileLyricsEditor } from './mobile-lyrics-editor';
import { LyricImageGuide } from '@/components/studio/lyrics/lyric-image-guide';
import { PhotoInserts } from '@/components/studio/properties/photo-inserts';
import { MobilePhotoEditor } from './mobile-photo-editor';
import { MobileStudioMenu } from './mobile-studio-menu';
import { VideoBackgroundControls } from '@/components/studio/properties/video-background-controls';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  Film,
  Home,
  Images,
  Music,
  Palette,
  Upload,
  Eye,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useStore } from '@/lib/store';
import { useAudioEngineContext } from '@/lib/audio-engine-context';
import { useStudioUserId } from '@/lib/studio-user-context';
import {
  cleanLyricsText,
  cleanParsedLyrics,
  parseLrcLyrics,
  parseTxtLyrics,
  readLyricsFile,
} from '@/lib/lyrics-utils';
import { LOCAL_AUDIO_URL, saveProjectAudio } from '@/lib/local-media-storage';
import { saveProjectAudioToWorkspace } from '@/lib/local-workspace';
import { LyricsSyncDialog } from '@/components/studio/lyrics/lyrics-sync-dialog';
import { MobileOrientationGate } from '@/components/studio/mobile-orientation-gate';
import { MobileExportDialog } from '@/components/mobile/mobile-export-dialog';
import { SONCEIBE_LOGO_URL, getVisualPreset, visualPresets } from '@/lib/visual-presets';
import { PhotoTransitionControl } from '@/components/studio/properties/animation-tab';
import { EffectsSection } from '@/components/studio/properties/effects-section';
import { ThemePreviewDecoration } from '@/components/studio/properties/visual-preset-picker';
import { useVisualPresetSelection } from '@/components/studio/properties/use-visual-preset-selection';
import { SavedTypographyDialog } from '@/components/studio/properties/saved-typography-dialog';
import { type VisualStyleId } from '@/lib/types';
import { toast } from 'sonner';
import { getExportPreflight, hasBlockingExportIssue } from '@/lib/export-preflight';
import { MobileAudioPlayer } from './mobile-audio-player';
import { ReelDialog } from '@/components/studio/reel-dialog';
import { emptyStyle } from '@/lib/reel';
import { hasExternalCopy } from '@/lib/recent-projects';

const steps = [
  { id: 'music', label: 'Audio y vídeo', icon: Music },
  { id: 'lyrics', label: 'Letra', icon: FileText },
  { id: 'photos', label: 'Formato', icon: Images },
  { id: 'style', label: 'Estilo', icon: Palette },
  { id: 'finish', label: 'Exportar', icon: Film },
] as const;

function prepareImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      try {
        const maxWidth = 1920;
        const maxHeight = 1920;
        const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
        const width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = Math.max(1, Math.round(image.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('No se pudo preparar la imagen');
        ctx.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL('image/webp', 0.8));
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer una de las fotos'));
    };
    image.src = objectUrl;
  });
}

export function MobileStudioWizard() {
  const {
    currentProject,
    updateSettings,
    updateBackground,
    updateText,
    updateAnimation,
    updateExport,
    setLyrics,
    closeProject,
    autoSaveStatus,
    lastAutoSavedAt,
    saveVersion,
    externalCopies,
  } = useStore();
  const { selectPreset, confirmation, pendingPreset, cancelPreset } = useVisualPresetSelection();
  const audio = useAudioEngineContext();
  const userId = useStudioUserId();
  const [step, setStep] = useState(0);
  const [syncOpen, setSyncOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [mobileExportOpen, setMobileExportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const lyricsInputRef = useRef<HTMLInputElement>(null);
  const photosInputRef = useRef<HTMLInputElement>(null);

  const settings = currentProject?.settings;
  const hasLyrics = Boolean(settings?.lyrics.some((line) => line.text.trim()));
  const hasPhotos = Boolean((settings?.background.images?.length ?? 0) > 0 || settings?.background.imageUrl);
  const hasAudio = Boolean(audio.duration > 0 || settings?.audioDuration);
  const effectiveStyle: VisualStyleId = settings?.visualStyle || 'default';
  const mobilePreflight = useMemo(
    () => settings ? getExportPreflight(settings, audio.duration || settings.audioDuration || 0, 'mobile') : [],
    [settings, audio.duration]
  );
  const hasBlockingIssue = hasBlockingExportIssue(mobilePreflight);

  useEffect(() => {
    if (!currentProject) return;
    if (settings?.exportConfig.orientation !== 'portrait' || settings.exportConfig.resolution !== '1080p' || settings.exportConfig.fps !== 30 || !settings.exportConfig.includeAudio) updateExport({
      orientation: 'portrait',
      resolution: '1080p',
      fps: 30,
      includeAudio: true,
    });
    if (settings?.background.imageFit !== 'cover') updateBackground({ imageFit: 'cover' });
    // Only apply the mobile defaults when entering this project in mobile mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProject?.id]);

  useEffect(() => {
    const back = () => {
      if (pendingPreset) { cancelPreset(); return; }
      if (syncOpen) { setSyncOpen(false); return; }
      if (mobileExportOpen) { setMobileExportOpen(false); return; }
      if (step > 0) setStep(0);
      else setExitOpen(true);
    };
    window.addEventListener('sonceibe:mobile-project-back', back);
    return () => window.removeEventListener('sonceibe:mobile-project-back', back);
  }, [step, syncOpen, mobileExportOpen, pendingPreset, cancelPreset]);

  const requestProjectExit = () => { if (step > 0) setStep(0); else setExitOpen(true); };
  const title = settings?.title || 'Proyecto';
  const progress = useMemo(() => ((step + 1) / steps.length) * 100, [step]);

  if (!currentProject || !settings) return null;

  const loadAudio = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await saveVersion('Antes de reemplazar el audio');
      await audio.loadFile(file);
      await saveProjectAudio(userId, currentProject.id, file);
      saveProjectAudioToWorkspace(userId, currentProject.id, file).catch(() => false);
      updateSettings({ audioName: file.name, audioUrl: LOCAL_AUDIO_URL });
      toast.success('Música guardada en el proyecto');
    } catch (error) {
      console.error('Mobile audio load failed:', error);
      toast.error('No se pudo cargar la música');
    } finally {
      event.target.value = '';
      setBusy(false);
    }
  };

  const loadLyrics = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const imported = await readLyricsFile(file);
      const duration = audio.duration || settings.audioDuration || 0;
      const isLrc = imported.format === 'lrc';
      const parsed = isLrc
        ? cleanParsedLyrics(parseLrcLyrics(imported.text)).lyrics
        : parseTxtLyrics(cleanLyricsText(imported.text).text, duration);
      const usable = parsed.filter((line) => line.text.trim());
      if (usable.length === 0) throw new Error('No se encontraron líneas de letra utilizables');
      setLyrics(parsed);
      toast.success(`Letra cargada · ${usable.length} líneas`);
      if (!isLrc && duration > 0) {
        toast.info('Puedes sincronizar la letra ahora tocando el botón Sincronizar');
      }
    } catch (error) {
      console.error('Mobile lyrics load failed:', error);
      toast.error(error instanceof Error ? error.message : 'No se pudo cargar la letra');
    } finally {
      event.target.value = '';
      setBusy(false);
    }
  };

  const loadPhotos = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    setBusy(true);
    try {
      const prepared = await Promise.all(files.map(prepareImage));
      const bg = settings.background;
      const previous = bg.type === 'images' && bg.imageMode === 'manual' ? bg.imageClips : (bg.images.length ? bg.images : bg.imageUrl ? [bg.imageUrl] : []).map((url, index) => ({ id: `existing-${index}`, url, start: 0, end: 0, placement: bg.imagePlacement }));
      const items = [...previous, ...prepared.map(url => ({ id: crypto.randomUUID(), url, start: 0, end: 0, placement: undefined }))];
      const images = items.map(item => item.url);
      const duration = audio.duration || settings.audioDuration || 0;
      const imageDuration = duration > 0 && images.length > 0
        ? Math.max(1, duration / images.length)
        : 5;
      updateBackground({
        type: 'images',
        images,
        imageUrl: images[0] || '',
        imageMode: 'manual',
        imageClips: items.map((item, index) => ({ ...item, start: index * (duration || images.length * 5) / images.length, end: (index + 1) * (duration || images.length * 5) / images.length })),
        imageDuration,
        imageFit: 'cover',
      });
      toast.success(`${prepared.length} foto${prepared.length !== 1 ? 's' : ''} añadida${prepared.length !== 1 ? 's' : ''}`);
    } catch (error) {
      console.error('Mobile photo load failed:', error);
      toast.error('No se pudieron preparar las fotos');
    } finally {
      event.target.value = '';
      setBusy(false);
    }
  };

  const prepareVideo = () => {
    updateExport({ orientation: 'portrait', resolution: '1080p', fps: 30, includeAudio: true });
    updateBackground({ imageFit: 'cover' });
    setMobileExportOpen(true);
  };

  const selectedPreset = getVisualPreset(effectiveStyle);
  const StepIcon = steps[step].icon;

  return (
    <>
      <MobileOrientationGate />
      <div className="mobile-studio-wizard h-[100dvh] overflow-y-auto bg-background">
        <header className="sticky top-0 z-20 border-b border-border bg-card">
          <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-start gap-2 px-3 py-3">
            <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={requestProjectExit} aria-label="Volver a proyectos">
              <Home className="h-5 w-5" />
            </Button>
            <div className="min-w-0 text-center">
              <div className="truncate text-sm font-semibold">{title}</div>
              <div className="text-[11px] text-muted-foreground">Paso {step + 1} de {steps.length} · {steps[step].label}</div>
              <div className="text-[10px] text-muted-foreground">
                {autoSaveStatus === 'saving'
                  ? 'Guardando…'
                  : autoSaveStatus === 'error'
                    ? 'Error al guardar'
                    : `✓ Guardado en este navegador${lastAutoSavedAt ? ` · ${new Date(lastAutoSavedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : ''}`}
              </div>
              <div className="text-[10px] text-muted-foreground">{hasExternalCopy(currentProject, externalCopies) ? 'Copia guardada en tu equipo' : 'Guarda una copia .scs en tu equipo'}</div>
            </div>
            <MobileStudioMenu />
          </div>
          <div className="grid grid-cols-5 border-t border-border/60">
            {steps.map((item, index) => {
              const Icon = item.icon;
              const active = index === step;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStep(index)}
                  className={`flex min-w-0 flex-col items-center gap-1 px-1 py-2 text-[10px] transition-colors ${active ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}
                  aria-current={active ? 'step' : undefined}
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-center leading-4">{item.label}</span>
                </button>
              );
            })}
          </div>
          <div className="h-1 bg-secondary">
            <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
          <MobileAudioPlayer />
        </header>

        <main className="mx-auto flex min-h-[calc(100dvh-72px)] max-w-lg flex-col px-4 py-5">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <StepIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="studio-display text-xl text-primary">{steps[step].label}</h1>
              <p className="text-xs text-muted-foreground">Empieza con una canción o con un vídeo del móvil</p>
            </div>
          </div>

          <Button variant="outline" className="mb-4 min-h-11 w-full gap-2" onClick={() => window.dispatchEvent(new Event('sonceibe:open-mobile-preview'))}><Eye className="h-4 w-4" />Ver proyecto</Button>

          {step === 0 && (
            <Card className="p-5 space-y-4">
              <div>
                <h2 className="font-medium">Añade una canción o un vídeo</h2>
                <p className="mt-1 text-sm text-muted-foreground">Quedará guardada localmente con este proyecto para no tener que buscarla de nuevo.</p>
              </div>
              <VideoBackgroundControls compact />
              {settings.background.type !== 'video' && <>
              <input ref={audioInputRef} type="file" accept=".mp3,audio/*" className="hidden" onChange={loadAudio} />
              <Button className="w-full gap-2 h-12" onClick={() => audioInputRef.current?.click()} disabled={busy}>
                <Upload className="h-4 w-4" />
                {hasAudio ? 'Cambiar música' : 'Elegir música'}
              </Button>
              {settings.audioName && (
                <div className="flex items-center gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-sm">
                  <Check className="h-4 w-4 text-green-500" />
                  <span className="truncate">{settings.audioName}</span>
                </div>
              )}
              </>}
            </Card>
          )}

          {step === 1 && (
            <Card className="min-w-0 p-5 space-y-4">
              <div>
                <h2 className="font-medium">Añade la letra</h2>
                <p className="mt-1 text-sm text-muted-foreground">TXT, LRC, ODT, DOCX, RTF, HTML o Markdown. Escribe los acordes antes de la palabra, como [Am]letra.</p>
              </div>
              <input
                ref={lyricsInputRef}
                type="file"
                accept=".txt,.lrc,.odt,.docx,.rtf,.html,.htm,.md,.markdown,text/plain,application/rtf,application/vnd.oasis.opendocument.text,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={loadLyrics}
              />
              <Button className="w-full gap-2 h-12" onClick={() => lyricsInputRef.current?.click()} disabled={busy}>
                <FileText className="h-4 w-4" />
                {hasLyrics ? 'Cambiar letra' : 'Elegir letra'}
              </Button>
              {hasLyrics && (
                <>
                  <div className="rounded-lg bg-secondary/50 px-3 py-2 text-sm">
                    <span className="font-medium">{settings.lyrics.filter((line) => line.text.trim()).length}</span> líneas cargadas
                  </div>
                  {hasAudio && (
                    <Button className="w-full h-11" disabled={busy || !audio.audioBuffer || !audio.audioEl || !!audio.mediaBusy || !!audio.mediaError} onClick={() => setSyncOpen(true)}>
                      Sincronizar letra con la canción
                    </Button>
                  )}
                </>
              )}
              <MobileLyricsEditor key={currentProject.id} />
            </Card>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <LyricImageGuide key={currentProject.id} prepareImage={prepareImage} />
              <Card className="p-5 space-y-4">
                <div>
                  <h2 className="font-medium">Añade fotos</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Puedes elegir varias, ordenar la secuencia y encuadrar cada foto. Si usas un vídeo, añadir fotos lo sustituye como fondo.</p>
                </div>
                <input ref={photosInputRef} type="file" accept="image/*" multiple aria-label="Añadir fotos al montaje" className="hidden" onChange={loadPhotos} />
                <Button className="w-full gap-2 h-12" onClick={() => photosInputRef.current?.click()} disabled={busy}>
                  <Images className="h-4 w-4" />
                  {hasPhotos ? 'Añadir más fotos' : 'Elegir fotos'}
                </Button>
                <MobilePhotoEditor />
              </Card>
              {!!settings.background.photoClips?.length && <PhotoInserts prepareImage={prepareImage} />}
            </div>
          )}
          {step === 3 && (
            <div className="space-y-4">
              <SavedTypographyDialog />
              <MobileTextControls />
              <details className="rounded-lg border border-border p-3">
                <summary className="cursor-pointer text-sm font-medium">Animación</summary>
                <div className="mt-4 space-y-4">
                  <PhotoTransitionControl />
                  <EffectsSection />
                </div>
              </details>
              <Button variant="outline" className="w-full" onClick={() => updateSettings(emptyStyle(currentProject.settings))}>Quitar estilo preparado</Button>
                <Card className="p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                      <Palette className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="font-medium">Estilos preparados</h2>
                      <p className="mt-1 text-sm text-muted-foreground">Elige el marco y la letra. Las fotos añadidas en Formato se conservan.</p>
                    </div>
                  </div>

                  <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={!!settings.showSonCeibeBranding} onChange={event => updateSettings({ showSonCeibeBranding: event.target.checked })} />Mostrar logotipo de Son Ceibe</label>
                  {selectedPreset && (
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                      <input type="checkbox" checked={settings.animateStyleBackground === true} onChange={event => updateSettings({ animateStyleBackground: event.target.checked })} />
                      Animar fondo del estilo
                    </label>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    {visualPresets.map((preset) => {
                      const active = effectiveStyle === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={active}
                          onClick={event => selectPreset(preset, event.currentTarget)}
                          className={`overflow-hidden rounded-xl border text-left transition-all ${active ? 'border-primary ring-1 ring-primary/40' : 'border-border'}`}
                        >
                          <div
                            className="relative aspect-[9/12] overflow-hidden p-3"
                            style={{ background: `linear-gradient(145deg, ${preset.previewFrom}, ${preset.previewTo})` }}
                          >
                            {preset.id !== 'aurea' && preset.id !== 'escena' && preset.id !== 'galicia-gaita' && preset.id !== 'noite-estrelada' && (
                              <div
                                className="absolute inset-2 rounded-lg border"
                                style={{ borderColor: `${preset.accent}99`, boxShadow: `inset 0 0 18px ${preset.accent}22` }}
                              />
                            )}
                            <ThemePreviewDecoration id={preset.id} portrait />
                            {settings.showSonCeibeBranding && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={SONCEIBE_LOGO_URL}
                                alt=""
                                className={`absolute bottom-3 h-12 w-12 rounded-full object-cover shadow-lg ${preset.id === 'galicia-gaita' || preset.id === 'noite-estrelada' ? 'left-1/2 -translate-x-1/2' : 'right-3'}`}
                              />
                            )}
                            <div className="absolute inset-x-4 top-[44%] text-center text-sm font-bold drop-shadow-sm" style={{ color: preset.text.color, fontFamily: studioFontFamily(preset.text.fontFamily || 'sans-serif') }}>
                              Son Ceibe
                            </div>
                          </div>
                          <div className="p-2.5">
                            <div className="text-sm font-medium">{preset.label}</div>
                            <div className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-muted-foreground">{preset.description}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Card>
              {confirmation}
            </div>
          )}

          {step === 4 && (
            <Card className="p-5 space-y-4">
              <div>
                <h2 className="font-medium">Listo para crear el vídeo</h2>
                <p className="mt-1 text-sm text-muted-foreground">El MP4 se generará en vertical 1080×1920 (9:16), a pantalla completa y optimizado para compartir.</p>
              </div>
              <div className="space-y-2 rounded-lg bg-secondary/40 p-3 text-sm">
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Música</span><span className="truncate">{settings.audioName || 'No añadida'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Letra</span><span>{hasLyrics ? `${settings.lyrics.filter((line) => line.text.trim()).length} líneas` : 'Sin letra'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Fotos</span><span>{settings.background.images?.length ?? (settings.background.imageUrl ? 1 : 0)}</span></div>
                {!hasPhotos && (
                  <div className="flex justify-between gap-3"><span className="text-muted-foreground">Estilo</span><span>{selectedPreset?.label || 'Sin estilo'}</span></div>
                )}
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Formato</span><span>1080×1920 · 9:16 · 30 FPS</span></div>
              </div>
              <div className="rounded-lg border border-border p-3">
                <div className="mb-2 text-sm font-medium">Comprobación antes de exportar</div>
                <div className="space-y-2">
                  {mobilePreflight.map((check) => (
                    <div key={check.id} className="flex items-start gap-2 text-xs">
                      {check.level === 'ok' ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                      ) : check.level === 'warning' ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                      )}
                      <div className="min-w-0">
                        <span className="font-medium">{check.label}: </span>
                        <span className="text-muted-foreground">{check.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full h-11 gap-2"
                onClick={() => window.dispatchEvent(new Event('sonceibe:open-mobile-preview'))}
              >
                <Eye className="h-4 w-4" />
                Vista previa y zona segura
              </Button>
              <div className="rounded-lg border p-3 space-y-2"><p className="text-sm">Para Instagram: selecciona sólo un fragmento y añade una portada.</p><ReelDialog simple key={currentProject.id} onRequestAudio={() => setStep(0)} onManualDesign={() => setStep(2)} /></div>
              <Button className="w-full h-12 gap-2" onClick={prepareVideo} disabled={hasBlockingIssue}>
                <Film className="h-5 w-5" />
                Crear MP4 para móvil
              </Button>
              {hasBlockingIssue && <p className="text-xs text-destructive">Corrige los avisos en rojo antes de crear el vídeo.</p>}
            </Card>
          )}

          <div className="mt-auto flex gap-2 pt-6 pb-3">
            <Button
              variant="outline"
              className="flex-1 gap-1.5"
              onClick={() => step > 0 ? setStep(step - 1) : setExitOpen(true)}
              disabled={busy}
            >
              <ArrowLeft className="h-4 w-4" />
              Atrás
            </Button>
            {step < steps.length - 1 && (
              <Button
                className="flex-1 gap-1.5"
                onClick={() => setStep((current) => Math.min(steps.length - 1, current + 1))}
                disabled={busy}
              >
                Siguiente
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </main>
      </div>

      <Dialog open={exitOpen} onOpenChange={setExitOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>¿Salir del proyecto?</DialogTitle><DialogDescription>Volverás a la lista de proyectos. Tus cambios se guardan automáticamente en este navegador.</DialogDescription></DialogHeader>
          {autoSaveStatus === 'saving' && <p role="status" className="text-sm">Guardando los últimos cambios…</p>}
          {autoSaveStatus === 'error' && <p role="alert" className="text-sm text-destructive">No se han podido guardar los últimos cambios. Sigue editando y guarda una copia antes de salir.</p>}
          <DialogFooter><Button variant="outline" onClick={() => setExitOpen(false)}>Seguir editando</Button><Button disabled={autoSaveStatus === 'saving' || autoSaveStatus === 'error'} onClick={() => { audio.pause(); setExitOpen(false); closeProject(); }}>Salir del proyecto</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <LyricsSyncDialog open={syncOpen} onOpenChange={setSyncOpen} />
      <MobileExportDialog open={mobileExportOpen} onClose={() => setMobileExportOpen(false)} />
    </>
  );
}
