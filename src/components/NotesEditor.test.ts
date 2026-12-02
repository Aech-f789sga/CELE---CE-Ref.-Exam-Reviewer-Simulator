import test from 'node:test';
import assert from 'node:assert/strict';
import { notePreview, sanitizeHtml } from './NotesEditor';

test('a note preview reads as plain text, not markup', () => {
  assert.equal(
    notePreview('<h2>Review plan</h2><ul><li>Item&nbsp;one</li><li>Item two</li></ul>'),
    'Review plan Item one Item two'
  );
  assert.equal(notePreview(''), '');
  assert.equal(notePreview('<p><br></p>'), '');
});

test('without a DOM, stored markup is escaped rather than emitted as HTML', () => {
  // The Node test runner has no DOMParser; the browser path is an allowlist
  // walk. Either way, a stored note must never execute markup.
  assert.equal(sanitizeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.equal(sanitizeHtml('plain & simple'), 'plain &amp; simple');
});
