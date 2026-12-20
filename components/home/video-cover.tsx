import { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import { releaseVideo } from '@/lib/source-video';

export function VideoCover({ read }: { read: () => Promise<File | null> }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasCover, setHasCover] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    setHasCover(false);
    let active = true;
    let video: HTMLVideoElement | undefined;
    let url: string | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const release = () => {
      clearTimeout(timeout);
      if (video) {
        video.onloadeddata = null;
        video.onerror = null;
        releaseVideo(video);
        video = undefined;
      }
      if (url) {
        URL.revokeObjectURL(url);
        url = undefined;
      }
    };

    const loadCover = async () => {
      try {
        const file = await read();
        if (!active || !file) return;

        const source = document.createElement('video');
        video = source;
        source.preload = 'auto';
        source.muted = true;
        source.playsInline = true;
        source.onerror = release;
        source.onloadeddata = () => {
          try {
            const { videoWidth, videoHeight } = source;
            const context = canvas.getContext('2d');
            if (!videoWidth || !videoHeight || !context) return;
            const scale = 240 / Math.max(videoWidth, videoHeight);
            canvas.width = Math.max(1, Math.round(videoWidth * scale));
            canvas.height = Math.max(1, Math.round(videoHeight * scale));
            context.drawImage(source, 0, 0, canvas.width, canvas.height);
            setHasCover(true);
          } finally {
            release();
          }
        };
        timeout = setTimeout(release, 12000);
        url = URL.createObjectURL(file);
        source.src = url;
      } catch {
        release();
      }
    };

    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void loadCover();
    });
    observer.observe(container);

    return () => {
      active = false;
      observer.disconnect();
      release();
    };
  }, [read]);

  return (
    <div ref={containerRef} aria-hidden="true" className="relative grid aspect-video w-24 shrink-0 place-items-center overflow-hidden rounded-md bg-muted sm:w-28">
      {!hasCover && <Film className="h-5 w-5 text-muted-foreground" />}
      <canvas ref={canvasRef} hidden={!hasCover} className="absolute inset-0 h-full w-full object-contain" />
    </div>
  );
}
