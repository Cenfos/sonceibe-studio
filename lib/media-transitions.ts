import type { BackgroundImageClip } from './types';

export function smoothStep(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return p * p * (3 - 2 * p);
}

export interface ScrollKeyframe {
  time: number;
  offset: number;
  index: number;
}

export function interpolatedScrollOffset(frames: ScrollKeyframe[], index: number, time: number): number {
  const current = frames[index];
  const next = frames[index + 1];
  if (!next) return current.offset;

  const duration = next.time - current.time;
  const delta = next.offset - current.offset;
  const speed = delta / duration;
  const previous = frames[index - 1];
  const following = frames[index + 2];
  const previousSpeed = previous ? (current.offset - previous.offset) / (current.time - previous.time) : 0;
  const followingSpeed = following ? (following.offset - next.offset) / (following.time - next.time) : 0;
  const startSlope = previousSpeed > 0 ? 2 / (1 / previousSpeed + 1 / speed) : 0;
  const endSlope = followingSpeed > 0 ? 2 / (1 / speed + 1 / followingSpeed) : 0;
  const p = Math.max(0, Math.min(1, (time - current.time) / duration));
  // Cubic Hermite with a shared slope at each lyric cue.
  return current.offset + delta * smoothStep(p)
    + duration * p * (1 - p) * ((1 - p) * startSlope - p * endSlope);
}

interface PhotoSpan {
  clip: BackgroundImageClip;
  start: number;
  end: number;
}

const photoSpansCache = new WeakMap<BackgroundImageClip[], Partial<Record<'first' | 'last', PhotoSpan[]>>>();

export function activePhotoSpan(clips: BackgroundImageClip[], time: number, priority: 'first' | 'last'): PhotoSpan | undefined {
  let cached = photoSpansCache.get(clips);
  if (!cached) {
    cached = {};
    photoSpansCache.set(clips, cached);
  }
  let spans = cached[priority];
  if (!spans) {
    spans = [];
    const ordered = priority === 'first' ? clips : [...clips].reverse();
    const boundaries = [...new Set(ordered.flatMap(clip => [clip.start, clip.end]))].sort((a, b) => a - b);
    for (let i = 0; i < boundaries.length - 1; i++) {
      const start = boundaries[i];
      const end = boundaries[i + 1];
      const clip = ordered.find(candidate => candidate.start <= start && candidate.end > start);
      if (!clip) continue;
      const previous = spans[spans.length - 1];
      if (previous?.clip === clip && previous.end === start) previous.end = end;
      else spans.push({ clip, start, end });
    }
    cached[priority] = spans;
  }
  return spans.find(span => span.start <= time && time < span.end);
}

export function photoFadeOpacity(time: number, start: number, end: number, fadeIn: boolean, fadeOut: boolean): number {
  const duration = Math.min(0.18, (end - start) / 2);
  if (duration <= 0) return 1;
  return smoothStep(Math.min(
    fadeIn ? (time - start) / duration : 1,
    fadeOut ? (end - time) / duration : 1,
  ));
}
