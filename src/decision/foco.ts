// #ai-dlc-gov
// Foco atrapado en un panel modal (BR9.4, F11): al abrir va al primer elemento enfocable, Tab y Shift+Tab giran
// dentro del panel y Escape lo cierra. Devolver el foco al cerrar es de quien abrió el panel.
import { type KeyboardEvent, type RefObject, useCallback, useEffect } from 'react';

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function enfocables(contenedor: HTMLElement): HTMLElement[] {
  return [...contenedor.querySelectorAll<HTMLElement>(ENFOCABLES)];
}

export function useFocoAtrapado(
  contenedor: RefObject<HTMLElement | null>,
  onEscape: () => void,
): (evento: KeyboardEvent<HTMLElement>) => void {
  useEffect(() => {
    const raiz = contenedor.current;
    if (raiz && !raiz.contains(document.activeElement)) (enfocables(raiz)[0] ?? raiz).focus();
  }, [contenedor]);

  return useCallback(
    (evento: KeyboardEvent<HTMLElement>) => {
      const raiz = evento.currentTarget;
      if (evento.key === 'Escape') {
        evento.preventDefault();
        evento.stopPropagation();
        onEscape();
        return;
      }
      if (evento.key !== 'Tab') return;
      const lista = enfocables(raiz);
      if (lista.length === 0) {
        evento.preventDefault();
        return;
      }
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      const actual = document.activeElement;
      if (evento.shiftKey && (actual === primero || !raiz.contains(actual))) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && (actual === ultimo || !raiz.contains(actual))) {
        evento.preventDefault();
        primero.focus();
      }
    },
    [onEscape],
  );
}
