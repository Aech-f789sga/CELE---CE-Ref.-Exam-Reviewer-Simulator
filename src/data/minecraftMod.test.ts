import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getMinecraftWallpaperUrls,
  MINECRAFT_MANIFEST,
  MINECRAFT_THEME_ROOT,
  resolveMinecraftAssetUrl,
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

  it('resolves every declared asset in manifest.json to an existing file in public/XThemes/Minecraft/1.0_0', () => {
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
});
