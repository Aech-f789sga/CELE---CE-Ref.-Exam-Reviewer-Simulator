import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isFluentTheme } from './v2Fx';
import { THEME_CONFIGS, THEME_LIST } from '../types/theme';

describe('theme utilities and configs', () => {
  it('detects both Fluent 2 Daylight (v2) and Mica Dark (v2_dark)', () => {
    assert.equal(isFluentTheme('v2'), true);
    assert.equal(isFluentTheme('v2_dark'), true);
    assert.equal(isFluentTheme('engineering_dark'), false);
    assert.equal(isFluentTheme('cyberdeck_2077'), false);
    assert.equal(isFluentTheme('minecraft'), false);
    assert.equal(isFluentTheme('minecraft_fireplace'), false);
    assert.equal(isFluentTheme('cad_light'), false);
  });

  it('defines complete contrast and accent tokens for every theme in THEME_LIST', () => {
    assert.equal(THEME_LIST.length, 16);
    assert.ok(THEME_CONFIGS.minecraft);
    assert.ok(THEME_CONFIGS.minecraft_fireplace);
    assert.ok(THEME_CONFIGS.blockworld);

    for (const theme of THEME_LIST) {
      assert.equal(THEME_CONFIGS[theme.id], theme);
      assert.ok(theme.category === 'light' || theme.category === 'dark', `${theme.id} category`);
      assert.ok(theme.bgPage.length > 0, `${theme.id} bgPage`);
      assert.ok(theme.bgCard.length > 0, `${theme.id} bgCard`);
      assert.ok(theme.bgCardSubtle.length > 0, `${theme.id} bgCardSubtle`);
      assert.ok(theme.border.length > 0, `${theme.id} border`);
      assert.ok(theme.textPrimary.length > 0, `${theme.id} textPrimary`);
      assert.ok(theme.textSecondary.length > 0, `${theme.id} textSecondary`);
      assert.ok(theme.textMuted.length > 0, `${theme.id} textMuted`);
      assert.ok(theme.accent.length > 0, `${theme.id} accent`);
      assert.ok(theme.accentText.length > 0, `${theme.id} accentText`);
      assert.ok(theme.accentBadge.length > 0, `${theme.id} accentBadge`);
    }
  });
});
