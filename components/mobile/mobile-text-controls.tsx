'use client';
import { fontOptions } from '@/lib/mock-data';
import { useStore } from '@/lib/store';
import { projectTitleStyle } from '@/lib/studio-fonts';

function FontPicker({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block space-y-2 text-sm">
      {label}
      <select aria-label={label} value={value} onChange={event => onChange(event.target.value)} className="block min-h-11 w-full rounded border border-border bg-background p-2 text-base">
        {fontOptions.map(font => <option key={font.value} value={font.value}>{font.label}</option>)}
      </select>
    </label>
  );
}

export function MobileTextControls() {
  const { currentProject, updateText, updateSettings } = useStore();
  if (!currentProject) return null;
  const { text, showTitle } = currentProject.settings;
  const titleStyle = projectTitleStyle(currentProject.settings);
  const updateTitle = (patch: Partial<typeof titleStyle>) => updateSettings({ titleStyle: { ...titleStyle, ...patch } });
  return <section aria-label="Ajustes sencillos del texto" className="space-y-4 rounded-xl border border-border bg-card p-4">
    <h2 className="text-sm font-semibold">Texto y título</h2>
    <label className="block space-y-2 text-sm">Tamaño de la letra · {text.fontSize}<input aria-label="Tamaño de la letra" type="range" min={16} max={200} step={1} value={text.fontSize} onChange={e => updateText({ fontSize: Number(e.target.value) })} className="block min-h-11 w-full accent-primary" /></label>
    <label className="flex min-h-11 items-center justify-between gap-3 text-sm">Color de la letra<input aria-label="Color de la letra" type="color" value={/^#[0-9a-f]{6}$/i.test(text.color) ? text.color : '#ffffff'} onChange={e => updateText({ color: e.target.value })} className="h-11 w-16 rounded border border-border bg-background p-1" /></label>
    <label className="block space-y-2 text-sm">Posición de la letra<select aria-label="Posición de la letra" value={text.position} onChange={e => updateText({ position: e.target.value as 'top' | 'center' | 'bottom' })} className="block min-h-11 w-full rounded border border-border bg-background p-2 text-base"><option value="top">Arriba</option><option value="center">Centro</option><option value="bottom">Abajo</option></select></label>
    <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={showTitle !== false} onChange={e => updateSettings({ showTitle: e.target.checked })} className="h-5 w-5 accent-primary" />Mostrar título de la canción</label>
    <details className="rounded-lg border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">Fuente y diseño del título</summary>
      <div className="mt-4 space-y-3">
        <FontPicker label="Fuente de la letra" value={text.fontFamily} onChange={fontFamily => updateText({ fontFamily })} />
        <FontPicker label="Fuente del título" value={titleStyle.fontFamily} onChange={fontFamily => updateTitle({ fontFamily })} />
        <label className="block space-y-2 text-sm">Tamaño del título · {titleStyle.fontSize}<input aria-label="Tamaño del título" type="range" min={36} max={180} step={1} value={titleStyle.fontSize} onChange={e => updateTitle({ fontSize: Number(e.target.value) })} className="block min-h-11 w-full accent-primary" /></label>
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm">Color del título<input type="color" value={/^#[0-9a-f]{6}$/i.test(titleStyle.color) ? titleStyle.color : '#ffffff'} onChange={e => updateTitle({ color: e.target.value })} className="h-11 w-16 rounded border border-border bg-background p-1" /></label>
      </div>
    </details>
    <p className="text-xs leading-5 text-muted-foreground">Comprueba el resultado con Ver proyecto. Se guarda y se aplica al vídeo exportado. Si eliges otro estilo preparado, revisa de nuevo estos ajustes.</p>
  </section>;
}
