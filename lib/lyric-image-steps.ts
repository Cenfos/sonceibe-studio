import type { LyricLine } from './types';

export interface LyricImageStep {
  id: string;
  title: string;
  start: number;
  end: number;
  lyrics?: LyricLine[];
  refrain?: string;
}

function repeatedBlocks(lines: LyricLine[]) {
  const lyrics = lines.map(line => line.text.replace(/\[[^\]]*\]/g, ' ')
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim());
  const matches = new Map<number, { length: number; refrain: string }>();
  const occupied = new Set<number>();
  for (const length of [4, 3, 2]) {
    const occurrences = new Map<string, number[]>();
    for (let start = 0; start + length <= lyrics.length; start++) {
      const block = lyrics.slice(start, start + length);
      if (block.some(line => !line)) continue;
      const key = block.join('\n');
      const starts = occurrences.get(key) ?? [];
      starts.push(start);
      occurrences.set(key, starts);
    }
    for (const [refrain, starts] of occurrences) {
      const available: number[] = [];
      let nextFree = 0;
      for (const start of starts) {
        if (start < nextFree || lyrics.slice(start, start + length).some((_, index) => occupied.has(start + index))) continue;
        available.push(start);
        nextFree = start + length;
      }
      if (available.length < 2) continue;
      for (const start of available) {
        matches.set(start, { length, refrain });
        for (let index = start; index < start + length; index++) occupied.add(index);
      }
    }
  }
  return matches;
}

export function lyricImageSteps(lyrics: LyricLine[], duration: number): LyricImageStep[] {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const timed = lyrics.filter(line => line.text.trim() && line.start >= 0
    && line.start < duration && Number.isFinite(line.end) && line.end > line.start)
    .sort((a, b) => a.start - b.start);
  if (timed.length === 0) return [];

  const repetitions = repeatedBlocks(timed);
  const blocks: { start: number; lyrics: LyricLine[]; refrain?: string }[] = [];
  for (let start = 0; start < timed.length;) {
    const match = repetitions.get(start);
    let length = match?.length ?? 1;
    if (!match) {
      while (length < 4 && start + length < timed.length && !repetitions.has(start + length)) length++;
    }
    blocks.push({ start, lyrics: timed.slice(start, start + length), refrain: match?.refrain });
    start += length;
  }
  const last = timed[timed.length - 1];
  const lastGroup = blocks[blocks.length - 1].lyrics[0];
  const firstGroupEnd = blocks.slice(1).find(block => block.lyrics[0].start > 0)?.lyrics[0].start ?? duration;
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
  for (const [index, block] of blocks.entries()) {
    const start = index === 0 ? introEnd : block.lyrics[0].start;
    const end = blocks[index + 1]?.lyrics[0].start ?? outroStart;
    if (end > start) {
      steps.push({
        id: `verse-${block.lyrics[0].id}`,
        title: block.lyrics.length === 1 ? `Línea ${block.start + 1}` : `Líneas ${block.start + 1}–${block.start + block.lyrics.length}`,
        start,
        end,
        lyrics: block.lyrics,
        refrain: block.refrain,
      });
    }
  }
  return [...steps, ...split('outro', 'Final', outroStart, duration)];
}
