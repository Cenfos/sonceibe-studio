import { expect, it } from 'vitest';
import { activePhotoSpan, interpolatedScrollOffset, photoFadeOpacity } from '../../lib/media-transitions';

it('keeps ascendant lyrics moving forward with matching speed at irregular cues', () => {
  const frames = [
    { time: 0, offset: 0, index: 0 },
    { time: 1.2, offset: 40, index: 1 },
    { time: 1.6, offset: 120, index: 2 },
    { time: 4, offset: 163, index: 3 },
  ];
  for (let index = 0; index < frames.length - 1; index++) {
    const { time, offset } = frames[index];
    const next = frames[index + 1];
    let last = offset;
    for (let step = 1; step <= 20; step++) {
      const value = interpolatedScrollOffset(frames, index, time + (next.time - time) * step / 20);
      expect(value).toBeGreaterThanOrEqual(last);
      last = value;
    }
    expect(last).toBeCloseTo(next.offset);
  }
  const cue = frames[1];
  const dt = 0.00001;
  const before = (cue.offset - interpolatedScrollOffset(frames, 0, cue.time - dt)) / dt;
  const after = (interpolatedScrollOffset(frames, 1, cue.time + dt) - cue.offset) / dt;
  expect(before).toBeCloseTo(after, 1);
});

it('fades each visible interval, including inserts that interrupt another photo', () => {
  const first = { id: 'a', url: '/a.png', start: 0, end: 4 };
  const second = { id: 'b', url: '/b.png', start: 1, end: 2 };
  const clips = [first, second];
  expect(activePhotoSpan(clips, 1.5, 'first')).toEqual({ clip: first, start: 0, end: 4 });
  expect(activePhotoSpan(clips, 0.5, 'last')).toEqual({ clip: first, start: 0, end: 1 });
  expect(activePhotoSpan(clips, 1, 'last')).toEqual({ clip: second, start: 1, end: 2 });
  expect(activePhotoSpan(clips, 2, 'last')).toEqual({ clip: first, start: 2, end: 4 });
  expect(photoFadeOpacity(1, 1, 2, true, true)).toBe(0);
  expect(photoFadeOpacity(1.09, 1, 2, true, true)).toBeCloseTo(0.5);
  expect(photoFadeOpacity(1.5, 1, 2, true, true)).toBe(1);
  expect(photoFadeOpacity(1.91, 1, 2, true, true)).toBeCloseTo(0.5);
  expect(photoFadeOpacity(2, 1, 2, true, true)).toBe(0);
  expect(photoFadeOpacity(0.05, 0, 0.1, true, true)).toBe(1);
});
