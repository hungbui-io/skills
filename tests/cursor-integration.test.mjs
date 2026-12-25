import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inventory, selectProfile } from '../scripts/cursor-catalog.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const profiles = JSON.parse(read('integrations/profiles.json'));
const lock = JSON.parse(read('integrations/upstreams.lock.json'));
const catalog = inventory();
const entries = Object.values(catalog);

test('compatibility preserves each path and invocation mode', () => {
  assert.deepEqual(selectProfile('compatibility'), catalog);
  assert.throws(() => selectProfile('unknown'), /Unknown profile/);
  for (const name of Object.keys(profiles.reserved)) {
    assert.throws(() => selectProfile(name), /Reserved profile/);
  }
});

test('bucket indexes and plugin include exactly their intended top-level packs', () => {
  const top = entries.map(item => item.path).filter(path => path.split('/').length === 2);
  for (const bucket of ['engineering', 'productivity', 'misc', 'in-progress', 'deprecated']) {
    const index = read('skills/' + bucket + '/README.md');
    const links = [...index.matchAll(/\]\(\.\/([^/]+)\/SKILL\.md\)/g)];
    assert.deepEqual(links.map(m => bucket + '/' + m[1]).sort(),
      top.filter(path => path.startsWith(bucket + '/')).sort(), bucket);
  }
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'));
  assert.deepEqual(plugin.skills.sort(), top.filter(path => /^(engineering|productivity)\//.test(path))
    .map(path => './skills/' + path).sort());
});

test('upstreams are pinned references only, with one decision per skill', () => {
  const expected = [];
  for (const [prefix, count, repo] of [['SP', 15, 'obra/superpowers'], ['AN', 19, 'anthropics/skills']]) {
    assert.equal(lock.sources[prefix].repository, repo);
    assert.match(lock.sources[prefix].commit, /^[0-9a-f]{40}$/);
    for (let i = 1; i <= count; i++) expected.push(prefix + String(i).padStart(2, '0'));
  }
  assert.deepEqual(lock.entries.map(entry => entry.id), expected);
  const seen = new Set();
  for (const { id, name, usage, target } of lock.entries) {
    const key = id.slice(0, 2) + '/' + name;
    assert.match(name, /^[a-z0-9-]+$/);
    assert.ok(!seen.has(key), key);
    seen.add(key);
    assert.equal(usage, 'reference-only');
    if (Object.hasOwn(profiles.reserved, target)) {
      assert.ok(profiles.reserved[target].includes(name), name);
    } else {
      assert.ok(Object.hasOwn(catalog, target) || ['deferred', 'downstream verification'].includes(target)
        || profiles.reserved['engineering-additions'].includes(target), target);
    }
  }
});

test('router separates small edits, manual recommendations and provider configuration', () => {
  const router = read('skills/engineering/ask-matt/SKILL.md');
  for (const phrase of ['typo', 'explicit invocation', 'model provider', 'MCP server', 'file format']) {
    assert.ok(router.includes(phrase), phrase);
  }
  for (const name of ['experimental-design', 'ml-security']) {
    const source = read('skills/' + catalog[name].path + '/SKILL.md');
    const description = source.match(/^description: (.*(?:\n  .*)*)/m)[1];
    assert.ok(description.length <= 1024, name);
  }
});
