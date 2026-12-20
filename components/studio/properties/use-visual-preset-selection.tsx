import { useCallback, useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useStore } from '@/lib/store';
import { typographyOf } from '@/lib/saved-typography';
import { projectTitleStyle } from '@/lib/studio-fonts';
import { defaultTextStyle, defaultTitleStyle } from '@/lib/types';
import { preloadVisualBranding } from '@/lib/visual-branding';
import { getVisualPreset, settingsWithVisualPreset, type VisualPreset } from '@/lib/visual-presets';

export function useVisualPresetSelection() {
  const { currentProject, updateSettings } = useStore();
  const [pending, setPending] = useState<{ projectId: string; preset: VisualPreset; affectsTitleOrSize: boolean } | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const pendingPreset = pending && pending.projectId === currentProject?.id ? pending.preset : null;
  const cancelPreset = useCallback(() => setPending(null), []);

  const applyPreset = (preset: VisualPreset, changes: ReturnType<typeof settingsWithVisualPreset>) => {
    void preloadVisualBranding(preset.id);
    updateSettings(changes);
  };

  const selectPreset = (preset: VisualPreset, button: HTMLButtonElement) => {
    if (!currentProject) return;
    const { settings } = currentProject;
    const changes = settingsWithVisualPreset(settings, preset);
    if (changes.text && changes.titleStyle) {
      const currentPreset = getVisualPreset(settings.visualStyle);
      const baseText = { ...defaultTextStyle, ...currentPreset?.text };
      const baseTitle = { ...defaultTitleStyle, ...currentPreset?.title };
      const title = projectTitleStyle(settings);
      const replaced = (value: string | number, original: string | number, next: string | number) => value !== original && value !== next;
      const replacesTextFontOrColor = replaced(settings.text.fontFamily, baseText.fontFamily, changes.text.fontFamily)
        || replaced(settings.text.color.toLowerCase(), baseText.color.toLowerCase(), changes.text.color.toLowerCase());
      const affectsTitleOrSize = replaced(settings.text.fontSize, baseText.fontSize, changes.text.fontSize)
        || replaced(title.fontFamily, baseTitle.fontFamily, changes.titleStyle.fontFamily)
        || replaced(title.fontSize, baseTitle.fontSize, changes.titleStyle.fontSize)
        || replaced(title.color.toLowerCase(), baseTitle.color.toLowerCase(), changes.titleStyle.color.toLowerCase());

      if (replacesTextFontOrColor || affectsTitleOrSize) {
        trigger.current = button;
        setPending({ projectId: currentProject.id, preset, affectsTitleOrSize });
        return;
      }
    }
    applyPreset(preset, changes);
  };

  const confirmPreset = (keepTypography: boolean) => {
    if (!pendingPreset || !currentProject) return;
    const { settings } = currentProject;
    const changes = settingsWithVisualPreset(settings, pendingPreset);
    if (keepTypography && changes.text) {
      const { fontFamily, color, fontSize } = settings.text;
      changes.text = { ...changes.text, fontFamily, color, fontSize: pending?.affectsTitleOrSize ? fontSize : changes.text.fontSize };
      if (pending?.affectsTitleOrSize && changes.titleStyle) {
        changes.titleStyle = { ...changes.titleStyle, ...typographyOf(projectTitleStyle(settings)) };
      }
    }
    applyPreset(pendingPreset, changes);
  };

  const confirmation = (
    <AlertDialog open={Boolean(pendingPreset)} onOpenChange={open => { if (!open) cancelPreset(); }}>
      <AlertDialogContent className="w-[calc(100%_-_2rem)] rounded-lg" onCloseAutoFocus={event => {
        event.preventDefault();
        trigger.current?.focus();
      }}>
        <AlertDialogHeader>
          <AlertDialogTitle>{pending?.affectsTitleOrSize ? '¿Conservar el estilo de texto?' : '¿Conservar la fuente y el color de la letra?'}</AlertDialogTitle>
          <AlertDialogDescription>
            {pending?.affectsTitleOrSize
              ? `Puedes aplicar «${pendingPreset?.label}» conservando las fuentes, tamaños y colores de la letra y del título.`
              : `Puedes aplicar «${pendingPreset?.label}» con la fuente y el color actuales de la letra o usar los del estilo preparado.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2 sm:flex sm:justify-end">
          <AlertDialogCancel className="mt-0">Cancelar</AlertDialogCancel>
          <AlertDialogAction className="bg-secondary text-secondary-foreground hover:bg-secondary/80" onClick={() => confirmPreset(false)}>
            Usar los del estilo
          </AlertDialogAction>
            <AlertDialogAction onClick={() => confirmPreset(true)}>{pending?.affectsTitleOrSize ? 'Conservar estilo de texto' : 'Conservar fuente y color'}</AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { selectPreset, confirmation, pendingPreset, cancelPreset };
}
