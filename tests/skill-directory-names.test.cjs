const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

test('every pack has a matching slug and a unique Cursor directory', async () => {
  const { inventory } = await import('../scripts/cursor-catalog.mjs');
  const entries = inventory();
  const training = entries['training-ingest'];
  assert.ok(training);
  const source = readFileSync(join(__dirname, '../skills', training.path, 'SKILL.md'), 'utf8');
  assert.doesNotMatch(source, /^\s*skill: data-ingestion\s*$/m);
});

test('reject collisions, invalid layouts and ambiguous invocation metadata', async t => {
  const { inventory } = await import('../scripts/cursor-catalog.mjs');
  const base = mkdtempSync(join(tmpdir(), 'cursor-catalog-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  function add(path, header) {
    const dir = join(base, 'skills', path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), '---\n' + header + '\n---\n');
  }
  add('engineering/example', 'name: example\ndisable-model-invocation: yes');
  assert.throws(() => inventory(base), /Invalid invocation/);
  add('engineering/example', 'name: example');
  add('engineering/example/absorbed/example', 'name: example');
  assert.throws(() => inventory(base), /Duplicate flattened/);
  rmSync(join(base, 'skills/engineering/example/absorbed'), { recursive: true });
  add('engineering/example/nested', 'name: nested');
  assert.throws(() => inventory(base), /Unsupported layout/);
});
