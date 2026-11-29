type SplitHandler = () => Promise<void>;

let activeSplitHandler: SplitHandler | null = null;

export function registerSplitAtCursorHandler(handler: SplitHandler | null): void {
  activeSplitHandler = handler;
}

export async function triggerSplitAtCursor(): Promise<void> {
  if (activeSplitHandler) {
    await activeSplitHandler();
  }
}
