import { defaultTitleStyle, type ProjectSettings } from './types';
import { getVisualPreset } from './visual-presets';

const bundledFonts = new Set(['Comic Sans MS', 'Comic Neue', 'IM Fell English', 'Uncial Antiqua']);

export function studioFontFamily(family: string): string {
  return family === 'Comic Sans MS' ? '"Comic Sans MS", "Comic Neue"' : family;
}

export function projectTitleStyle(settings: ProjectSettings) {
  return {
    ...defaultTitleStyle,
    ...getVisualPreset(settings.visualStyle)?.title,
    ...settings.titleStyle,
  };
}

export async function preloadStudioFonts(settings: ProjectSettings): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;

  const title = projectTitleStyle(settings);
  const fonts = [
    { family: settings.text.fontFamily, weight: settings.text.fontWeight, style: 'normal' },
    { family: title.fontFamily, weight: title.fontWeight, style: title.fontStyle },
  ];
  await Promise.allSettled(fonts.filter(({ family }) => bundledFonts.has(family)).map(({ family, weight, style }) =>
    document.fonts.load(`${style} ${weight} 48px ${studioFontFamily(family)}`)
  ));
}
