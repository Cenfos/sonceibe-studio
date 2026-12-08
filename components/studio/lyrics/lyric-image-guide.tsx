'use client';

import { useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAudioEngineContext } from '@/lib/audio-engine-context';
import { formatLrcTimestamp } from '@/lib/format';
import { lyricImageSteps, type LyricImageStep } from '@/lib/lyric-image-steps';
import { useStore } from '@/lib/store';
import type { ImagePlacement } from '@/lib/types';
import { LyricImagePreview } from './lyric-image-preview';

interface GuideImage {
  url: string;
  placement?: ImagePlacement;
  label: string;
}

export function LyricImageGuide({ prepareImage }: { prepareImage: (file: File) => Promise<string> }) {
  const { currentProject, addPhotoClip } = useStore();
  const audio = useAudioEngineContext();
  const [steps, setSteps] = useState<LyricImageStep[]>([]);
  const [index, setIndex] = useState(0);
  const [chosenUrl, setChosenUrl] = useState('');
  const [uploadedImage, setUploadedImage] = useState<GuideImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const stopPreview = useCallback(() => setPreviewing(false), []);
  const uploadInput = useRef<HTMLInputElement>(null);
  const settings = currentProject?.settings;
  const duration = audio.duration || settings?.audioDuration || 0;
  const proposed = useMemo(() => lyricImageSteps(settings?.lyrics ?? [], duration), [settings?.lyrics, duration]);
  const background = settings?.background;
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
    for (const [index, clip] of (background.photoClips ?? []).entries()) {
      if (clip.url && !library.has(clip.url)) library.set(clip.url, { url: clip.url, placement: clip.placement, label: `Foto puntual ${index + 1}` });
    }
    if (uploadedImage && !library.has(uploadedImage.url)) library.set(uploadedImage.url, uploadedImage);
    return Array.from(library.values());
  }, [background, uploadedImage]);
  const chosenIndex = images.findIndex(image => image.url === chosenUrl);
  const chosen = images[chosenIndex];
  const step = steps[index];
  const previewClip = useMemo(() => step && chosen ? {
    id: `lyric-guide-${step.id}`,
    url: chosen.url,
    placement: chosen.placement,
    start: step.start,
    end: step.end,
  } : null, [step, chosen]);

  if (!currentProject) return null;
  const projectId = currentProject.id;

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
    if (previewClip && addPhotoClip(projectId, previewClip)) advance();
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    stopPreview();
    setBusy(true);
    try {
      const url = await prepareImage(file);
      setUploadedImage({ url, label: file.name });
      setChosenUrl(url);
    } catch {
      toast.error('No se pudo cargar la imagen.');
    } finally {
      input.value = '';
      setBusy(false);
    }
  }

  return (
    <section aria-label="Ilustrar canción paso a paso" className="space-y-3 rounded-xl border border-primary/30 bg-card p-4">
      {!step ? (
        <>
          <Button type="button" disabled={proposed.length === 0 || settings?.syncProgress.inProgress} onClick={() => {
            setSteps(proposed);
            setIndex(0);
            setChosenUrl('');
            setUploadedImage(null);
          }}>Ilustrar canción paso a paso</Button>
          <p className="text-sm text-muted-foreground">
            {proposed.length
              ? 'Dos imágenes para la introducción, una por cada cuatro líneas y dos para el final.'
              : 'Carga la canción y sincroniza la letra para preparar los tramos.'}
          </p>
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
          {images.length > 0 && (
            <div className="flex items-end gap-3">
              <label className="min-w-0 flex-1 space-y-1 text-sm">
                Imagen del proyecto
                <select className="block w-full rounded-md border border-border bg-background px-2 py-2" value={chosen ? String(chosenIndex) : ''} disabled={busy} onChange={event => {
                  stopPreview();
                  setChosenUrl(event.target.value ? images[Number(event.target.value)]?.url ?? '' : '');
                }}>
                  <option value="">Elige una imagen</option>
                  {images.map((image, index) => <option key={image.url} value={index}>{image.label}</option>)}
                </select>
              </label>
              {chosen && <img src={chosen.url} alt="Imagen elegida" className="h-14 w-20 rounded bg-black object-contain" />}
            </div>
          )}
          <input ref={uploadInput} aria-label="Subir imagen para este tramo" type="file" accept="image/*" className="hidden" onChange={upload} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline"
              disabled={!previewClip || !audio.audioEl || audio.mediaBusy || !!audio.mediaError || busy}
              onClick={() => setPreviewing(!previewing)}>
              {previewing ? 'Detener vista previa' : 'Previsualizar tramo'}
            </Button>
            {images.length > 0 && (
              <Button type="button" size="sm" disabled={busy || !chosen} onClick={assign}>
                Insertar y continuar
              </Button>
            )}
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => uploadInput.current?.click()}>
              {busy ? 'Preparando imagen…' : 'Cargar imagen nueva'}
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
