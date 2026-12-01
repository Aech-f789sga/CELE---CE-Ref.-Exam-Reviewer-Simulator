export type NotebookEngine = 'v1' | 'v2';

export const SLATE_URL = '/assets/aistudio/InkPad_v3_11828e86.html';

const ENGINE_STORAGE_KEY = 'ce_board_notebook_engine_v1';

export function engineLabel(engine: NotebookEngine): string {
  return engine === 'v2' ? 'SLATE (V2)' : 'Inkpad (V1)';
}

export function loadEngine(): NotebookEngine {
  try {
    const saved = localStorage.getItem(ENGINE_STORAGE_KEY);
    return saved === 'v2' ? 'v2' : 'v1';
  } catch {
    return 'v1';
  }
}

export function saveEngine(engine: NotebookEngine): void {
  try {
    localStorage.setItem(ENGINE_STORAGE_KEY, engine);
  } catch {
    // ignore storage failures
  }
}
