'use client';

import { useMemo } from 'react';

interface WaveformDisplayProps {
  peaks: number[];
  width: number;
  height: number;
  color?: string;
  playheadRatio?: number;
}

export function WaveformDisplay({
  peaks,
  width,
  height,
  color = 'hsl(var(--track-audio))',
  playheadRatio = 1,
}: WaveformDisplayProps) {
  const bars = useMemo(() => {
    const count = Math.min(peaks.length, Math.max(1, Math.floor(width)));
    if (count === peaks.length) return peaks;
    return Array.from({ length: count }, (_, index) => {
      const start = Math.floor(index * peaks.length / count);
      const end = Math.floor((index + 1) * peaks.length / count);
      let peak = 0;
      for (let sample = start; sample < end; sample++) peak = Math.max(peak, peaks[sample]);
      return peak;
    });
  }, [peaks, width]);
  if (bars.length === 0 || width <= 0) return null;

  const playedColor = color;
  const unplayedColor = 'hsl(var(--muted-foreground) / 0.4)';

  return (
    <div className="flex h-full items-center overflow-hidden" style={{ width }}>
      {bars.map((peak, i) => {
        const barH = Math.max(2, peak * height * 0.9);
        const ratio = i / bars.length;
        const isPlayed = ratio < playheadRatio;
        return (
          <div
            key={i}
            style={{
              height: barH,
              background: isPlayed ? playedColor : unplayedColor,
              borderRadius: 1,
              flex: '1 1 0',
            }}
          />
        );
      })}
    </div>
  );
}
