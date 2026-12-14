import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getMinecraftModConfig,
  getMinecraftModWallpaperUrls,
  getMinecraftWallpaperUrls,
  MINECRAFT_FIREPLACE_HERO_IMAGE,
  MINECRAFT_FIREPLACE_MANIFEST,
  MINECRAFT_FIREPLACE_THEME_ROOT,
  MINECRAFT_MANIFEST,
  MINECRAFT_THEME_ROOT,
  resolveMinecraftAssetUrl,
  resolveMinecraftModAssetUrl,
} from './minecraftMod';

describe('minecraftMod static repository assets', () => {
  it('parses bundled Minecraft GX manifest with music, SFX, and wallpaper', () => {
    assert.equal(MINECRAFT_MANIFEST.name, 'Minecraft GX');
    assert.equal(MINECRAFT_THEME_ROOT, '/XThemes/Minecraft/1.0_0');
    assert.ok(MINECRAFT_MANIFEST.backgroundMusic[0]?.tracks.length > 0);
    assert.ok(MINECRAFT_MANIFEST.browserSounds.click.length > 0);
    assert.ok(MINECRAFT_MANIFEST.keyboardSounds.letter.length > 0);

    const wp = getMinecraftWallpaperUrls();
    assert.equal(wp.stillUrl, '/XThemes/Minecraft/1.0_0/wallpaper/overworld_twilight.svg');
  });

  it('parses the ported Minecraft Sound: Fireplace manifest with the real mod wallpaper, music, and SFX', () => {
    assert.equal(MINECRAFT_FIREPLACE_MANIFEST.name, 'Minecraft Sound: Fireplace');
    assert.equal(MINECRAFT_FIREPLACE_MANIFEST.author, 'Starmt19');
    assert.equal(MINECRAFT_FIREPLACE_THEME_ROOT, '/XThemes/Minecraft_Fireplace/1.0_0');
    assert.ok(MINECRAFT_FIREPLACE_MANIFEST.backgroundMusic[0]?.tracks.length > 0);
    assert.ok(MINECRAFT_FIREPLACE_MANIFEST.browserSounds.click.length > 0);
    assert.ok(MINECRAFT_FIREPLACE_MANIFEST.keyboardSounds.letter.length > 0);

    const cfg = getMinecraftModConfig('minecraft_fireplace');
    assert.equal(cfg.root, MINECRAFT_FIREPLACE_THEME_ROOT);
    const wp = getMinecraftModWallpaperUrls('minecraft_fireplace');
    assert.equal(wp.stillUrl, '/XThemes/Minecraft_Fireplace/1.0_0/wallpaper/fireplace.webp');
  });

  it('ships the real mod artwork for the fireplace backdrop and hero banner', () => {
    const wpDir = path.resolve(
      process.cwd(),
      'public',
      'XThemes',
      'Minecraft_Fireplace',
      '1.0_0',
      'wallpaper'
    );

    for (const file of ['fireplace.webp', 'fox_detail.webp']) {
      const full = path.join(wpDir, file);
      assert.ok(fs.existsSync(full), `Missing fireplace artwork: ${file}`);
      assert.ok(
        fs.statSync(full).size > 10_000,
        `Suspiciously small fireplace artwork (still a placeholder?): ${file}`
      );
    }

    // The hand-drawn stand-in that used to ship here must stay gone.
    assert.ok(
      !fs.existsSync(path.join(wpDir, 'fireplace_fox.svg')),
      'The placeholder fireplace_fox.svg should have been replaced by the real mod artwork'
    );

    assert.ok(MINECRAFT_FIREPLACE_HERO_IMAGE.endsWith('/wallpaper/fox_detail.webp'));
  });

  it('resolves every declared asset in Minecraft GX manifest.json to an existing file', () => {
    const diskRoot = path.resolve(process.cwd(), 'public', 'XThemes', 'Minecraft', '1.0_0');
    assert.ok(fs.existsSync(diskRoot), `Expected directory to exist: ${diskRoot}`);

    for (const relPath of MINECRAFT_MANIFEST.allAssetPaths) {
      const fullPath = path.join(diskRoot, relPath);
      assert.ok(fs.existsSync(fullPath), `Missing repo asset referenced by manifest.json: ${relPath}`);
      assert.ok(fs.statSync(fullPath).size > 0, `Empty asset file: ${relPath}`);
      const url = resolveMinecraftAssetUrl(relPath);
      assert.ok(url?.startsWith('/XThemes/Minecraft/1.0_0/'), `Invalid resolved URL: ${url}`);
    }
  });

  it('resolves every declared asset in Minecraft Fireplace GX manifest.json to an existing file', () => {
    const diskRoot = path.resolve(process.cwd(), 'public', 'XThemes', 'Minecraft_Fireplace', '1.0_0');
    assert.ok(fs.existsSync(diskRoot), `Expected directory to exist: ${diskRoot}`);

    for (const relPath of MINECRAFT_FIREPLACE_MANIFEST.allAssetPaths) {
      const fullPath = path.join(diskRoot, relPath);
      assert.ok(fs.existsSync(fullPath), `Missing Fireplace repo asset referenced by manifest.json: ${relPath}`);
      assert.ok(fs.statSync(fullPath).size > 0, `Empty Fireplace asset file: ${relPath}`);
      const url = resolveMinecraftModAssetUrl('minecraft_fireplace', relPath);
      assert.ok(url?.startsWith('/XThemes/Minecraft_Fireplace/1.0_0/'), `Invalid Fireplace resolved URL: ${url}`);
    }
  });
});
