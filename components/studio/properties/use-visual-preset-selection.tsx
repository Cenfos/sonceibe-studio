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
import { defaultTextStyle } from '@/lib/types';
import { preloadVisualBranding } from '@/lib/visual-branding';
import { getVisualPreset, settingsWithVisualPreset, type VisualPreset } from '@/lib/visual-presets';

export function useVisualPresetSelection() {
  const { currentProject, updateSettings } = useStore();
  const [pending, setPending] = useState<{ projectId: string; preset: VisualPreset } | null>(null);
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
    if (changes.text) {
      const { fontFamily, color } = settings.text;
      const presetText = getVisualPreset(settings.visualStyle)?.text;
      const replacesFont = fontFamily !== (presetText?.fontFamily ?? defaultTextStyle.fontFamily)
        && fontFamily !== changes.text.fontFamily;
      const currentColor = color.toLowerCase();
      const replacesColor = currentColor !== (presetText?.color ?? defaultTextStyle.color).toLowerCase()
        && currentColor !== changes.text.color.toLowerCase();

      if (replacesFont || replacesColor) {
        trigger.current = button;
        setPending({ projectId: currentProject.id, preset });
        return;
      }
    }
    applyPreset(preset, changes);
  };

  const confirmPreset = (keepFontAndColor: boolean) => {
    if (!pendingPreset || !currentProject) return;
    const { settings } = currentProject;
    const changes = settingsWithVisualPreset(settings, pendingPreset);
    if (keepFontAndColor && changes.text) {
      const { fontFamily, color } = settings.text;
      changes.text = { ...changes.text, fontFamily, color };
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
          <AlertDialogTitle>¿Conservar la fuente y el color de la letra?</AlertDialogTitle>
          <AlertDialogDescription>
            Puedes aplicar «{pendingPreset?.label}» con la fuente y el color actuales de la letra o usar los del estilo preparado.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2 sm:flex sm:justify-end">
          <AlertDialogCancel className="mt-0">Cancelar</AlertDialogCancel>
          <AlertDialogAction className="bg-secondary text-secondary-foreground hover:bg-secondary/80" onClick={() => confirmPreset(false)}>
            Usar los del estilo
          </AlertDialogAction>
          <AlertDialogAction onClick={() => confirmPreset(true)}>Conservar fuente y color</AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { selectPreset, confirmation, pendingPreset, cancelPreset };
}
