import { ExamMonth, SubjectArea } from '../types/exam';

export interface ScratchpadMetadata {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  type: 'exam_session' | 'standalone';
  paperTexture: 'blueprint' | 'grid' | 'lined' | 'blank';
  paperBgColor: string;
  dpi: number;
  notesText: string;
  totalPages: number;
  sessionKey?: string;
  thumbnail?: string;
  subject?: SubjectArea;
  year?: number;
  month?: ExamMonth;
  attemptId?: string;
  score?: number;
  totalQuestions?: number;
  ratingPercentage?: number;
}

export interface ScratchpadBundle {
  version: number;
  exportedAt: string;
  metadata: ScratchpadMetadata;
  canvases: Record<string, string>;
}

const SCRATCHPAD_META_KEY = 'ce_board_scratchpad_records_v1';
const IDB_NAME = 'ce_board_scratchpad_idb';
const IDB_STORE = 'canvases';

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbSaveCanvas(key: string, dataUrl: string): Promise<void> {
  const db = await openIdb();
  if (!db) {
    try {
      localStorage.setItem(key, dataUrl);
    } catch {
      // ignore quota
    }
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function idbLoadCanvas(key: string): Promise<string | null> {
  const db = await openIdb();
  if (db) {
    const val = await new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (val) return val;
  }
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function idbDeleteCanvas(key: string): Promise<void> {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readRecords(): ScratchpadMetadata[] {
  try {
    const raw = localStorage.getItem(SCRATCHPAD_META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScratchpadMetadata[]) : [];
  } catch {
    return [];
  }
}

function writeRecords(records: ScratchpadMetadata[]): void {
  try {
    localStorage.setItem(SCRATCHPAD_META_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

export function getAllScratchpads(): ScratchpadMetadata[] {
  return readRecords().sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function createStandaloneScratchpad(title?: string): ScratchpadMetadata {
  const now = new Date().toISOString();
  const id = `pad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const pad: ScratchpadMetadata = {
    id,
    title: title || `Engineering Rough Sheet (${new Date().toLocaleDateString()})`,
    createdAt: now,
    updatedAt: now,
    type: 'standalone',
    paperTexture: 'blueprint',
    paperBgColor: '#06131c',
    dpi: 600,
    notesText: '',
    totalPages: 5,
    sessionKey: `scratchpad_${id}_`,
  };
  writeRecords([pad, ...readRecords()]);
  return pad;
}

export async function syncExamScratchpadRecord(args: {
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  storageKeyPrefix: string;
  attemptId?: string;
  score?: number;
  totalQuestions?: number;
  ratingPercentage?: number;
}): Promise<ScratchpadMetadata> {
  const id = args.storageKeyPrefix.replace(/_+$/, '');
  const now = new Date().toISOString();
  const records = readRecords();
  const idx = records.findIndex((r) => r.id === id);
  const existing = idx >= 0 ? records[idx] : undefined;

  const thumbnail =
    (await idbLoadCanvas(`${args.storageKeyPrefix}ce_scratchpad_canvas_page_1`)) ||
    existing?.thumbnail;

  const next: ScratchpadMetadata = {
    id,
    title: existing?.title || `${args.subject} ${args.month} ${args.year} Rough Sheets`,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    type: 'exam_session',
    paperTexture: existing?.paperTexture || 'blueprint',
    paperBgColor: existing?.paperBgColor || '#06131c',
    dpi: existing?.dpi || 600,
    notesText: existing?.notesText || '',
    totalPages: existing?.totalPages || 5,
    sessionKey: args.storageKeyPrefix,
    subject: args.subject,
    year: args.year,
    month: args.month,
    thumbnail,
    attemptId: args.attemptId ?? existing?.attemptId,
    score: args.score ?? existing?.score,
    totalQuestions: args.totalQuestions ?? existing?.totalQuestions,
    ratingPercentage: args.ratingPercentage ?? existing?.ratingPercentage,
  };

  if (idx >= 0) {
    records[idx] = next;
  } else {
    records.unshift(next);
  }
  writeRecords(records);
  return next;
}

export async function deleteScratchpadRecord(id: string): Promise<void> {
  const records = readRecords();
  const target = records.find((r) => r.id === id);
  const kept = records.filter((r) => r.id !== id);
  writeRecords(kept);

  const prefix = target?.sessionKey || `scratchpad_${id}_`;
  const totalPages = target?.totalPages || 5;
  for (let p = 1; p <= totalPages; p++) {
    await idbDeleteCanvas(`${prefix}ce_scratchpad_canvas_page_${p}`);
  }
}

export async function exportScratchpadBundle(id: string): Promise<ScratchpadBundle | null> {
  const records = readRecords();
  const meta =
    records.find((r) => r.id === id) ||
    ({
      id,
      title: id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      type: 'exam_session',
      paperTexture: 'blueprint',
      paperBgColor: '#06131c',
      dpi: 600,
      notesText: '',
      totalPages: 5,
      sessionKey: `${id}_`,
    } as ScratchpadMetadata);

  const prefix = meta.sessionKey || `scratchpad_${meta.id}_`;
  const canvases: Record<string, string> = {};
  for (let p = 1; p <= meta.totalPages; p++) {
    const key = `${prefix}ce_scratchpad_canvas_page_${p}`;
    const data = await idbLoadCanvas(key);
    if (data) canvases[`page_${p}`] = data;
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    metadata: meta,
    canvases,
  };
}

export async function importScratchpadBundle(parsed: unknown): Promise<ScratchpadMetadata> {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid scratchpad bundle.');
  }
  const obj = parsed as Partial<ScratchpadBundle>;
  if (!obj.metadata || typeof obj.metadata !== 'object') {
    throw new Error('Missing scratchpad metadata.');
  }

  const now = new Date().toISOString();
  const id = `pad-import-${Date.now()}`;
  const sessionKey = `scratchpad_${id}_`;
  const meta: ScratchpadMetadata = {
    ...obj.metadata,
    id,
    title: obj.metadata.title || 'Imported Scratchpad',
    createdAt: obj.metadata.createdAt || now,
    updatedAt: now,
    type: 'standalone',
    paperTexture: obj.metadata.paperTexture || 'blueprint',
    paperBgColor: obj.metadata.paperBgColor || '#06131c',
    dpi: obj.metadata.dpi || 600,
    notesText: obj.metadata.notesText || '',
    totalPages: obj.metadata.totalPages || 5,
    sessionKey,
  };

  if (obj.canvases && typeof obj.canvases === 'object') {
    for (const [pageKey, dataUrl] of Object.entries(obj.canvases)) {
      if (typeof dataUrl !== 'string') continue;
      const numMatch = pageKey.match(/(\d+)/);
      const pageNum = numMatch ? numMatch[1] : '1';
      await idbSaveCanvas(`${sessionKey}ce_scratchpad_canvas_page_${pageNum}`, dataUrl);
      if (pageNum === '1' && !meta.thumbnail) {
        meta.thumbnail = dataUrl;
      }
    }
  }

  writeRecords([meta, ...readRecords()]);
  return meta;
}

export function generateScratchpadSvg(
  meta: ScratchpadMetadata,
  pageNumber = 1,
  imageDataUrl?: string
): string {
  const safeTitle = (meta.title || 'Scratchpad').replace(/[<>&"']/g, '');
  const bg = meta.paperBgColor || '#06131c';
  const imgTag = imageDataUrl
    ? `<image href="${imageDataUrl}" x="0" y="0" width="800" height="1100" preserveAspectRatio="xMidYMid meet" />`
    : `<text x="40" y="80" fill="#38bdf8" font-family="monospace" font-size="18">${safeTitle} — Sheet ${pageNumber}</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1100" viewBox="0 0 800 1100">
  <rect width="800" height="1100" fill="${bg}" />
  ${imgTag}
</svg>`;
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
