import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

export function inventory(base = root) {
  const skills = join(base, 'skills');
  const entries = new Map();
  function visit(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, item.name);
      if (item.isSymbolicLink()) throw Error('Unexpected symlink: ' + file);
      if (item.isDirectory()) {
        visit(file);
        continue;
      }
      if (item.name !== 'SKILL.md') continue;
      const parts = relative(skills, dir).split(sep);
      if (parts.length !== 2 && !(parts.length === 4 && parts[2] === 'absorbed')) {
        throw Error('Unsupported layout: ' + file);
      }
      const name = parts.at(-1);
      const header = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
        .match(/^---\n([\s\S]*?)\n---(?:\n|$)/)?.[1];
      const names = [...(header ?? '').matchAll(/^name:[ \t]*(.+)$/gm)];
      if (names.length !== 1 || names[0][1].trim().replace(/^(['"])(.*)\1$/, '$2') !== name) {
        throw Error('Expected frontmatter name ' + name + ' in ' + file);
      }
      if (entries.has(name)) throw Error('Duplicate flattened name: ' + name);
      const flags = [...header.matchAll(/^disable-model-invocation:(.*)$/gm)];
      const flag = flags[0]?.[1].trim() ?? 'false';
      if (flags.length > 1 || !['true', 'false'].includes(flag)) {
        throw Error('Invalid invocation flag: ' + file);
      }
      entries.set(name, { path: parts.join('/'), manual: flag === 'true' });
    }
  }
  visit(skills);
  return Object.fromEntries([...entries].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

// A reserved profile must never fall back to the compatibility selection.
export function selectProfile(name, base = root) {
  const config = JSON.parse(readFileSync(join(base, 'integrations/profiles.json'), 'utf8'));
  if (name !== 'compatibility') {
    const reason = Object.hasOwn(config.reserved, name) ? 'Reserved' : 'Unknown';
    throw Error(reason + ' profile: ' + name);
  }
  const entries = inventory(base);
  for (const [mode, manual] of [['manual', true], ['automatic', false]]) {
    const paths = Object.values(entries).filter(item => item.manual === manual).map(item => item.path).sort();
    if (JSON.stringify(paths) !== JSON.stringify(config.compatibility[mode])) {
      throw Error('Review compatibility profile changes for ' + mode + ' skills');
    }
  }
  for (const pack of Object.values(config.reserved).flat()) {
    if (Object.hasOwn(entries, pack)) throw Error('Reserved pack in discovery: ' + pack);
  }
  return entries;
}
