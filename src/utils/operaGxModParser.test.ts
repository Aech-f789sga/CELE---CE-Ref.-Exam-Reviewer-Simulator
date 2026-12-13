import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyDriveModEntry,
  extractCssThemeHints,
  hslToHex,
  parseOperaGxManifest,
  unzipBrowserArchive,
} from './operaGxModParser';

describe('operaGxModParser', () => {
  it('skips cyberpunk and existing themes while prioritizing Minecraft first', () => {
    assert.equal(classifyDriveModEntry('Cyberpunk 2077').status, 'skipped_existing');
    assert.equal(classifyDriveModEntry('cyberdeck_mod.zip').status, 'skipped_existing');
    assert.equal(classifyDriveModEntry('Underwave').status, 'skipped_existing');
    assert.equal(classifyDriveModEntry('Minecraft').status, 'priority_target');
    assert.equal(classifyDriveModEntry('Minecraft_GX_Mod.zip').status, 'priority_target');
    assert.equal(classifyDriveModEntry('LoFi Chill Theme').status, 'queued_later');
  });

  it('converts Opera GX HSL tokens into accurate hex colors', () => {
    assert.equal(hslToHex(0, 100, 50), '#ff0000');
    assert.equal(hslToHex(120, 100, 50), '#00ff00');
    assert.equal(hslToHex(240, 100, 50), '#0000ff');
    assert.equal(hslToHex(115, 52, 52), '#50c445');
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

  it('extracts stored ZIP entries and handles CRX2 prefix offsets', async () => {
    // Build a tiny valid stored ZIP with a single file "manifest.json" -> '{"name":"Minecraft"}'
    const name = new TextEncoder().encode('manifest.json');
    const content = new TextEncoder().encode('{"name":"Minecraft"}');

    const lfh = new Uint8Array(30 + name.length);
    const lfhView = new DataView(lfh.buffer);
    lfhView.setUint32(0, 0x04034b50, true);
    lfhView.setUint16(4, 20, true);
    lfhView.setUint16(8, 0, true); // stored
    lfhView.setUint32(18, content.length, true);
    lfhView.setUint32(22, content.length, true);
    lfhView.setUint16(26, name.length, true);
    lfh.set(name, 30);

    const cdOffset = lfh.length + content.length;
    const cd = new Uint8Array(46 + name.length);
    const cdView = new DataView(cd.buffer);
    cdView.setUint32(0, 0x02014b50, true);
    cdView.setUint16(10, 0, true);
    cdView.setUint32(20, content.length, true);
    cdView.setUint32(24, content.length, true);
    cdView.setUint16(28, name.length, true);
    cdView.setUint32(42, 0, true);
    cd.set(name, 46);

    const eocd = new Uint8Array(22);
    const eocdView = new DataView(eocd.buffer);
    eocdView.setUint32(0, 0x06054b50, true);
    eocdView.setUint16(8, 1, true);
    eocdView.setUint16(10, 1, true);
    eocdView.setUint32(12, cd.length, true);
    eocdView.setUint32(16, cdOffset, true);

    const crxPrefix = new Uint8Array(16);
    const crxView = new DataView(crxPrefix.buffer);
    crxPrefix.set([0x43, 0x72, 0x32, 0x34], 0); // "Cr24"
    crxView.setUint32(4, 2, true);

    const full = new Uint8Array(crxPrefix.length + lfh.length + content.length + cd.length + eocd.length);
    let pos = 0;
    for (const chunk of [crxPrefix, lfh, content, cd, eocd]) {
      full.set(chunk, pos);
      pos += chunk.length;
    }

    const extracted = await unzipBrowserArchive(full);
    assert.equal(new TextDecoder().decode(extracted.get('manifest.json')), '{"name":"Minecraft"}');
  });
});
