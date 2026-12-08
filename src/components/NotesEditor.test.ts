import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeNoteImageSrc, notePreview, sanitizeHtml } from './NotesEditor';

test('a note preview reads as plain text, not markup, and labels pasted photos', () => {
  assert.equal(
    notePreview('<h2>Review plan</h2><ul><li>Item&nbsp;one</li><li>Item two</li></ul>'),
    'Review plan Item one Item two'
  );
  assert.equal(notePreview(''), '');
  assert.equal(notePreview('<p><br></p>'), '');
  assert.equal(notePreview('<img src="data:image/png;base64,AAAA" alt="sketch">'), '[Photo]');
  assert.equal(
    notePreview('Check diagram <img src="data:image/webp;base64,BBBB">'),
    'Check diagram [Photo]'
  );
});

test('isSafeNoteImageSrc accepts raster data images and rejects scripts or external URLs', () => {
  assert.equal(isSafeNoteImageSrc('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeNoteImageSrc('data:image/webp;base64,UklGRg=='), true);
  assert.equal(isSafeNoteImageSrc('data:image/jpeg;base64,/9j/4AAQ'), true);
  assert.equal(isSafeNoteImageSrc('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeNoteImageSrc('javascript:alert(1)'), false);
  assert.equal(isSafeNoteImageSrc('https://example.com/tracker.png'), false);
});

test('without a DOM, stored markup is escaped rather than emitted as HTML', () => {
  // The Node test runner has no DOMParser; the browser path is an allowlist
  // walk. Either way, a stored note must never execute markup.
  assert.equal(sanitizeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.equal(sanitizeHtml('plain & simple'), 'plain &amp; simple');
});
