function createTrigger<Args extends unknown[] = []>() {
  let handler: ((...args: Args) => void) | null = null;
  return {
    register(fn: (...args: Args) => void): () => void {
      handler = fn;
      return () => {
        if (handler === fn) handler = null;
      };
    },
    invoke(...args: Args): void {
      handler?.(...args);
    },
  };
}

export const statsOverlayTrigger = createTrigger();
export const optionsViewTrigger = createTrigger();
export const graphFitViewTrigger = createTrigger();
export const graphFocusNodeTrigger = createTrigger<[nodeId: number]>();
