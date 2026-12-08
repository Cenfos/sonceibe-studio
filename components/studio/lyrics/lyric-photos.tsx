'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAudioEngineContext } from '@/lib/audio-engine-context';
import { formatLrcTimestamp } from '@/lib/format';
import { useStore } from '@/lib/store';
import type { BackgroundImageClip } from '@/lib/types';

export function LyricPhotos({ prepareImage, mobile = false }: {
  prepareImage: (file: File) => Promise<string>;
  mobile?: boolean;
}) {
  const { currentProject, addPhotoClip } = useStore();
  const audio = useAudioEngineContext();
  const [firstId, setFirstId] = useState('');
  const [lastId, setLastId] = useState('');
  const [chosenUrl, setChosenUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const settings = currentProject?.settings;
  const duration = audio.duration || settings?.audioDuration || 0;
  const verses = useMemo(() => (settings?.lyrics ?? [])
    .filter(line => line.text.trim() && line.start >= 0 && line.end > line.start && line.start < duration)
    .sort((a, b) => a.start - b.start), [settings?.lyrics, duration]);
  const background = settings?.background;
  const { library, usedPhotos } = useMemo(() => {
    const library = new Map<string, BackgroundImageClip['placement']>();
    const usedPhotos = new Map<string, BackgroundImageClip>();
    if (background) {
      for (const url of background.images) {
        if (url && !library.has(url)) library.set(url, undefined);
      }
      if (background.imageUrl) {
        library.set(background.imageUrl, background.imagePlacement);
      }
      const framed = new Set<string>();
      for (const clip of background.imageClips) {
        if (!clip.url || framed.has(clip.url)) continue;
        if (background.type !== 'image' || clip.url !== background.imageUrl) library.set(clip.url, clip.placement);
        framed.add(clip.url);
      }
      for (const clip of background.photoClips ?? []) {
        if (clip.url && !library.has(clip.url) && !usedPhotos.has(clip.url)) usedPhotos.set(clip.url, clip);
      }
    }
    return {
      library: Array.from(library, ([url, placement]) => ({ url, placement })),
      usedPhotos: Array.from(usedPhotos.values()),
    };
  }, [background]);
  const photos = [...library, ...usedPhotos];
  const firstIndex = verses.findIndex(line => line.id === firstId);
  const lastIndex = verses.findIndex(line => line.id === lastId);
  const first = verses[firstIndex];
  const last = verses[lastIndex];
  const next = last && verses.find(line => line.start > last.start);
  const range = first && last && lastIndex >= firstIndex
    ? { start: first.start, end: next?.start ?? duration }
    : null;
  const chosenIndex = photos.findIndex(photo => photo.url === chosenUrl);
  const chosen = photos[chosenIndex];

  if (!currentProject || !settings) return null;
  const projectId = currentProject.id;

  function assign(url: string, placement?: BackgroundImageClip['placement']) {
    if (!range) return;
    if (addPhotoClip(projectId, { id: crypto.randomUUID(), url, placement, ...range })) {
      toast.success('Imagen asignada a los versos.');
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || !range) return;
    setBusy(true);
    try {
      assign(await prepareImage(file));
    } catch {
      toast.error('No se pudo cargar la imagen.');
    } finally {
      setBusy(false);
      input.value = '';
    }
  }

  function preview() {
    if (!range) return;
    audio.seek(range.start);
    if (mobile) window.dispatchEvent(new Event('sonceibe:open-mobile-preview'));
    void audio.play();
  }

  const selectClass = 'block w-full min-w-0 rounded-md border border-border bg-background px-2 py-2 text-sm';
  return (
    <section aria-label="Asignar imágenes a versos" className="space-y-3 rounded-xl border border-primary/30 bg-card p-4">
      <h3 className="text-sm font-semibold">Asignar imágenes a versos</h3>
      {verses.length === 0 ? (
        <p className="text-sm text-muted-foreground">Carga la canción y sincroniza la letra para asignar imágenes a los versos.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Elige el primer y el último verso y selecciona una imagen del proyecto o sube una nueva.</p>
          <div className="grid gap-2">
            <label className="space-y-1 text-sm">
              Primer verso
              <select className={selectClass} value={first?.id ?? ''} disabled={busy} onChange={event => {
                setFirstId(event.target.value);
                setLastId(event.target.value);
              }}>
                <option value="">Elige dónde empieza la imagen</option>
                {verses.map(line => <option key={line.id} value={line.id}>{formatLrcTimestamp(line.start)} · {line.text}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              Último verso
              <select className={selectClass} value={range ? lastId : ''} disabled={!first || busy} onChange={event => setLastId(event.target.value)}>
                <option value="">Elige el último verso del bloque</option>
                {first && verses.slice(firstIndex).map(line => <option key={line.id} value={line.id}>{formatLrcTimestamp(line.start)} · {line.text}</option>)}
              </select>
            </label>
          </div>
          {range && (
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {lastIndex - firstIndex + 1} {lastIndex === firstIndex ? 'verso' : 'versos'} · {formatLrcTimestamp(range.start)}–{formatLrcTimestamp(range.end)}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-secondary focus-within:ring-2 focus-within:ring-primary has-[:disabled]:pointer-events-none has-[:disabled]:opacity-50">
              {busy ? 'Preparando imagen…' : 'Subir imagen nueva'}
              <input aria-label="Asignar imagen a los versos" className="sr-only" type="file" accept="image/*" disabled={!range || busy} onChange={upload} />
            </label>
            <Button type="button" variant="outline" size="sm" disabled={!range || !audio.audioEl || audio.mediaBusy || !!audio.mediaError || busy} onClick={preview}>Reproducir desde aquí</Button>
          </div>
          {photos.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <label className="space-y-1 text-sm">
                Imagen del proyecto
                <select className={selectClass} value={chosen ? String(chosenIndex) : ''} disabled={busy} onChange={event => {
                  setChosenUrl(event.target.value ? photos[Number(event.target.value)]?.url ?? '' : '');
                }}>
                  <option value="">Elige una imagen del proyecto</option>
                  {library.length > 0 && <optgroup label="Imágenes de Formato">
                    {library.map((photo, index) => <option key={photo.url} value={index}>Imagen {index + 1}</option>)}
                  </optgroup>}
                  {usedPhotos.length > 0 && <optgroup label="Fotos puntuales">
                    {usedPhotos.map((photo, index) => (
                      <option key={photo.id} value={library.length + index}>Foto {index + 1} · {formatLrcTimestamp(photo.start)}</option>
                    ))}
                  </optgroup>}
                </select>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {chosen && <img src={chosen.url} alt="Imagen elegida" className="h-12 w-20 rounded bg-black object-contain" />}
                <Button type="button" variant="outline" size="sm" disabled={!range || !chosen || busy} onClick={() => chosen && assign(chosen.url, chosen.placement)}>Asignar imagen elegida</Button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
