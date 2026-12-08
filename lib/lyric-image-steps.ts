import type { LyricLine } from './types';

export interface LyricImageStep {
  id: string;
  title: string;
  start: number;
  end: number;
  lyrics?: LyricLine[];
}

export function lyricImageSteps(lyrics: LyricLine[], duration: number): LyricImageStep[] {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const timed = lyrics.filter(line => line.text.trim() && line.start >= 0
    && line.start < duration && Number.isFinite(line.end) && line.end > line.start)
    .sort((a, b) => a.start - b.start);
  if (timed.length === 0) return [];

  const groupSize = 4;
  const last = timed[timed.length - 1];
  const lastGroup = timed[Math.floor((timed.length - 1) / groupSize) * groupSize];
  const firstGroupEnd = timed.slice(groupSize).find(line => line.start > 0)?.start ?? duration;
  const introEnd = timed[0].start || Math.min(4, firstGroupEnd / 3);
  const outroStart = last.end < duration
    ? last.end
    : duration - Math.min(4, (duration - lastGroup.start) / 3);

  function split(id: string, title: string, start: number, end: number): LyricImageStep[] {
    const midpoint = (start + end) / 2;
    return [
      { id: `${id}-1`, title: `${title} · Imagen 1 de 2`, start, end: midpoint },
      { id: `${id}-2`, title: `${title} · Imagen 2 de 2`, start: midpoint, end },
    ];
  }

  const steps = split('intro', 'Introducción', 0, introEnd);
  for (let index = 0; index < timed.length; index += groupSize) {
    const block = timed.slice(index, index + groupSize);
    const start = index === 0 ? introEnd : block[0].start;
    const end = timed[index + groupSize]?.start ?? outroStart;
    if (end > start) {
      steps.push({
        id: `verse-${block[0].id}`,
        title: block.length === 1 ? `Línea ${index + 1}` : `Líneas ${index + 1}–${index + block.length}`,
        start,
        end,
        lyrics: block,
      });
    }
  }
  return [...steps, ...split('outro', 'Final', outroStart, duration)];
}
