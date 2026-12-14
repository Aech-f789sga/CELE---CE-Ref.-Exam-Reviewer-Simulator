import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCssThemeHints,
  hslToHex,
  parseOperaGxManifest,
  resolveModAssetUrl,
} from './operaGxModParser';

describe('operaGxModParser', () => {
  it('converts Opera GX HSL tokens into accurate hex colors', () => {
    assert.equal(hslToHex(0, 100, 50), '#ff0000');
    assert.equal(hslToHex(120, 100, 50), '#00ff00');
    assert.equal(hslToHex(240, 100, 50), '#0000ff');
    assert.equal(hslToHex(115, 52, 52), '#50c445');
  });

  it('resolves static repo asset URLs cleanly', () => {
    assert.equal(
      resolveModAssetUrl('/XThemes/Minecraft/1.0_0', './wallpaper/overworld twilight.svg'),
      '/XThemes/Minecraft/1.0_0/wallpaper/overworld%20twilight.svg'
    );
    assert.equal(resolveModAssetUrl('/XThemes/Minecraft/1.0_0', undefined), undefined);
  });

  it('parses Opera GX manifest payload assets, music, sounds, wallpaper, and colors', () => {
    const parsed = parseOperaGxManifest(
      {
        name: 'Minecraft',
        description: 'Blocky world mod',
        author: 'Opera Modder',
        version: '2.1',
        icons: { '512': 'icon_512.png' },
        mod: {
          payload: {
            theme: [
              {
                dark: {
                  gx_accent: { h: 120, s: 65, l: 48 },
                  gx_secondary_base: { h: 120, s: 18, l: 12 },
                },
              },
            ],
            wallpaper: [
              {
                dark: {
                  image: 'wallpaper/minecraft.webm',
                  first_frame: 'wallpaper/still.jpg',
                  text_color: '#ffffff',
                },
              },
            ],
            background_music: [
              { name: 'Overworld', tracks: ['music/overworld1.mp3', 'music/overworld2.mp3'] },
            ],
            browser_sounds: [
              {
                sounds: {
                  HOVER: ['sounds/hover.mp3'],
                  CLICK: ['sounds/click.mp3'],
                  TAB_INSERT: ['sounds/tab_new.mp3'],
                },
              },
            ],
            keyboard_sounds: [
              {
                sounds: {
                  TYPING_LETTER: ['sounds/key1.mp3', 'sounds/key2.mp3'],
                  TYPING_BACKSPACE: ['sounds/back.mp3'],
                },
              },
            ],
          },
        },
      },
      '1.0_0'
    );

    assert.equal(parsed.name, 'Minecraft');
    assert.equal(parsed.version, '2.1');
    assert.equal(parsed.iconPath, '1.0_0/icon_512.png');
    assert.equal(parsed.wallpaper.dark?.image, '1.0_0/wallpaper/minecraft.webm');
    assert.equal(parsed.backgroundMusic[0].tracks.length, 2);
    assert.deepEqual(parsed.browserSounds.click, ['1.0_0/sounds/click.mp3']);
    assert.deepEqual(parsed.keyboardSounds.backspace, ['1.0_0/sounds/back.mp3']);
    assert.ok(parsed.themeColors.dark?.accentHex.startsWith('#'));
    assert.ok(parsed.allAssetPaths.includes('1.0_0/music/overworld1.mp3'));
  });

  it('extracts font families, font URLs, and hex colors from mod CSS', () => {
    const hints = extractCssThemeHints(`
      @font-face {
        font-family: "Minecraftia";
        src: url("./fonts/Minecraftia.ttf");
      }
      :root { --accent: #55ff55; --bg: #121712; }
    `);

    assert.deepEqual(hints.fontFamilies, ['Minecraftia']);
    assert.deepEqual(hints.fontUrls, ['fonts/Minecraftia.ttf']);
    assert.deepEqual(hints.hexColors, ['#55ff55', '#121712']);
  });
});
