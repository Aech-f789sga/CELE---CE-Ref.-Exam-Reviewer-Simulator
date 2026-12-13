import type { CssThemeHints, ParsedOperaGxManifest } from '../utils/operaGxModParser';

/**
 * IndexedDB cache for synced Opera GX theme mod packages (manifest + binary blobs).
 * Note: OAuth access tokens are NEVER stored here or in localStorage/sessionStorage.
 */

export interface CachedGxModAsset {
  mimeType: string;
  blob: Blob;
}

export interface CachedGxModPackage {
  id: string; // e.g. 'minecraft'
  sourceName: string;
  sourceFileId?: string;
  syncedAt: string;
  manifest: ParsedOperaGxManifest;
  cssHints: CssThemeHints;
  assets: Record<string, CachedGxModAsset>;
}

const DB_NAME = 'ce_board_gx_mods_v1';
const STORE_NAME = 'mods';

export const GX_MOD_UPDATED_EVENT = 'ce-gx-mod-updated';

function openModsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveCachedGxMod(pkg: CachedGxModPackage): Promise<void> {
  const db = await openModsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(pkg);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to store GX mod'));
  });
  db.close();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(GX_MOD_UPDATED_EVENT, { detail: { id: pkg.id } }));
  }
}

export async function loadCachedGxMod(id: string): Promise<CachedGxModPackage | null> {
  try {
    const db = await openModsDb();
    const res = await new Promise<CachedGxModPackage | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as CachedGxModPackage) || null);
      req.onerror = () => reject(req.error || new Error('Failed to read GX mod'));
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function deleteCachedGxMod(id: string): Promise<void> {
  try {
    const db = await openModsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete GX mod'));
    });
    db.close();
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(GX_MOD_UPDATED_EVENT, { detail: { id } }));
  }
}

/**
 * Helper to resolve a relative asset path from a CachedGxModPackage (case-insensitive fallback).
 */
export function resolveCachedModAsset(
  pkg: CachedGxModPackage | null | undefined,
  relPath?: string
): CachedGxModAsset | null {
  if (!pkg || !relPath) return null;
  const clean = relPath.replace(/^\.\//, '').replace(/^\/+/, '');
  if (pkg.assets[clean]) return pkg.assets[clean];
  const lower = clean.toLowerCase();
  for (const [k, v] of Object.entries(pkg.assets)) {
    if (k.toLowerCase() === lower || k.toLowerCase().endsWith(`/${lower}`)) {
      return v;
    }
  }
  return null;
}
