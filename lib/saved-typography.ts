import { z } from 'zod';
import type { TextStyle } from './types';

const typographySchema = z.object({
  fontFamily: z.string().min(1),
  fontSize: z.number().finite(),
  color: z.string().min(1),
});

export const typographyNameLimit = 64;

const savedTypographySchema = z.object({
  name: z.string().trim().min(1).max(typographyNameLimit),
  text: typographySchema,
  titleStyle: typographySchema,
});

export type Typography = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'color'>;
export type SavedTypography = z.infer<typeof savedTypographySchema>;

export function typographyOf({ fontFamily, fontSize, color }: Typography): Typography {
  return { fontFamily, fontSize, color };
}

function storagePrefix(userId: string): string {
  return `sonceibe-studio-typography-v1:${encodeURIComponent(userId)}:`;
}

export function readSavedTypography(userId: string): SavedTypography[] {
  const prefix = storagePrefix(userId);
  const styles: SavedTypography[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const style = savedTypographySchema.safeParse(JSON.parse(raw));
      if (style.success) styles.push(style.data);
    } catch { /* A damaged entry does not hide the rest of the library. */ }
  }
  return styles.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function saveTypography(userId: string, value: SavedTypography): boolean {
  const style = savedTypographySchema.parse(value);
  const key = storagePrefix(userId) + style.name.normalize('NFC').toLocaleLowerCase('es');
  if (localStorage.getItem(key) !== null) return false;
  localStorage.setItem(key, JSON.stringify(style));
  return true;
}
