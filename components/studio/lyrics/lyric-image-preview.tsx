'use client';

import { useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { useAudioEngineContext } from '@/lib/audio-engine-context';
import { sanitizeRenderSettings } from '@/lib/render-safety';
import type { BackgroundImageClip, ProjectSettings } from '@/lib/types';
import { VIDEO_PROFILES, settingsForVideoTarget, videoTargetFromOrientation } from '@/lib/video-profiles';
import { preloadStudioFonts } from '@/lib/studio-fonts';
import { preloadVisualBranding } from '@/lib/visual-branding';
import { preloadBackgroundImage, renderFrame } from '../preview/canvas-renderer';

export function LyricImagePreview({ settings, clip, onStop }: {
  settings: ProjectSettings;
  clip: BackgroundImageClip;
  onStop: () => void;
}) {
  const { audioEl, videoEl, pause, seek } = useAudioEngineContext();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = videoTargetFromOrientation(settings.exportConfig.orientation);
  const { width, height } = VIDEO_PROFILES[target];
  const previewSettings = useMemo(() => sanitizeRenderSettings(settingsForVideoTarget({
    ...settings,
    background: { ...settings.background, photoClips: [clip] },
  }, target)), [settings, clip, target]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!audioEl || !canvas || !ctx) return;
    let frameId = 0;
    let stopped = false;

    function stop() {
      if (stopped) return;
      stopped = true;
      onStop();
    }

    function checkEnd() {
      if (!audioEl || stopped || audioEl.currentTime < clip.end) return;
      pause();
      seek(clip.end);
      stop();
    }

    function draw() {
      if (!audioEl || !canvas || !ctx || stopped) return;
      checkEnd();
      if (stopped) return;
      renderFrame(ctx, canvas.width, canvas.height, previewSettings, Math.max(clip.start, audioEl.currentTime), videoEl);
      frameId = requestAnimationFrame(draw);
    }

    void preloadBackgroundImage(clip.url);
    void preloadVisualBranding(previewSettings.visualStyle, previewSettings.showSonCeibeBranding);
    void preloadStudioFonts(previewSettings);
    audioEl.addEventListener('timeupdate', checkEnd);
    audioEl.addEventListener('pause', stop);
    audioEl.addEventListener('ended', stop);
    seek(clip.start);
    void audioEl.play().catch(() => {
      if (stopped) return;
      toast.error('No se pudo reproducir este tramo.');
      stop();
    });
    frameId = requestAnimationFrame(draw);

    return () => {
      stopped = true;
      cancelAnimationFrame(frameId);
      audioEl.removeEventListener('timeupdate', checkEnd);
      audioEl.removeEventListener('pause', stop);
      audioEl.removeEventListener('ended', stop);
      pause();
    };
  }, [audioEl, videoEl, pause, seek, clip, previewSettings, onStop]);

  return <canvas ref={canvasRef} width={width / 2} height={height / 2}
    aria-label="Vista previa del tramo"
    className="mx-auto block h-auto max-h-80 max-w-full rounded-lg bg-black object-contain" />;
}
