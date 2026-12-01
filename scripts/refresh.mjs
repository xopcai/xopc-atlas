import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceIndex } from './source-index.mjs';
import { courseRevision } from './course/content.mjs';
import { compareCourseImpact } from './course/impact.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const source = resolve(process.argv[2] ?? '../xopc');
const gitOutput = (...args) => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8' });
const git = (...args) => gitOutput(...args).trim();
const revision = git('rev-parse', 'HEAD');
assert(/^[a-f0-9]{40}$/.test(revision));
assert(!git('status', '--porcelain', '--untracked-files=no'), 'Use a clean upstream checkout so every source link identifies the rendered code.');
const date = git('show', '-s', '--format=%cs', 'HEAD');
const repository = 'https://github.com/xopcai/xopc';
const out = join(project, 'site/data/runtime.json');
const old = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;
const courseBaseline = JSON.parse(readFileSync(join(project, 'scripts/course/baseline.json'), 'utf8'));
const reference = JSON.parse(readFileSync(join(project, 'scripts/prompt-reference.json'), 'utf8'));
const scratch = mkdtempSync(join(tmpdir(), 'atlas-render-'));
const tsx = join(source, 'node_modules/.bin/tsx');
assert(existsSync(tsx), 'Install the xopc dependency workspace before refreshing.');
const sourceFile = (path, marker) => {
  const content = gitOutput('show', `HEAD:${path}`);
  const lines = content.split('\n');
  const from = marker ? lines.findIndex(line => line.includes(marker)) : -1;
  return {
    path,
    ...(from >= 0 ? { line: from + 1, excerpt: lines.slice(from, from + 13).join('\n') } : {}),
    url: `${repository}/blob/${revision}/${path}${from >= 0 ? `#L${from + 1}` : ''}`,
  };
};

const knownSources = new Map();
function getSource(path, marker) {
  const key = JSON.stringify([path, marker]);
  if (!knownSources.has(key)) knownSources.set(key, sourceFile(path, marker));
  return knownSources.get(key);
}

function segment(prompt) {
  const blocks = [];
  let current = { label: '产品身份', phase: 'stable', lines: [], paths: [sourceIndex.systemPrompt[0]] };
  const push = () => {
    if (current.lines.some(line => line.trim())) blocks.push(current);
  };
  let custom = false;
  for (const line of prompt.split('\n')) {
    if (line === '<custom_instructions>') custom = true;
    const heading = reference.headings[line.trim()];
    const topLevel = heading && !line.startsWith('###') && (!custom || line === '<custom_instructions>');
    if (topLevel || line.includes('XOPC_CACHE_BOUNDARY')) {
      push();
      current = {
        label: heading?.title ?? '缓存边界',
        phase: line.includes('XOPC_CACHE_BOUNDARY') ? 'boundary' : current.phase === 'boundary' ? 'dynamic' : current.phase,
        lines: [],
        paths: heading?.paths ?? [sourceIndex.cacheBoundary[0]],
      };
    }
    current.lines.push(line);
    if (line === '</custom_instructions>') custom = false;
  }
  push();
  return blocks.map(({ lines, paths, ...block }) => ({
    ...block, text: lines.join('\n'),
    zh: lines.map(line => reference.translations[line] ?? line).join('\n'),
    untranslated: lines.filter(line => /[a-z]{4}/i.test(line) && !reference.translations[line]).length,
    sources: paths.filter(path => /^[a-zA-Z0-9_.\/-]+$/.test(path)).filter(path => existsSync(join(source, path)))
      .map(path => {
        const match = Object.values(sourceIndex).find(([file]) => file === path);
        const { url, line } = getSource(path, match?.[1]);
        return { path, url, ...(line ? { line } : {}) };
      }),
  }));
}

try {
  const generated = JSON.parse(execFileSync(tsx, [join(project, 'scripts/render-prompts.mts'), source], {
    cwd: source, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, TZ: 'UTC', XOPC_STATE_DIR: scratch, XOPC_CONFIG_PATH: join(scratch, 'xopc.json'),
      XOPC_CONFIG: join(scratch, 'xopc.json'), XOPC_WORKSPACE: scratch, XOPC_LOG_LEVEL: 'fatal', XOPC_LOG_FILE: 'false',
      XOPC_LOG_CONSOLE: 'false' },
  }));
  const sha = value => createHash('sha256').update(value).digest('hex');
  const variants = generated.variants.map(variant => ({
    ...variant, sha256: sha(variant.prompt), chars: variant.prompt.length, blocks: segment(variant.prompt),
  }));
  const delta = old?.revision === revision ? old.delta : {
    from: old?.revision ?? null,
    variants: variants.flatMap(({ id, chars, sha256 }) => {
      const previous = old?.variants.find(item => item.id === id);
      return !previous || previous.sha256 !== sha256 ? [{ id, previousChars: previous?.chars ?? null, chars }] : [];
    }),
    removed: old?.variants.filter(item => !variants.some(variant => variant.id === item.id)).map(item => item.id) ?? [],
  };
  const data = {
    revision, date, repository, variants, delta, modelTurn: generated.modelTurn,
    skillLoading: generated.skillLoading, toolCalling: generated.toolCalling,
    sources: Object.fromEntries(Object.entries(sourceIndex).map(([name, args]) => [name, getSource(...args)])),
    cache: {
      ...generated.cache,
      stablePrefixSha256: sha(generated.cache.stablePrefix),
      stableChars: generated.cache.stablePrefix.length,
      dynamicBeforeSha256: sha(generated.cache.dynamicBefore),
      dynamicAfterSha256: sha(generated.cache.dynamicAfter),
    },
  };
  let changedFiles;
  if (courseRevision !== revision) {
    try {
      changedFiles = gitOutput('diff', '--name-only', '--no-renames', '-z', courseRevision, revision).split('\0');
    } catch {
      console.warn('Course impact unavailable. Fetch the reviewed xopc commit to compare dependencies.');
    }
  }
  data.courseImpact = compareCourseImpact(courseBaseline, data, changedFiles);
  const json = JSON.stringify(data, null, 2) + '\n';
  assert(!/\/Users\/|file:\/\/\/|\.xopc\/agents\/|\/private\/tmp\/|personal-[a-f0-9]{12}/i.test(json),
    'A host path or profile ID escaped the synthetic fixture.');
  writeFileSync(out, json);
  console.log(`xopc ${revision.slice(0, 9)} · ${variants.length} runtime samples · ${delta.variants.length} changed`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
