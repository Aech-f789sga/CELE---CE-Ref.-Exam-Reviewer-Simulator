import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_IMAGE_TRANSFORM,
  FULL_CROP,
  buildCanvasFilterString,
  clampNormalizedCrop,
  computeOrientedDimensions,
  fitCropAspectRatio,
  formatDataUrlSize,
  isDefaultImageEdit,
  rotateClockwise,
  rotateCounterClockwise,
} from './noteImageEditor';

test('rotation helpers cycle cleanly through 90-degree increments', () => {
  assert.equal(rotateClockwise(0), 90);
  assert.equal(rotateClockwise(90), 180);
  assert.equal(rotateClockwise(270), 0);
  assert.equal(rotateCounterClockwise(0), 270);
  assert.equal(rotateCounterClockwise(180), 90);
});

test('computeOrientedDimensions swaps width and height on 90 and 270 rotations', () => {
  assert.deepEqual(computeOrientedDimensions(800, 400, 0), { width: 800, height: 400 });
  assert.deepEqual(computeOrientedDimensions(800, 400, 90), { width: 400, height: 800 });
  assert.deepEqual(computeOrientedDimensions(800, 400, 180), { width: 800, height: 400 });
  assert.deepEqual(computeOrientedDimensions(800, 400, 270), { width: 400, height: 800 });
});

test('clampNormalizedCrop enforces minimum span and stays within [0, 1]', () => {
  const clamped = clampNormalizedCrop({ x: 0.96, y: -0.2, width: 0.01, height: 1.5 });
  assert.ok(clamped.width >= 0.08);
  assert.ok(clamped.height <= 1);
  assert.ok(clamped.x >= 0 && clamped.x + clamped.width <= 1.0001);
  assert.equal(clamped.y, 0);
});

test('fitCropAspectRatio computes centered crop matching target ratio', () => {
  const square = fitCropAspectRatio(1000, 500, '1:1');
  assert.ok(Math.abs(square.width - 0.5) < 0.002);
  assert.equal(square.height, 1);
  assert.ok(Math.abs(square.x - 0.25) < 0.002);

  assert.deepEqual(fitCropAspectRatio(1000, 500, 'free'), FULL_CROP);
});

test('buildCanvasFilterString composes only active adjustments', () => {
  assert.equal(buildCanvasFilterString(DEFAULT_IMAGE_TRANSFORM), 'none');
  assert.equal(
    buildCanvasFilterString({
      brightness: 120,
      contrast: 140,
      grayscale: true,
      invert: true,
    }),
    'brightness(120%) contrast(140%) grayscale(100%) invert(100%)'
  );
});

test('isDefaultImageEdit and formatDataUrlSize behave predictably', () => {
  assert.equal(isDefaultImageEdit(DEFAULT_IMAGE_TRANSFORM, []), true);
  assert.equal(
    isDefaultImageEdit({ ...DEFAULT_IMAGE_TRANSFORM, invert: true }, []),
    false
  );
  assert.equal(
    isDefaultImageEdit(DEFAULT_IMAGE_TRANSFORM, [
      { tool: 'pen', color: '#ef4444', size: 6, points: [{ x: 0.2, y: 0.2 }] },
    ]),
    false
  );
  assert.equal(formatDataUrlSize('data:image/png;base64,' + 'A'.repeat(2048)), '2 KB');
});
