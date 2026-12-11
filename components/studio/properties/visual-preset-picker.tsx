'use client';

import { studioFontFamily } from '@/lib/studio-fonts';

import { Palette } from 'lucide-react';
import { useStore } from '@/lib/store';
import { collectionOrnaments, triquetraPath, trisquelAngles, trisquelArmPath } from '@/lib/celtic-motifs';
import { getVisualPreset, SONCEIBE_LOGO_URL, visualPresets, settingsWithVisualPreset } from '@/lib/visual-presets';
import { preloadVisualBranding } from '@/lib/visual-branding';
import { type VisualStyleId } from '@/lib/types';

export function ThemePreviewDecoration({ id, portrait = false }: { id: VisualStyleId; portrait?: boolean }) {
  if (id === 'bosque-da-triquetra' || id === 'pedra-do-trisquel') {
    const engraved = id === 'pedra-do-trisquel';
    const accent = getVisualPreset(id)?.accent;
    return (
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 100" aria-hidden="true" fill="none" stroke={accent}>
        <rect x="5" y="5" width="150" height="90" strokeOpacity=".65" />
        <rect x="7" y="7" width="146" height="86" strokeOpacity=".28" />
        {[13, 147].flatMap(x => [13, 87].map(y => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(.55)`} strokeWidth="1.25" strokeLinecap="round">
            {engraved ? <>
              <circle r="10" fill="#172328" />
              {trisquelAngles.map(angle => <path key={angle} d={trisquelArmPath} transform={`rotate(${angle})`} />)}
            </> : <>
              <path d={triquetraPath} />
              <circle r=".8" fill={accent} />
            </>}
          </g>
        )))}
      </svg>
    );
  }
  if (id === 'aurea' || id === 'escena' || id === 'galicia-gaita' || id === 'noite-estrelada') {
    const [width, height] = portrait ? [90, 120] : [160, 100];
    return (
      <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" fill="none" stroke={getVisualPreset(id)?.accent} strokeLinecap="round" strokeLinejoin="round">
        {id === 'noite-estrelada' && [
          [0.19, 0.1], [0.32, 0.14], [0.52, 0.08], [0.73, 0.12], [0.9, 0.23],
          [0.08, 0.72], [0.25, 0.86], [0.43, 0.92], [0.65, 0.85], [0.78, 0.91],
        ].map(([x, y]) => (
          <circle key={x} cx={x * width} cy={y * height} r=".55" fill="#dce7ff" stroke="none" opacity=".55" />
        ))}
        {collectionOrnaments(id, width, height).map(ornament => (
          <path
            key={`${ornament.x}-${ornament.y}-${ornament.rotation}-${ornament.path}`}
            d={ornament.path}
            transform={`translate(${ornament.x} ${ornament.y}) scale(${ornament.scaleX} ${ornament.scaleY}) rotate(${ornament.rotation ?? 0})`}
            strokeOpacity={ornament.opacity}
            strokeWidth={ornament.lineWidth}
          />
        ))}
      </svg>
    );
  }
  if (id === 'atlantico') {
    const color = visualPresets.find(preset => preset.id === id)!.accent;
    return <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke={color}>
      {[0,3,6].map(y => <g key={y} opacity={.6-y*.05}><path d={`M0 ${3+y} C50 ${14+y} 100 ${-4+y} 160 ${8+y}`} /><path d={`M0 ${97-y} C50 ${86-y} 100 ${104-y} 160 ${92-y}`} /></g>)}
    </svg>;
  }
  if (id === 'rustico-ramas') return <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
    <rect x="4" y="4" width="152" height="92" fill="none" stroke="#b69868" strokeOpacity=".3" />
    {[[8, 8, 1, 1], [152, 8, -1, 1], [8, 92, 1, -1], [152, 92, -1, -1]].map(([x, y, sx, sy], index) => <g key={index} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} fill="none" stroke="#b69868" strokeWidth="1.1" strokeLinecap="round">
      <path d="M0 1 Q20 -2 48 2 M1 0 Q-1 18 3 37 M10 1 l7 6 M23 1 l6 8 M35 1 l6 6 M1 10 l7 6 M2 23 l7 5" />
      <g fill="#94996a" stroke="none"><ellipse cx="18" cy="7" rx="4" ry="1.7" transform="rotate(35 18 7)" /><ellipse cx="30" cy="9" rx="4" ry="1.7" transform="rotate(35 30 9)" /><ellipse cx="9" cy="16" rx="3.5" ry="1.5" /><ellipse cx="10" cy="28" rx="3.5" ry="1.5" /></g>
    </g>)}
  </svg>;
  if (id === 'rock-galego') {
    return (
      <>
        <div className="absolute -left-4 -top-2 h-20 w-8 rotate-[24deg] bg-orange-400/15 blur-sm" />
        <div className="absolute -right-3 top-0 h-20 w-8 -rotate-[22deg] bg-orange-300/15 blur-sm" />
        <div className="absolute inset-2 border-2 border-zinc-900/90 shadow-[inset_0_0_0_1px_rgba(214,107,60,.7)]" />
        <div className="absolute left-3 top-3 h-1.5 w-1.5 rounded-full bg-zinc-300/80" />
        <div className="absolute right-3 top-3 h-1.5 w-1.5 rounded-full bg-zinc-300/80" />
      </>
    );
  }

  if (id === 'folk-atlantico') {
    return (
      <>
        <div className="absolute inset-x-3 top-3 h-4 rounded-[50%] border-t border-amber-100/50" />
        <div className="absolute inset-x-5 bottom-3 h-4 rounded-[50%] border-b border-amber-100/45" />
        <div className="absolute left-3 bottom-3 h-5 w-2 rotate-[-32deg] rounded-[70%_0_70%_0] bg-amber-100/35" />
        <div className="absolute right-3 top-3 h-4 w-2 rotate-[34deg] rounded-[70%_0_70%_0] bg-emerald-100/30" />
      </>
    );
  }

  if (id === 'ska-ceibe') {
    return (
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 100" aria-hidden="true">
        <rect x="5" y="5" width="150" height="90" fill="none" stroke="#b6946e" strokeOpacity=".42" />
        {['translate(8 8)', 'translate(152 92) rotate(180)'].map(transform => (
          <g key={transform} transform={transform}>
            {Array.from({ length: 6 }, (_, index) => (
              <rect key={index} x={index * 2} y={index % 2 * 2} width="2" height="2" fill="#b6946e" fillOpacity=".65" />
            ))}
            <path d="M0 6h17" stroke="#859162" strokeOpacity=".75" />
          </g>
        ))}
      </svg>
    );
  }

  if (id === 'taberna-galega') {
    return (
      <>
        <div className="absolute inset-1.5 border-[5px] border-amber-950/80 shadow-[inset_0_0_0_1px_rgba(214,160,82,.55)]" />
        <div className="absolute inset-x-3 top-1 flex justify-between">
          {Array.from({ length: 5 }).map((_, index) => (
            <span key={`bulb-${index}`} className="h-1.5 w-1.5 rounded-full bg-amber-300/85 shadow-[0_0_7px_rgba(251,191,36,.8)]" />
          ))}
        </div>
        <div className="absolute left-2 top-1/2 h-px w-8 bg-amber-200/20" />
        <div className="absolute right-2 top-1/2 h-px w-8 bg-amber-200/20" />
      </>
    );
  }

  if (id === 'papel-e-tinta') return <div className="absolute inset-3 border-[3px] border-double border-amber-950/50" />;
  return null;
}

export function VisualPresetPicker() {
  const {
    currentProject,
    updateSettings,
  } = useStore();

  if (!currentProject) return null;

  const activeStyle = currentProject.settings.visualStyle ?? 'default';

  const applyPreset = async (presetId: Exclude<VisualStyleId, 'default'>) => {
    const preset = visualPresets.find((item) => item.id === presetId);
    if (!preset) return;

    await preloadVisualBranding(preset.id);
    updateSettings(settingsWithVisualPreset(currentProject.settings, preset));
  };

  return (
    <section className="mb-5 rounded-xl border border-border bg-card/40 p-3">
      <div className="mb-3 flex items-start gap-2">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
          <Palette className="h-3.5 w-3.5" />
        </div>
        <div>
          <div className="text-xs font-semibold">Estilos preparados</div>
          <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">
            Con vídeo: marco y logotipo opcional, sin tapar la grabación. Con fotos o fondos: también se aplica el diseño del estilo.
          </p>
        </div>
      </div>

      <label className="mb-3 flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" checked={!!currentProject.settings.showSonCeibeBranding} onChange={event => updateSettings({ showSonCeibeBranding: event.target.checked })} />Mostrar logotipo de Son Ceibe</label>
      {getVisualPreset(activeStyle) && (
        <label className="mb-3 flex min-h-11 items-center gap-2 text-xs">
          <input type="checkbox" checked={currentProject.settings.animateStyleBackground === true} onChange={event => updateSettings({ animateStyleBackground: event.target.checked })} />
          Animar fondo del estilo
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        {visualPresets.map((preset) => {
          const active = activeStyle === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => void applyPreset(preset.id)}
              className={`overflow-hidden rounded-lg border text-left transition-all ${
                active ? 'border-primary ring-1 ring-primary/40' : 'border-border hover:border-primary/50'
              }`}
              title={preset.description}
              aria-pressed={active}
            >
              <div
                className="relative aspect-[16/10] overflow-hidden"
                style={{ background: `linear-gradient(145deg, ${preset.previewFrom}, ${preset.previewTo})` }}
              >
                {preset.id !== 'aurea' && preset.id !== 'escena' && preset.id !== 'galicia-gaita' && preset.id !== 'noite-estrelada' && (
                  <div
                    className="absolute inset-1.5 rounded border"
                    style={{ borderColor: `${preset.accent}99`, boxShadow: `inset 0 0 12px ${preset.accent}22` }}
                  />
                )}
                <ThemePreviewDecoration id={preset.id} />
                {currentProject.settings.showSonCeibeBranding && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={SONCEIBE_LOGO_URL}
                    alt=""
                    className={`absolute bottom-2 h-8 w-8 rounded-full object-cover shadow-lg ${preset.id === 'galicia-gaita' || preset.id === 'noite-estrelada' ? 'left-1/2 -translate-x-1/2' : 'right-2'}`}
                  />
                )}
                <div className="absolute inset-x-2 top-[42%] truncate text-center text-[9px] font-bold drop-shadow-sm" style={{ color: preset.text.color, fontFamily: studioFontFamily(preset.text.fontFamily || 'sans-serif') }}>
                  {preset.label}
                </div>
              </div>
              <div className="px-2 py-1.5">
                <div className="truncate text-[11px] font-medium">{preset.label}</div>
                <div className="mt-0.5 line-clamp-2 text-[9px] leading-3 text-muted-foreground">
                  {preset.description}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
