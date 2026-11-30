import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { pages } from './pages.mjs';

const from = name => new URL(`../${name}`, import.meta.url);
const read = name => readFileSync(from(name), 'utf8');
const data = JSON.parse(read('site/data/runtime.json'));
const archive = read('site/data/prompt-archive.json');
const revision = data.revision;
const hash = text => createHash('sha256').update(text).digest('hex');
const localData = /\/Users\/|file:\/\/\/|\.xopc\/agents\/|\/private\/tmp\/|personal-[a-f0-9]{12}/i;

test('runtime snapshot has reconstructed prompts with commit-pinned source links', () => {
  assert.match(revision, /^[a-f0-9]{40}$/);
  assert(data.variants.length >= 10);
  for (const sample of data.variants) {
    assert.equal(sample.chars, sample.prompt.length);
    assert.equal(sample.sha256, hash(sample.prompt));
    assert.equal(sample.blocks.map(block => block.text).join('\n'), sample.prompt);
    for (const block of sample.blocks) {
      assert(block.zh);
      for (const ref of block.sources) assert(ref.url.includes(`/blob/${revision}/`));
    }
  }
  assert(data.variants.find(sample => sample.id === 'ada').prompt.includes('## Personal Coordination'));
  assert(data.variants.find(sample => sample.id === 'data-analyst').prompt.includes('## Execution Bias'));
  assert(data.variants.find(sample => sample.id === 'ada-en').prompt.includes('fixed English'));
  for (const source of Object.values(data.sources)) assert(source.url.includes(`/blob/${revision}/`));
});

test('the cache comparison changes the dynamic project and keeps the stable fingerprint', () => {
  const { cache } = data;
  assert.equal(cache.stablePrefixSha256, hash(cache.stablePrefix));
  assert.equal(cache.dynamicBeforeSha256, hash(cache.dynamicBefore));
  assert.equal(cache.dynamicAfterSha256, hash(cache.dynamicAfter));
  assert.notEqual(cache.dynamicBeforeSha256, cache.dynamicAfterSha256);
  assert(cache.dynamicBefore.includes('January'));
  assert(cache.dynamicAfter.includes('February'));
  assert(!cache.stablePrefix.includes('Atlas demo · January'));
});

test('the complete archive preserves bilingual samples and resolvable in-page sources', () => {
  const snapshot = JSON.parse(archive);
  const modes = [...snapshot.agents, ...snapshot.special].flatMap(agent => agent.modes);
  assert.equal(modes.length, 15);
  assert.equal(snapshot.flow.length, 15);
  assert.equal(snapshot.helpers.length, 31);
  const refs = [];
  for (const mode of modes) {
    assert(!mode.local);
    assert(mode.standard.raw && mode.standard.rawZh);
    refs.push(...mode.standard.blocks.flatMap(block => block.refs));
  }
  refs.push(...[...snapshot.flow, ...snapshot.helpers, ...Object.values(snapshot.meta)].flatMap(entry => entry.refs));
  assert(refs.every(ref => Object.hasOwn(snapshot.sources, ref)));
  assert(Object.values(snapshot.sources).every(source => !source.href && source.lines.length));
});

test('public build uses Atlas navigation, excludes host paths, and resolves project links', () => {
  assert(!localData.test(archive));
  assert(!localData.test(read('site/data/runtime.json')));
  execFileSync(process.execPath, [fileURLToPath(from('scripts/build.mjs'))]);
  for (const id of Object.keys(pages)) {
    const page = read(`dist/${id}.html`);
    assert(!page.includes('{{'));
    assert.equal([...page.matchAll(/aria-current="page"/g)].length, ['updates', 'prompt-reference'].includes(id) ? 0 : 1);
    for (const match of page.matchAll(/(?:href|src)="\.\/([^"#?]+)"/g)) {
      assert(existsSync(from(`dist/${match[1]}`)), `Missing link from ${id} to ${match[1]}`);
    }
  }
  const page = read('dist/prompt-reference.html');
  assert.match(page, /class="site-header"/);
  assert.match(page, /href="\.\/system-prompt\.html" aria-current="location"/);
  assert.match(page, /id="source-dialog"/);
  assert.match(page, /src="\.\/assets\/prompt-reference\.js"/);
  assert(!page.includes('id="report-data"'));
  assert.equal(read('dist/data/prompt-archive.json'), archive);
});
