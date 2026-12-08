'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useStore } from '@/lib/store';
import { TextTab } from './text-tab';
import { FormatSection, StyleSection } from './design-sections';
import { AnimationTab } from './animation-tab';
import { EffectsTab } from './effects-tab';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Type, Image, Palette, Sparkles, Wand2, FileText, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { EditingScope } from '../editing-scope';
import { CreationGuide } from '../creation-guide';
import { ReelControls } from '../reel-controls';
import { SidebarRail } from '../sidebar-rail';

const tabMeta = [
  { id: 'text', label: 'Texto', icon: Type },
  { id: 'background', label: 'Formato y fotos', icon: Image },
  { id: 'style', label: 'Estilos preparados', icon: Palette },
  { id: 'animation', label: 'Animación', icon: Sparkles },
  { id: 'effects', label: 'Efectos', icon: Wand2 },
] as const;

interface PropertiesPanelProps {
  onTabSelected?: (tab: 'text' | 'background' | 'style' | 'animation' | 'effects' | 'lyrics') => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function PropertiesPanel({ mobileOpen = false, onMobileClose, onTabSelected }: PropertiesPanelProps) {
  const { activeTab, setTab, currentProject } = useStore();
  const [width, setWidth] = useState(576);
  const [maxWidth, setMaxWidth] = useState(960);
  const [guided, setGuided] = useState(true);
  const [guideStep, setGuideStep] = useState(0);
  const previousTab = useRef(activeTab);
  useEffect(() => { if (previousTab.current !== activeTab) setGuided(false); previousTab.current = activeTab; }, [activeTab]);
  const selectTool: NonNullable<PropertiesPanelProps['onTabSelected']> = tab => { setGuided(false); onTabSelected?.(tab); };
  const openGuide = (step?: number) => {
    previousTab.current = 'text';
    setTab('text');
    setGuided(true);
    if (typeof step === 'number') setGuideStep(step);
  };
  useEffect(() => {
    const openReelGuide = () => {
      previousTab.current = 'text';
      setTab('text'); setGuided(true); setGuideStep(1);
    };
    window.addEventListener('sonceibe:reel-guide', openReelGuide);
    return () => window.removeEventListener('sonceibe:reel-guide', openReelGuide);
  }, [setTab]);
  const drag = useRef<{ x: number; width: number } | null>(null);
  useEffect(() => {
    const maximum = () => Math.max(288, window.innerWidth - 480);
    const updateMaximum = () => { setMaxWidth(maximum()); setWidth(current => Math.min(current, maximum())); };
    try { const saved = Number(localStorage.getItem('sonceibe-panel-width')); if (saved >= 288 && saved <= 1200) setWidth(Math.min(saved, maximum())); } catch {}
    updateMaximum();
    window.addEventListener('resize', updateMaximum);
    return () => window.removeEventListener('resize', updateMaximum);
  }, []);
  const resize = (value: number) => {
    const next = Math.round(Math.max(288, Math.min(value, window.innerWidth - 480)));
    setWidth(next);
    try { localStorage.setItem('sonceibe-panel-width', String(next)); } catch {}
  };
  const resizeHandle = <div role="separator" aria-label="Ajustar anchura del panel" aria-orientation="vertical" aria-valuemin={288} aria-valuemax={maxWidth} aria-valuenow={width} tabIndex={0}
    className="studio-panel-resizer absolute -left-1.5 inset-y-0 z-20 w-3 cursor-col-resize touch-none bg-transparent hover:bg-primary/25 focus:bg-primary/25"
    title="Arrastra para ajustar el panel. Flechas para ajustar; doble clic para ampliar."
    onDoubleClick={() => resize(width < 570 ? 576 : 288)}
    onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); resize(width + (e.key === 'ArrowLeft' ? 32 : -32)); } }}
    onPointerDown={e => { e.currentTarget.focus(); drag.current = { x: e.clientX, width: e.currentTarget.parentElement?.getBoundingClientRect().width ?? width }; e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault(); }}
    onPointerMove={e => { if (drag.current) resize(drag.current.width + drag.current.x - e.clientX); }}
    onPointerUp={e => { drag.current = null; if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); }}
    onPointerCancel={() => { drag.current = null; }}
  ><span className="absolute left-1 top-1/2 h-10 w-1 rounded bg-muted-foreground/40" /></div>;
  const panelStyle = { '--studio-panel-width': width + 'px' } as CSSProperties;

  if (activeTab === 'lyrics') {
    return (
      <aside
        style={panelStyle}
        className={cn(
          'studio-properties-panel studio-adjustable-panel relative shrink-0 border-l border-border bg-card/30 flex flex-col',
          mobileOpen && 'studio-mobile-open'
        )}
      >
        {resizeHandle}
        <EditingScope onOpenGuide={openGuide} guideOpen={false} />
        <SidebarRail onTabSelected={selectTool} />
        <div className="h-10 flex items-center justify-between px-4 border-b border-border">
          <span className="text-sm font-medium flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Editor de Letra
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="studio-mobile-panel-close hidden h-7 w-7"
            onClick={onMobileClose}
            aria-label="Cerrar panel"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-auto p-6">
          <div className="mb-4 space-y-3 rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">Usa la letra sincronizada para elegir cuándo aparece cada imagen.</p>
            <Button className="w-full gap-2" onClick={() => { setTab('background'); selectTool('background'); }}>
              <Image className="h-4 w-4" /> Asignar imágenes a versos
            </Button>
          </div>
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-4">
            <p className="text-sm font-semibold">Continúa con tu vídeo, paso a paso</p>
            <p className="text-sm text-muted-foreground">El editor de letra se muestra en el centro. Cuando termines, vuelve a la guía para añadir fotos, elegir un estilo y exportar el vídeo. Tus cambios se conservan.</p>
            <Button className="w-full" onClick={() => openGuide()}>Continuar con la guía paso a paso</Button>
            <p className="text-xs text-muted-foreground">También puedes usar las herramientas de arriba para seguir con la edición manual.</p>
          </div>
        </div>
      </aside>
    );
  }

  const meta = tabMeta.find((t) => t.id === activeTab) ?? tabMeta[0];
  const Icon = meta.icon;

  return (
    <aside
        style={panelStyle}
      className={cn(
        'studio-properties-panel studio-adjustable-panel relative shrink-0 border-l border-border bg-card/30 flex flex-col',
        mobileOpen && 'studio-mobile-open'
      )}
    >
      {resizeHandle}
        <EditingScope onOpenGuide={openGuide} guideOpen={guided} />
        <SidebarRail onTabSelected={selectTool} />
      <div className="h-10 flex items-center justify-between gap-2 px-4 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="h-4 w-4 text-primary shrink-0" />
          <span className="text-sm font-medium truncate">{meta.label}</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="studio-mobile-panel-close hidden h-7 w-7 shrink-0"
          onClick={onMobileClose}
          aria-label="Cerrar panel"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4">
          {currentProject?.settings.reel && currentProject.settings.editingTarget !== 'full' && <div className="mb-3 text-xs text-muted-foreground">Editando el Reel. Ajusta el corte y la portada en Fragmento, y sus frases en Letra. Los ajustes visuales se comparten con el proyecto.</div>}
          <CreationGuide guided={guided} onGuidedChange={setGuided} step={guideStep} onStepChange={setGuideStep} />
          {!guided && <>
            {currentProject?.settings.reel && currentProject.settings.editingTarget !== 'full' && <ReelControls />}
            {activeTab === 'text' && <TextTab />}
            {activeTab === 'background' && <FormatSection />}
            {activeTab === 'style' && <StyleSection />}
            {activeTab === 'animation' && <AnimationTab />}
            {activeTab === 'effects' && <EffectsTab />}
          </>}
        </div>
      </ScrollArea>
    </aside>
  );
}
