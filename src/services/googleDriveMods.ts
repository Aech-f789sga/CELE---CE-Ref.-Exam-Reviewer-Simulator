import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, syncUserProfile } from './firebase';
import {
  classifyDriveModEntry,
  extractCssThemeHints,
  parseOperaGxManifest,
  unzipBrowserArchive,
  type CssThemeHints,
  type ModDiscoveryStatus,
} from '../utils/operaGxModParser';
import { saveCachedGxMod, type CachedGxModAsset, type CachedGxModPackage } from './gxModCache';

export const SCOPES = ['https://www.googleapis.com/auth/drive.readonly'] as const;

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';

const driveProvider = new GoogleAuthProvider();
driveProvider.setCustomParameters({ prompt: 'select_account' });
SCOPES.forEach((scope) => driveProvider.addScope(scope));

// Strictly in-memory OAuth token caching per Google Workspace integration guidelines.
let cachedAccessToken: string | null = null;
let isConnectingDrive = false;

export interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  shortcutDetails?: {
    targetId: string;
    targetMimeType: string;
  };
}

export interface DiscoveredDriveMod {
  id: string;
  name: string;
  kind: 'folder' | 'archive';
  mimeType: string;
  status: ModDiscoveryStatus;
  reason: string;
}

export interface DriveQScanResult {
  qFolderId: string;
  qFolderName: string;
  entries: DiscoveredDriveMod[];
  minecraftTarget: DiscoveredDriveMod | null;
}

export function initDriveAuthListener(
  onStatusChange?: (connected: boolean, user: FirebaseUser | null) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      onStatusChange?.(false, null);
    } else if (!isConnectingDrive) {
      onStatusChange?.(Boolean(cachedAccessToken), user);
    }
  });
}

export function getDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearDriveAccessToken(): void {
  cachedAccessToken = null;
}

export async function connectGoogleDrive(): Promise<{
  user: FirebaseUser;
  accessToken: string;
}> {
  try {
    isConnectingDrive = true;
    const result = await signInWithPopup(auth, driveProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive access permission was not granted.');
    }
    cachedAccessToken = credential.accessToken;
    await syncUserProfile(result.user).catch(() => undefined);
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isConnectingDrive = false;
  }
}

async function driveJsonFetch<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('Google Drive authorization expired or lacks permission. Please sign in again.');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Google Drive API error (${res.status}): ${errText.slice(0, 180)}`);
  }
  return (await res.json()) as T;
}

async function driveBlobFetch(fileId: string, accessToken: string): Promise<Blob> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('Google Drive authorization expired. Please reconnect Google Drive.');
  }
  if (!res.ok) {
    throw new Error(`Failed to download file ${fileId} (${res.status})`);
  }
  return await res.blob();
}

async function listFolderChildren(folderId: string, accessToken: string): Promise<DriveFileMeta[]> {
  const all: DriveFileMeta[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,shortcutDetails)',
      pageSize: '200',
      includeItemsFromAllDrives: 'true',
      supportsAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const data = await driveJsonFetch<{ nextPageToken?: string; files?: DriveFileMeta[] }>(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      accessToken
    );
    if (Array.isArray(data.files)) {
      all.push(...data.files);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return all;
}

function resolveEffectiveMeta(file: DriveFileMeta): { id: string; mimeType: string } {
  if (file.mimeType === SHORTCUT_MIME && file.shortcutDetails?.targetId) {
    return {
      id: file.shortcutDetails.targetId,
      mimeType: file.shortcutDetails.targetMimeType || file.mimeType,
    };
  }
  return { id: file.id, mimeType: file.mimeType };
}

/**
 * Locates the user's Google Drive folder named `q`, lists all Opera GX mod folders/archives,
 * skips Cyberpunk & existing themes, and identifies the prioritized Minecraft mod.
 */
export async function scanDriveFolderQ(accessToken: string): Promise<DriveQScanResult> {
  const queries = [
    `name = 'q' and mimeType = '${FOLDER_MIME}' and trashed = false`,
    `name = 'Q' and mimeType = '${FOLDER_MIME}' and trashed = false`,
    `name = 'q' and trashed = false`,
  ];

  let qFolder: DriveFileMeta | undefined;
  for (const q of queries) {
    const params = new URLSearchParams({
      q,
      fields: 'files(id,name,mimeType,modifiedTime,shortcutDetails)',
      pageSize: '20',
      includeItemsFromAllDrives: 'true',
      supportsAllDrives: 'true',
    });
    const data = await driveJsonFetch<{ files?: DriveFileMeta[] }>(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      accessToken
    );
    const hit = (data.files || []).find((f) => {
      const resolved = resolveEffectiveMeta(f);
      return resolved.mimeType === FOLDER_MIME;
    });
    if (hit) {
      qFolder = hit;
      break;
    }
  }

  if (!qFolder) {
    throw new Error('Could not find a Google Drive folder named "q".');
  }

  const resolvedQ = resolveEffectiveMeta(qFolder);
  const children = await listFolderChildren(resolvedQ.id, accessToken);

  const entries: DiscoveredDriveMod[] = [];
  for (const child of children) {
    const resolved = resolveEffectiveMeta(child);
    const isFolder = resolved.mimeType === FOLDER_MIME;
    const isArchive = /\.(zip|crx|gxmod)$/i.test(child.name);
    if (!isFolder && !isArchive) continue;

    const classification = classifyDriveModEntry(child.name);
    entries.push({
      id: resolved.id,
      name: child.name,
      kind: isFolder ? 'folder' : 'archive',
      mimeType: resolved.mimeType,
      status: classification.status,
      reason: classification.reason,
    });
  }

  // Sort: priority target first, then queued_later, then skipped_existing
  const rank: Record<ModDiscoveryStatus, number> = {
    priority_target: 0,
    queued_later: 1,
    skipped_existing: 2,
  };
  entries.sort((a, b) => rank[a.status] - rank[b.status] || a.name.localeCompare(b.name));

  const minecraftTarget = entries.find((e) => e.status === 'priority_target') || null;
  return {
    qFolderId: resolvedQ.id,
    qFolderName: qFolder.name,
    entries,
    minecraftTarget,
  };
}

function guessMimeType(path: string, fallback = 'application/octet-stream'): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.css')) return 'text/css';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.ttf')) return 'font/ttf';
  if (lower.endsWith('.otf')) return 'font/otf';
  if (lower.endsWith('.woff2')) return 'font/woff2';
  if (lower.endsWith('.woff')) return 'font/woff';
  if (lower.endsWith('.cur')) return 'image/x-icon';
  if (lower.endsWith('.txt') || lower.endsWith('.glsl')) return 'text/plain';
  return fallback;
}

async function collectDriveSubtreeFiles(
  folderId: string,
  accessToken: string,
  prefix = '',
  depth = 0
): Promise<Map<string, DriveFileMeta>> {
  const result = new Map<string, DriveFileMeta>();
  if (depth > 5) return result;
  const children = await listFolderChildren(folderId, accessToken);
  for (const item of children) {
    const resolved = resolveEffectiveMeta(item);
    const relPath = prefix ? `${prefix}/${item.name}` : item.name;
    if (resolved.mimeType === FOLDER_MIME) {
      const sub = await collectDriveSubtreeFiles(resolved.id, accessToken, relPath, depth + 1);
      sub.forEach((v, k) => result.set(k, v));
    } else {
      result.set(relPath, { ...item, id: resolved.id, mimeType: resolved.mimeType });
    }
  }
  return result;
}

function mergeCssHints(list: CssThemeHints[]): CssThemeHints {
  const fontFamilies = new Set<string>();
  const fontUrls = new Set<string>();
  const hexColors = new Set<string>();
  for (const h of list) {
    h.fontFamilies.forEach((v) => fontFamilies.add(v));
    h.fontUrls.forEach((v) => fontUrls.add(v));
    h.hexColors.forEach((v) => hexColors.add(v));
  }
  return {
    fontFamilies: Array.from(fontFamilies),
    fontUrls: Array.from(fontUrls),
    hexColors: Array.from(hexColors),
  };
}

/**
 * Downloads & caches ONLY the prioritized Minecraft Opera GX mod from Drive `q`.
 */
export async function syncMinecraftModFromDrive(
  accessToken: string,
  target: DiscoveredDriveMod,
  onProgress?: (message: string) => void
): Promise<CachedGxModPackage> {
  const assets: Record<string, CachedGxModAsset> = {};
  const cssHintList: CssThemeHints[] = [];

  if (target.kind === 'archive') {
    onProgress?.(`Downloading ${target.name} from Google Drive...`);
    const archiveBlob = await driveBlobFetch(target.id, accessToken);
    const buf = await archiveBlob.arrayBuffer();
    onProgress?.('Extracting Opera GX mod package...');
    const entries = await unzipBrowserArchive(buf);

    // Find manifest.json (possibly inside a version/root subfolder)
    const manifestKey = Array.from(entries.keys())
      .filter((k) => k.toLowerCase() === 'manifest.json' || k.toLowerCase().endsWith('/manifest.json'))
      .sort((a, b) => a.length - b.length)[0];

    if (!manifestKey) {
      throw new Error(`No manifest.json found inside "${target.name}".`);
    }

    const prefix = manifestKey.includes('/')
      ? manifestKey.slice(0, manifestKey.lastIndexOf('/'))
      : '';
    const rawManifest = JSON.parse(new TextDecoder().decode(entries.get(manifestKey)!)) as Record<
      string,
      unknown
    >;
    const manifest = parseOperaGxManifest(rawManifest, prefix);

    // Extract CSS hints and font/media blobs
    for (const [path, bytes] of entries.entries()) {
      const lower = path.toLowerCase();
      if (lower.endsWith('.css')) {
        cssHintList.push(extractCssThemeHints(new TextDecoder().decode(bytes)));
      }
      const isNeededAsset =
        manifest.allAssetPaths.some((a) => a.toLowerCase() === path.toLowerCase()) ||
        /\.(ttf|otf|woff2?|css|png|jpe?g|webp|webm|mp4|mp3|ogg|wav|cur)$/i.test(lower);
      if (isNeededAsset) {
        const mimeType = guessMimeType(path);
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        assets[path] = { mimeType, blob: new Blob([copy], { type: mimeType }) };
      }
    }

    const pkg: CachedGxModPackage = {
      id: 'minecraft',
      sourceName: target.name,
      sourceFileId: target.id,
      syncedAt: new Date().toISOString(),
      manifest,
      cssHints: mergeCssHints(cssHintList),
      assets,
    };
    await saveCachedGxMod(pkg);
    onProgress?.('Minecraft mod cached and applied.');
    return pkg;
  }

  // Folder mode
  onProgress?.(`Listing files inside "${target.name}"...`);
  const fileMap = await collectDriveSubtreeFiles(target.id, accessToken);
  const manifestPath = Array.from(fileMap.keys())
    .filter((k) => k.toLowerCase() === 'manifest.json' || k.toLowerCase().endsWith('/manifest.json'))
    .sort((a, b) => a.length - b.length)[0];

  if (!manifestPath) {
    throw new Error(`No manifest.json found inside Google Drive folder "${target.name}".`);
  }

  const prefix = manifestPath.includes('/')
    ? manifestPath.slice(0, manifestPath.lastIndexOf('/'))
    : '';
  const manifestBlob = await driveBlobFetch(fileMap.get(manifestPath)!.id, accessToken);
  const rawManifest = JSON.parse(await manifestBlob.text()) as Record<string, unknown>;
  const manifest = parseOperaGxManifest(rawManifest, prefix);

  // Build prioritized download queue (manifest assets + fonts + CSS + wallpapers)
  const pathsToDownload = new Set<string>(manifest.allAssetPaths);
  for (const path of fileMap.keys()) {
    if (/\.(ttf|otf|woff2?|css)$/i.test(path)) {
      pathsToDownload.add(path);
    }
  }

  const lookupByLower = new Map<string, { path: string; meta: DriveFileMeta }>();
  fileMap.forEach((meta, path) => {
    lookupByLower.set(path.toLowerCase(), { path, meta });
  });

  const resolvedDownloads: Array<{ path: string; meta: DriveFileMeta }> = [];
  for (const p of pathsToDownload) {
    const exact = fileMap.get(p);
    if (exact) {
      resolvedDownloads.push({ path: p, meta: exact });
      continue;
    }
    const ci = lookupByLower.get(p.toLowerCase());
    if (ci) {
      resolvedDownloads.push(ci);
    }
  }

  let done = 0;
  for (const item of resolvedDownloads) {
    done++;
    onProgress?.(`Downloading Minecraft assets (${done}/${resolvedDownloads.length})...`);
    try {
      const blob = await driveBlobFetch(item.meta.id, accessToken);
      const mimeType = guessMimeType(item.path, blob.type || 'application/octet-stream');
      const typedBlob = blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
      assets[item.path] = { mimeType, blob: typedBlob };
      if (item.path.toLowerCase().endsWith('.css')) {
        cssHintList.push(extractCssThemeHints(await typedBlob.text()));
      }
    } catch {
      // Skip unreadable optional sub-file without breaking the whole mod
    }
  }

  const pkg: CachedGxModPackage = {
    id: 'minecraft',
    sourceName: target.name,
    sourceFileId: target.id,
    syncedAt: new Date().toISOString(),
    manifest,
    cssHints: mergeCssHints(cssHintList),
    assets,
  };
  await saveCachedGxMod(pkg);
  onProgress?.('Minecraft mod cached and applied.');
  return pkg;
}
