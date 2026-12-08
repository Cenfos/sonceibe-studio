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
  const [reuseId, setReuseId] = useState('');
  const [busy, setBusy] = useState(false);
  const settings = currentProject?.settings;
  const duration = audio.duration || settings?.audioDuration || 0;
  const verses = useMemo(() => (settings?.lyrics ?? [])
    .filter(line => line.text.trim() && line.start >= 0 && line.end > line.start && line.start < duration)
    .sort((a, b) => a.start - b.start), [settings?.lyrics, duration]);
  const photos = useMemo(() => {
    const unique = new Map<string, BackgroundImageClip>();
    for (const clip of settings?.background.photoClips ?? []) {
      if (clip.url && !unique.has(clip.url)) unique.set(clip.url, clip);
    }
    return Array.from(unique.values());
  }, [settings?.background.photoClips]);
  const firstIndex = verses.findIndex(line => line.id === firstId);
  const lastIndex = verses.findIndex(line => line.id === lastId);
  const first = verses[firstIndex];
  const last = verses[lastIndex];
  const next = last && verses.find(line => line.start > last.start);
  const range = first && last && lastIndex >= firstIndex
    ? { start: first.start, end: next?.start ?? duration }
    : null;
  const reused = photos.find(photo => photo.id === reuseId);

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
          <p className="text-sm text-muted-foreground">Elige el primer y el último verso para activar «Asignar imagen» o reutilizar una foto.</p>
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
              {busy ? 'Preparando imagen…' : 'Asignar imagen'}
              <input aria-label="Asignar imagen a los versos" className="sr-only" type="file" accept="image/*" disabled={!range || busy} onChange={upload} />
            </label>
            <Button type="button" variant="outline" size="sm" disabled={!range || !audio.audioEl || audio.mediaBusy || !!audio.mediaError || busy} onClick={preview}>Reproducir desde aquí</Button>
          </div>
          {photos.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <label className="space-y-1 text-sm">
                Imagen ya usada
                <select className={selectClass} value={reused?.id ?? ''} disabled={busy} onChange={event => setReuseId(event.target.value)}>
                  <option value="">Elige una imagen del proyecto</option>
                  {photos.map((photo, index) => (
                    <option key={photo.id} value={photo.id}>Imagen {index + 1} · {formatLrcTimestamp(photo.start)}</option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {reused && <img src={reused.url} alt="Imagen elegida para reutilizar" className="h-12 w-20 rounded bg-black object-contain" />}
                <Button type="button" variant="outline" size="sm" disabled={!range || !reused || busy} onClick={() => reused && assign(reused.url, reused.placement)}>Reutilizar imagen</Button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
