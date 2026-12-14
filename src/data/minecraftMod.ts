import rawMinecraftManifest from '../../public/XThemes/Minecraft/1.0_0/manifest.json';
import rawFireplaceManifest from '../../public/XThemes/Minecraft_Fireplace/1.0_0/manifest.json';
import {
  parseOperaGxManifest,
  resolveModAssetUrl,
  type ParsedOperaGxManifest,
} from '../utils/operaGxModParser';

export type MinecraftModVariant = 'minecraft' | 'minecraft_fireplace';

export const MINECRAFT_THEME_ROOT = '/XThemes/Minecraft/1.0_0';
export const MINECRAFT_FIREPLACE_THEME_ROOT = '/XThemes/Minecraft_Fireplace/1.0_0';

/**
 * Hero banner artwork: a crop of the sleeping fox taken from the real mod
 * wallpaper (public/XThemes/Minecraft_Fireplace/1.0_0/wallpaper/fox_detail.webp).
 */
export const MINECRAFT_FIREPLACE_HERO_IMAGE =
  resolveModAssetUrl(MINECRAFT_FIREPLACE_THEME_ROOT, 'wallpaper/fox_detail.webp') ?? '';

export const MINECRAFT_MANIFEST: ParsedOperaGxManifest = parseOperaGxManifest(
  rawMinecraftManifest as Record<string, unknown>
);

export const MINECRAFT_FIREPLACE_MANIFEST: ParsedOperaGxManifest = parseOperaGxManifest(
  rawFireplaceManifest as Record<string, unknown>
);

export function getMinecraftModConfig(variant: MinecraftModVariant = 'minecraft'): {
  root: string;
  manifest: ParsedOperaGxManifest;
} {
  if (variant === 'minecraft_fireplace') {
    return {
      root: MINECRAFT_FIREPLACE_THEME_ROOT,
      manifest: MINECRAFT_FIREPLACE_MANIFEST,
    };
  }
  return {
    root: MINECRAFT_THEME_ROOT,
    manifest: MINECRAFT_MANIFEST,
  };
}

export function resolveMinecraftAssetUrl(relPath?: string): string | undefined {
  return resolveModAssetUrl(MINECRAFT_THEME_ROOT, relPath);
}

export function resolveMinecraftModAssetUrl(
  variant: MinecraftModVariant,
  relPath?: string
): string | undefined {
  return resolveModAssetUrl(getMinecraftModConfig(variant).root, relPath);
}

export function getMinecraftModWallpaperUrls(
  variant: MinecraftModVariant = 'minecraft'
): {
  videoUrl?: string;
  mobileVideoUrl?: string;
  stillUrl?: string;
} {
  const { manifest } = getMinecraftModConfig(variant);
  const wp = manifest.wallpaper.dark || manifest.wallpaper.light;
  if (!wp) return {};

  const isVideoPath = (p?: string) => Boolean(p && /\.(webm|mp4|mov)$/i.test(p));
  const mainUrl = resolveMinecraftModAssetUrl(variant, wp.image);
  const mobileUrl = resolveMinecraftModAssetUrl(variant, wp.imageMobile);
  const firstFrameUrl = resolveMinecraftModAssetUrl(variant, wp.firstFrame);

  return {
    videoUrl: isVideoPath(wp.image) ? mainUrl : undefined,
    mobileVideoUrl: isVideoPath(wp.imageMobile) ? mobileUrl : undefined,
    stillUrl: !isVideoPath(wp.image) ? mainUrl || firstFrameUrl : firstFrameUrl,
  };
}

export function getMinecraftWallpaperUrls(): {
  videoUrl?: string;
  mobileVideoUrl?: string;
  stillUrl?: string;
} {
  return getMinecraftModWallpaperUrls('minecraft');
}
