'use client';

import { useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAudioEngineContext } from '@/lib/audio-engine-context';
import { formatLrcTimestamp } from '@/lib/format';
import { lyricImageSteps, type LyricImageStep } from '@/lib/lyric-image-steps';
import { useStore } from '@/lib/store';
import type { IllustrationImage, ImagePlacement } from '@/lib/types';
import { LyricImagePreview } from './lyric-image-preview';

interface GuideImage {
  url: string;
  placement?: ImagePlacement;
  label: string;
}

export function LyricImageGuide({ prepareImage }: { prepareImage: (file: File) => Promise<string> }) {
  const { currentProject, addPhotoClip, addIllustrationImages } = useStore();
  const audio = useAudioEngineContext();
  const [steps, setSteps] = useState<LyricImageStep[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<{ stepId: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const stopPreview = useCallback(() => setPreviewing(false), []);
  const uploadInput = useRef<HTMLInputElement>(null);
  const settings = currentProject?.settings;
  const duration = audio.duration || settings?.audioDuration || 0;
  const proposed = useMemo(() => lyricImageSteps(settings?.lyrics ?? [], duration), [settings?.lyrics, duration]);
  const canStart = proposed.length > 0 && !settings?.syncProgress.inProgress;
  const background = settings?.background;
  const illustrationImages = settings?.illustrationImages;
  const images = useMemo(() => {
    const library = new Map<string, GuideImage>();
    if (!background) return [];
    for (const [index, url] of background.images.entries()) {
      if (url && !library.has(url)) library.set(url, { url, label: `Imagen ${index + 1} de Formato` });
    }
    if (background.imageUrl && (background.type === 'image' || !library.has(background.imageUrl))) {
      library.set(background.imageUrl, { url: background.imageUrl, placement: background.imagePlacement, label: 'Imagen fija de Formato' });
    }
    const framed = new Set<string>();
    for (const clip of background.imageClips) {
      if (!clip.url || framed.has(clip.url) || (background.type === 'image' && clip.url === background.imageUrl)) continue;
      const label = library.get(clip.url)?.label ?? `Imagen ${library.size + 1} de Formato`;
      library.set(clip.url, { url: clip.url, placement: clip.placement, label });
      framed.add(clip.url);
    }
    for (const image of illustrationImages ?? []) {
      if (!library.has(image.url)) library.set(image.url, { url: image.url, label: image.name });
    }
    for (const [index, clip] of (background.photoClips ?? []).entries()) {
      if (clip.url && !library.has(clip.url)) library.set(clip.url, { url: clip.url, placement: clip.placement, label: `Foto puntual ${index + 1}` });
    }
    return Array.from(library.values());
  }, [background, illustrationImages]);
  const step = steps[index];
  const clipsById = useMemo(() => new Map(background?.photoClips?.map(clip => [clip.id, clip])), [background?.photoClips]);
  const saved = step && clipsById.get(`lyric-guide-${step.id}`);
  const firstRefrainImage = step?.refrain ? steps.slice(0, index)
    .filter(previous => previous.refrain === step.refrain)
    .map(previous => clipsById.get(`lyric-guide-${previous.id}`))
    .find(clip => clip?.url) : undefined;
  const selectedHere = !!choice && choice.stepId === step?.id;
  const preferred = selectedHere ? undefined : saved || firstRefrainImage;
  const chosenUrl = preferred?.url ?? choice?.url ?? illustrationImages?.[0]?.url;
  const chosenIndex = images.findIndex(image => image.url === chosenUrl);
  const chosen = images[chosenIndex];
  const proposedRefrainImage = !selectedHere && !saved && !!firstRefrainImage;
  const placement = preferred ? preferred.placement : chosen?.placement;
  const previewClip = useMemo(() => step && chosen ? {
    id: `lyric-guide-${step.id}`,
    url: chosen.url,
    placement,
    start: step.start,
    end: step.end,
  } : null, [step, chosen, placement]);

  if (!currentProject) return null;
  const projectId = currentProject.id;

  function start() {
    if (canStart) {
      setSteps(proposed);
      setIndex(0);
      setChoice(null);
    }
    if (!canStart || images.length === 0) uploadInput.current?.click();
  }

  function advance() {
    stopPreview();
    if (index + 1 < steps.length) {
      setIndex(index + 1);
      return;
    }
    setSteps([]);
    toast.success('Recorrido terminado. Puedes ajustar las imágenes en Fotos puntuales.');
  }

  function assign() {
    if (previewClip && addPhotoClip(projectId, previewClip)) {
      setChoice({ stepId: step.id, url: previewClip.url });
      advance();
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    stopPreview();
    setBusy(true);
    const prepared: IllustrationImage[] = [];
    try {
      for (const file of files) {
        try {
          prepared.push({ url: await prepareImage(file), name: file.name });
        } catch { /* Continue with the other selected images. */ }
      }
      if (!prepared.length) {
        toast.error('No se pudieron cargar las imágenes seleccionadas.');
        return;
      }
      if (!addIllustrationImages(projectId, prepared)) return;
      if (step) setChoice({ stepId: step.id, url: prepared[0].url });
      if (prepared.length < files.length) toast.warning('Algunas imágenes no se pudieron abrir. Las demás ya están disponibles.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Ilustrar canción paso a paso" className="space-y-3 rounded-xl border border-primary/30 bg-card p-4">
      <input ref={uploadInput} aria-label="Archivos de imagen para ilustrar la canción" type="file" accept="image/*" multiple className="hidden" onChange={upload} />
      {!step ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={start}>Ilustrar canción paso a paso</Button>
            {canStart && images.length > 0 && (
              <Button type="button" variant="outline" disabled={busy} onClick={() => uploadInput.current?.click()}>
                {busy ? 'Preparando imágenes…' : 'Cargar imágenes nuevas'}
              </Button>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {canStart
              ? 'Dos imágenes para la introducción, una por cada cuatro líneas y dos para el final.'
              : 'Puedes preparar las imágenes ahora. Carga la canción y sincroniza la letra para dividirla en tramos.'}
          </p>
          {images.length > 0 && <p role="status" className="text-xs text-muted-foreground">{images.length} {images.length === 1 ? 'imagen disponible' : 'imágenes disponibles'}</p>}
          {busy && (!canStart || images.length === 0) && <p role="status" className="text-xs text-muted-foreground">Preparando imágenes…</p>}
        </>
      ) : (
        <>
          <div aria-live="polite">
            <p className="text-xs text-muted-foreground">Paso {index + 1} de {steps.length} · {formatLrcTimestamp(step.start)}–{formatLrcTimestamp(step.end)}</p>
            <h3 className="mt-1 text-sm font-semibold">{step.title}</h3>
          </div>
          {step.lyrics && <ul className="space-y-0.5 text-sm text-muted-foreground">
            {step.lyrics.map(line => <li key={line.id}>{line.text}</li>)}
          </ul>}
          {proposedRefrainImage && (
            <p role="status" className="text-sm font-medium">Estribillo repetido. Te proponemos la primera imagen que confirmaste para estas líneas.</p>
          )}
          {images.length > 0 && (
            <div className="flex items-end gap-3">
              <label className="min-w-0 flex-1 space-y-1 text-sm">
                Imagen del proyecto
                <select className="block w-full rounded-md border border-border bg-background px-2 py-2" value={chosen ? String(chosenIndex) : ''} disabled={busy} onChange={event => {
                  stopPreview();
                  const url = event.target.value ? images[Number(event.target.value)]?.url ?? '' : '';
                  setChoice({ stepId: step.id, url });
                }}>
                  <option value="">Elige una imagen</option>
                  {images.map((image, index) => <option key={image.url} value={index}>{image.label}</option>)}
                </select>
              </label>
              {chosen && <img src={chosen.url} alt="Imagen elegida" className="h-14 w-20 rounded bg-black object-contain" />}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline"
              disabled={!previewClip || !audio.audioEl || audio.mediaBusy || !!audio.mediaError || busy}
              onClick={() => setPreviewing(!previewing)}>
              {previewing ? 'Detener vista previa' : 'Previsualizar tramo'}
            </Button>
            {images.length > 0 && (
              <Button type="button" size="sm" disabled={busy || !chosen} onClick={assign}>
                {proposedRefrainImage ? 'Confirmar imagen y continuar' : 'Insertar y continuar'}
              </Button>
            )}
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => uploadInput.current?.click()}>
              {busy ? 'Preparando imágenes…' : 'Cargar imágenes nuevas'}
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={advance}>Saltar</Button>
            {index > 0 && <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { stopPreview(); setIndex(index - 1); }}>Anterior</Button>}
          </div>
          {previewing && settings && previewClip && (
            <LyricImagePreview settings={settings} clip={previewClip} onStop={stopPreview} />
          )}
        </>
      )}
    </section>
  );
}
