import rawManifest from '../../public/XThemes/Minecraft/1.0_0/manifest.json';
import {
  parseOperaGxManifest,
  resolveModAssetUrl,
  type ParsedOperaGxManifest,
} from '../utils/operaGxModParser';

export const MINECRAFT_THEME_ROOT = '/XThemes/Minecraft/1.0_0';

export const MINECRAFT_MANIFEST: ParsedOperaGxManifest = parseOperaGxManifest(
  rawManifest as Record<string, unknown>
);

export function resolveMinecraftAssetUrl(relPath?: string): string | undefined {
  return resolveModAssetUrl(MINECRAFT_THEME_ROOT, relPath);
}

export function getMinecraftWallpaperUrls(): {
  videoUrl?: string;
  mobileVideoUrl?: string;
  stillUrl?: string;
} {
  const wp = MINECRAFT_MANIFEST.wallpaper.dark || MINECRAFT_MANIFEST.wallpaper.light;
  if (!wp) return {};

  const isVideoPath = (p?: string) => Boolean(p && /\.(webm|mp4|mov)$/i.test(p));
  const mainUrl = resolveMinecraftAssetUrl(wp.image);
  const mobileUrl = resolveMinecraftAssetUrl(wp.imageMobile);
  const firstFrameUrl = resolveMinecraftAssetUrl(wp.firstFrame);

  return {
    videoUrl: isVideoPath(wp.image) ? mainUrl : undefined,
    mobileVideoUrl: isVideoPath(wp.imageMobile) ? mobileUrl : undefined,
    stillUrl: !isVideoPath(wp.image) ? mainUrl || firstFrameUrl : firstFrameUrl,
  };
}
