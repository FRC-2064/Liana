import type { NtRepository } from '$lib/nt/repository.svelte';

type Owner = { pointer: number } | { key: string };

/** Share one owner across both directions of an adjustment. */
export function createHold() {
  let current: (() => void) | undefined;

  function stop() {
    current?.();
  }

  function handlers(
    repository: () => NtRepository,
    start: () => () => void,
    keyboardStep?: () => void
  ) {
    function begin(button: HTMLButtonElement, owner: Owner) {
      const repo = repository();
      if (current || button.disabled || !repo.isConnected || repo.session.aborted) return;
      const { session } = repo;
      const listeners = new AbortController();
      const options = { signal: listeners.signal, capture: true };
      const releasePointer = (event: PointerEvent) => {
        if ('pointer' in owner && event.pointerId === owner.pointer) stop();
      };
      if ('pointer' in owner) {
        try {
          button.setPointerCapture(owner.pointer);
        } catch {
          // The contact may have ended before capture was granted.
          return;
        }
        window.addEventListener('pointerup', releasePointer, options);
        window.addEventListener('pointercancel', releasePointer, options);
        button.addEventListener('lostpointercapture', releasePointer, options);
      } else {
        button.addEventListener('blur', stop, options);
        window.addEventListener('keyup', (event) => {
          if (event.key === owner.key) stop();
        }, options);
      }
      window.addEventListener('blur', stop, { signal: listeners.signal });
      window.addEventListener('pagehide', stop, options);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
      }, options);
      session.addEventListener('abort', stop, options);
      const finish = start();
      current = () => {
        current = undefined;
        listeners.abort();
        finish();
        if ('pointer' in owner && button.hasPointerCapture(owner.pointer)) {
          button.releasePointerCapture(owner.pointer);
        }
      };
    }

    return {
      onpointerdown(event: PointerEvent) {
        if (event.button === 0) begin(event.currentTarget as HTMLButtonElement, { pointer: event.pointerId });
      },
      onkeydown(event: KeyboardEvent) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (current || !repository().isConnected) return;
        if (keyboardStep) keyboardStep();
        else if (!event.repeat) begin(event.currentTarget as HTMLButtonElement, { key: event.key });
      },
      oncontextmenu(event: Event) {
        event.preventDefault();
      }
    };
  }

  return { handlers, stop };
}
