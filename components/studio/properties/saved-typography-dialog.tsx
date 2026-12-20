'use client';

import { useId, useState, type FormEvent } from 'react';
import { Bookmark } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { readSavedTypography, saveTypography, typographyNameLimit, typographyOf, type SavedTypography } from '@/lib/saved-typography';
import { useStore } from '@/lib/store';
import { projectTitleStyle } from '@/lib/studio-fonts';
import { useStudioUserId } from '@/lib/studio-user-context';

export function SavedTypographyDialog() {
  const { currentProject, updateSettings } = useStore();
  const userId = useStudioUserId();
  const nameInput = useId();
  const [open, setOpen] = useState(false);
  const [styles, setStyles] = useState<SavedTypography[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  if (!currentProject) return null;
  const { settings } = currentProject;

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setName('');
    setError('');
    try {
      setStyles(readSavedTypography(userId));
    } catch {
      setStyles([]);
      setError('No se pudieron leer los estilos guardados en este dispositivo.');
    }
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      const saved = saveTypography(userId, {
        name: trimmed,
        text: typographyOf(settings.text),
        titleStyle: typographyOf(projectTitleStyle(settings)),
      });
      if (!saved) {
        setError('Ya hay un estilo con ese nombre. Elige otro nombre.');
        return;
      }
      setStyles(readSavedTypography(userId));
      setName('');
      setError('');
      toast.success(`Estilo «${trimmed}» guardado`);
    } catch {
      setError('No se pudo guardar el estilo en este dispositivo.');
    }
  };

  const apply = (style: SavedTypography) => {
    updateSettings({
      text: { ...settings.text, ...style.text },
      titleStyle: { ...projectTitleStyle(settings), ...style.titleStyle },
    });
    changeOpen(false);
    toast.success(`Estilo «${style.name}» aplicado`);
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="w-full gap-2"><Bookmark className="h-4 w-4" />Mis estilos de texto</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-lg">
        <DialogHeader>
          <DialogTitle>Mis estilos de texto</DialogTitle>
          <DialogDescription>Guarda la fuente, el tamaño y el color de la letra y del título para reutilizarlos en otras canciones desde este navegador o aplicación.</DialogDescription>
        </DialogHeader>
        {styles.length > 0 && (
          <ul aria-label="Estilos de texto guardados" className="divide-y overflow-hidden rounded-lg border">
            {styles.map(style => (
              <li key={style.name} className="flex items-center justify-between gap-3 p-3">
                <span className="min-w-0 break-words text-sm font-medium">{style.name}</span>
                <Button type="button" variant="secondary" size="sm" aria-label={`Aplicar ${style.name}`} onClick={() => apply(style)}>Aplicar</Button>
              </li>
            ))}
          </ul>
        )}
        <form className="space-y-2" onSubmit={save}>
          <label htmlFor={nameInput} className="text-sm font-medium">Nombre del estilo</label>
          <Input id={nameInput} value={name} onChange={event => { setName(event.target.value); setError(''); }} maxLength={typographyNameLimit} required />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={!name.trim()}>Guardar estilo actual</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
