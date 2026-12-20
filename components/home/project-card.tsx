import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import { Clock, Film } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { formatRelative, formatTime } from '@/lib/format';
import type { Project } from '@/lib/types';

export function projectCardDetails({ settings }: Project) {
  const { background, title, artist, audioDuration, audioName, lyrics, updatedAt, reel } = settings;
  const montagePhotos = [...(background.photoClips ?? []), ...background.imageClips]
    .sort((a, b) => a.start - b.start)
    .map(clip => clip.url);
  const covers = Array.from(new Set([
    reel?.coverUrl,
    background.type === 'image' ? background.imageUrl : undefined,
    ...(background.type === 'images' && background.imageMode === 'auto' ? background.images : []),
    ...montagePhotos,
    ...background.images,
    background.imageUrl,
  ].filter((url): url is string => Boolean(url))));
  return {
    title,
    artist: artist.trim(),
    duration: audioDuration,
    lyricCount: lyrics.length,
    updatedAt,
    type: background.type === 'video' ? 'Vídeo' : audioName ? 'Audio' : 'Proyecto',
    covers,
    backdrop: background.type === 'color'
      ? background.color
      : `linear-gradient(135deg, ${background.gradientFrom}, ${background.gradientTo})`,
  };
}

export type ProjectCardDetails = ReturnType<typeof projectCardDetails>;

export const projectGrid = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';

export function ProjectCard({ details, source, onOpen, disabled, children }: {
  details: ProjectCardDetails;
  source: string;
  onOpen: () => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const { title, artist, type, duration, lyricCount, updatedAt, covers, backdrop } = details;
  const [unavailableCovers, setUnavailableCovers] = useState<Set<string>>(() => new Set());
  const cover = covers.find(url => !unavailableCovers.has(url));
  return (
    <Card className="relative overflow-hidden border-border bg-card transition-colors hover:border-primary/60 focus-within:border-primary">
      <button type="button" aria-label={`Abrir ${title}`} onClick={onOpen} disabled={disabled} className="block w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:cursor-wait">
        <span className="relative block aspect-video overflow-hidden bg-muted" style={{ background: backdrop }}>
          {cover && <Image key={cover} src={cover} alt="" fill unoptimized className="object-cover" referrerPolicy="no-referrer" onError={() => setUnavailableCovers(previous => new Set(previous).add(cover))} />}
          <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          <span className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white/90">
            <span className="rounded bg-black/50 px-2 py-1">{type}</span>
            {duration > 0 && <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatTime(duration)}</span>}
          </span>
        </span>
        <span className="block p-4">
          <span role="heading" aria-level={3} className="block truncate font-medium">{title}</span>
          {!!artist && !/^artista desconocido$/i.test(artist) && <span className="mt-1 block truncate text-sm text-muted-foreground">{artist}</span>}
          <span className="mt-2 block text-xs text-muted-foreground">{formatRelative(updatedAt)} · {lyricCount} {lyricCount === 1 ? 'línea' : 'líneas'}</span>
          <span className="mt-2 block truncate text-xs text-muted-foreground" title={source}>{source}</span>
          <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary"><Film className="h-3.5 w-3.5" />Abrir en el editor</span>
        </span>
      </button>
      {children && <div className="absolute right-2 top-2">{children}</div>}
    </Card>
  );
}
