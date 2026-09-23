export interface DiceSpinAnimationOptions {
  durationMs: number;
  tickIntervalMs: number;
  onTick: () => void;
  onSettle: () => void;
}

export function runDiceSpinAnimation({ durationMs, tickIntervalMs, onTick, onSettle }: DiceSpinAnimationOptions): () => void {
  const startTime = Date.now();

  const intervalId = setInterval(() => {
    if (Date.now() - startTime >= durationMs) {
      clearInterval(intervalId);
      onSettle();
      return;
    }
    onTick();
  }, tickIntervalMs);

  return () => clearInterval(intervalId);
}
