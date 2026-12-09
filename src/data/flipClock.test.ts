import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLIP_CLOCK_ALARM_DURATION_MS,
  PRC_AREA_ITEM_SECONDS,
  clampFlipClockDragOffset,
  computeCountdownRemainingSeconds,
  computeFlipClockAlarmState,
  getProbsetFlipClockSeconds,
  splitFlipClockDigits,
} from './flipClock';

test('PRC_AREA_ITEM_SECONDS computes exact per-item duration from PRC exam hours and item counts', () => {
  assert.equal(PRC_AREA_ITEM_SECONDS.MSTC, 240); // 5h / 75 = 4.0 min = 04:00
  assert.equal(PRC_AREA_ITEM_SECONDS.HPGE, 288); // 4h / 50 = 4.8 min = 04:48
  assert.equal(PRC_AREA_ITEM_SECONDS.PSAD, 288); // 6h / 75 = 4.8 min = 04:48
});

test('getProbsetFlipClockSeconds returns area-specific preset and defaults cleanly', () => {
  assert.equal(getProbsetFlipClockSeconds('MSTC'), 240);
  assert.equal(getProbsetFlipClockSeconds('HPGE'), 288);
  assert.equal(getProbsetFlipClockSeconds('PSAD'), 288);
  assert.equal(getProbsetFlipClockSeconds(undefined), 240);
  assert.equal(getProbsetFlipClockSeconds(null), 240);
});

test('splitFlipClockDigits formats padded MM:SS pairs and detects zero completion', () => {
  assert.deepEqual(splitFlipClockDigits(240), {
    minutes: '04',
    seconds: '00',
    totalSeconds: 240,
    isFinished: false,
  });
  assert.deepEqual(splitFlipClockDigits(288), {
    minutes: '04',
    seconds: '48',
    totalSeconds: 288,
    isFinished: false,
  });
  assert.deepEqual(splitFlipClockDigits(9), {
    minutes: '00',
    seconds: '09',
    totalSeconds: 9,
    isFinished: false,
  });
  assert.deepEqual(splitFlipClockDigits(0), {
    minutes: '00',
    seconds: '00',
    totalSeconds: 0,
    isFinished: true,
  });
  assert.deepEqual(splitFlipClockDigits(-15), {
    minutes: '00',
    seconds: '00',
    totalSeconds: 0,
    isFinished: true,
  });
});

test('computeCountdownRemainingSeconds tracks wall-clock elapsed ms without drift', () => {
  assert.equal(computeCountdownRemainingSeconds(240, 0), 240);
  assert.equal(computeCountdownRemainingSeconds(240, 1), 240);
  assert.equal(computeCountdownRemainingSeconds(240, 1000), 239);
  assert.equal(computeCountdownRemainingSeconds(288, 48000), 240);
  assert.equal(computeCountdownRemainingSeconds(5, 5000), 0);
  assert.equal(computeCountdownRemainingSeconds(5, 9999), 0);
});

test('computeFlipClockAlarmState schedules 3 one-second bursts then signals auto-restart', () => {
  assert.equal(FLIP_CLOCK_ALARM_DURATION_MS, 3000);
  assert.deepEqual(computeFlipClockAlarmState(0), { burstIndex: 0, isComplete: false });
  assert.deepEqual(computeFlipClockAlarmState(999), { burstIndex: 0, isComplete: false });
  assert.deepEqual(computeFlipClockAlarmState(1000), { burstIndex: 1, isComplete: false });
  assert.deepEqual(computeFlipClockAlarmState(1999), { burstIndex: 1, isComplete: false });
  assert.deepEqual(computeFlipClockAlarmState(2000), { burstIndex: 2, isComplete: false });
  assert.deepEqual(computeFlipClockAlarmState(2999), { burstIndex: 2, isComplete: false });
  assert.deepEqual(computeFlipClockAlarmState(3000), { burstIndex: 3, isComplete: true });
  assert.deepEqual(computeFlipClockAlarmState(4500), { burstIndex: 3, isComplete: true });
});

test('clampFlipClockDragOffset keeps clock inside viewport bounds', () => {
  const anchor = { left: 930, top: 40, width: 270, height: 220 };
  const viewport = { width: 1440, height: 900 };

  // Within bounds -> untouched
  assert.deepEqual(clampFlipClockDragOffset({ x: -120, y: 150 }, anchor, viewport), {
    x: -120,
    y: 150,
  });

  // Pushing past left / top / right / bottom edges clamps cleanly to 8px margin
  assert.deepEqual(clampFlipClockDragOffset({ x: -2000, y: -500 }, anchor, viewport), {
    x: -922,
    y: -32,
  });
  assert.deepEqual(clampFlipClockDragOffset({ x: 1000, y: 2000 }, anchor, viewport), {
    x: 232,
    y: 632,
  });
});
