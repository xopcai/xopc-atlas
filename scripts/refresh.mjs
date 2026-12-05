import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildToolSources } from './tool-sources.mjs';
import { optionalSources, sourceIndex } from './source-index.mjs';
import { courseRevision } from './course/content.mjs';
import { compareCourseImpact } from './course/impact.mjs';
import { escape } from './course/views.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const source = resolve(process.argv[2] ?? '../xopc');
const gitOutput = (...args) => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8' });
const git = (...args) => gitOutput(...args).trim();
const revision = git('rev-parse', 'HEAD');
assert(/^[a-f0-9]{40}$/.test(revision));
assert(!git('status', '--porcelain', '--untracked-files=no'), 'Use a clean upstream checkout so every source link identifies the rendered code.');
const date = git('show', '-s', '--format=%cs', 'HEAD');
const repository = 'https://github.com/xopcai/xopc';
const preview = process.env.ATLAS_PREVIEW_DIR;
const published = join(project, 'site/data/runtime.json');
const out = preview ? resolve(preview, 'data/runtime.json') : published;
const old = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : JSON.parse(readFileSync(published, 'utf8'));
const assistantSources = {
  ada: ['src/assistant/prompts.ts', 'export function buildAssistantPromptSection('],
  personalIdentity: ['src/assistant/repository.ts', 'export function assistantConversationId('],
  personalContext: ['src/assistant/prompt-context.ts', 'export class AssistantPromptContext'],
  personalReplyStyle: ['src/assistant/reply-style.ts', 'export const PERSONAL_REPLY_STYLE_RULES'],
  personalReplyResult: ['src/assistant/reply-result.ts', 'export async function prepareAssistantReplyResult('],
  personalResult: ['src/agent/tools/read-task-result-tool.ts', 'export function createReadTaskResultTool('],
  taskTool: ['src/agent/tools/delegate-task-tool.ts', 'export function createDelegateTaskTool('],
  compositionReply: ['src/assistant/reply-composer.ts', 'export class AssistantReplyComposer'],
  taskTest: ['src/tasks/__tests__/assistant-delivery-benchmark.test.ts', 'describe('],
};
const assistantRenamed = existsSync(join(source, assistantSources.ada[0]));
const currentSources = assistantRenamed ? { ...sourceIndex, ...assistantSources } : sourceIndex;
const courseBaseline = JSON.parse(readFileSync(join(project, 'scripts/course/baseline.json'), 'utf8'));
const reference = JSON.parse(readFileSync(join(project, 'scripts/prompt-reference.json'), 'utf8'));
const previewTranslations = preview && resolve(preview, 'prompt-draft-translations.json');
if (previewTranslations && existsSync(previewTranslations)) {
  Object.assign(reference.translations, JSON.parse(readFileSync(previewTranslations, 'utf8')));
}
const scratch = mkdtempSync(join(tmpdir(), 'atlas-render-'));
const tsx = join(source, 'node_modules/.bin/tsx');
assert(existsSync(tsx), 'Install the xopc dependency workspace before refreshing.');
const previewSources = new Set();
const sourceFile = (path, marker) => {
  const content = gitOutput('show', `HEAD:${path}`);
  const lines = content.split('\n');
  const markers = [].concat(marker ?? []);
  const from = lines.findIndex(line => markers.some(needle => line.includes(needle)));
  const relative = `data/upstream/${path}.html`;
  if (preview && !previewSources.has(path)) {
    previewSources.add(path);
    const output = resolve(preview, relative);
    mkdirSync(dirname(output), { recursive: true });
    const rows = lines.map((line, i) => `<span id="L${i + 1}"><a href="#L${i + 1}">${i + 1}</a> ${escape(line)}</span>`).join('\n');
    writeFileSync(output, `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(path)} · xopc</title><style>body{color:#17233c;margin:1rem;font:1rem system-ui}pre{overflow:auto;padding:.8rem;background:#f2f5fa;line-height:1.55}pre span:target{background:#fff3a1}a{color:#123caa}</style>
<h1>${escape(path)}</h1><p>本地源码快照 <code>${revision}</code></p><pre>${rows}</pre></html>`);
  }
  return {
    path,
    ...(from >= 0 ? { line: from + 1, excerpt: lines.slice(from, from + 13).join('\n') } : {}),
    url: `${preview ? `./${relative}` : `${repository}/blob/${revision}/${path}`}${from >= 0 ? `#L${from + 1}` : ''}`,
  };
};

const knownSources = new Map();
const personalContextLabels = new Map([
  ['User', '用户'], ['Project', '项目'], ['Specialists (reference data)', '专家（参考数据）'],
  ['Specialists (available teammates for background delegation)', '专家（可接收后台委派）'],
  ['Connected apps', '已连接应用'], ['Delegated tasks', '已委派任务'], ['Work results', '工作结果'],
]);
function getSource(path, marker) {
  const key = JSON.stringify([path, marker]);
  if (!knownSources.has(key)) knownSources.set(key, sourceFile(path, marker));
  return knownSources.get(key);
}

function segment(prompt, agentPreset) {
  const blocks = [];
  let current = { label: '产品身份', phase: 'stable', lines: [], paths: [sourceIndex.systemPrompt[0]] };
  const push = () => {
    if (current.lines.some(line => line.trim())) blocks.push(current);
  };
  let custom = false;
  for (const line of prompt.split('\n')) {
    if (line === '<custom_instructions>') custom = true;
    const profileFile = line.match(/^## \/[^\n]+\/(AGENTS|SOUL|TOOLS)\.md$/)?.[1];
    const heading = reference.headings[line.trim()] ?? (profileFile && {
      title: { AGENTS: '工作规则 · AGENTS.md', SOUL: '角色与风格 · SOUL.md', TOOLS: '工具指引 · TOOLS.md' }[profileFile],
      paths: [profileFile !== 'AGENTS' && agentPreset ? 'src/agent/starter-agents.ts' : `docs/reference/templates/${profileFile}.md`],
    });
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
  return blocks.map(({ lines, paths, ...block }) => {
    const localize = line => reference.translations[line] ?? (block.label === '个人会话动态快照'
      ? line.replace(/^([^:]+): (?=\{)/, (match, label) => personalContextLabels.has(label) ? `${personalContextLabels.get(label)}：` : match)
      : line);
    const translated = lines.map(localize);
    return {
      ...block, text: lines.join('\n'),
      zh: translated.join('\n'),
      untranslated: lines.filter((line, index) => /[a-z]{4}/i.test(line) && line === translated[index] && !reference.translations[line]).length,
      sources: paths.map(path => assistantRenamed ? path.replace(/^src\/personal-agent\//, 'src/assistant/') : path)
        .filter(path => /^[a-zA-Z0-9_.\/-]+$/.test(path)).filter(path => existsSync(join(source, path)))
        .map(path => {
          const match = Object.values(currentSources).find(([file]) => file === path);
          const marker = path === 'src/agent/starter-agents.ts' && agentPreset ? `id: '${agentPreset}'` : match?.[1];
          const { url, line } = getSource(path, marker);
          return { path, url, ...(line ? { line } : {}) };
        }),
    };
  });
}

try {
  const generated = JSON.parse(execFileSync(tsx, [join(project, 'scripts/render-prompts.mts'), source], {
    cwd: source, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, TZ: 'UTC', XOPC_STATE_DIR: scratch, XOPC_CONFIG_PATH: join(scratch, 'xopc.json'),
      XOPC_CONFIG: join(scratch, 'xopc.json'), XOPC_WORKSPACE: scratch, XOPC_LOG_LEVEL: 'fatal', XOPC_LOG_FILE: 'false',
      XOPC_LOG_CONSOLE: 'false' },
  }));
  const sha = value => createHash('sha256').update(value).digest('hex');
  const presets = new Set(generated.builtinAgents.filter(agent => agent.kind === 'starter').map(agent => agent.id));
  const variants = generated.variants.map(variant => ({
    ...variant, sha256: sha(variant.prompt), chars: variant.prompt.length,
    blocks: segment(variant.prompt, presets.has(variant.id) ? variant.id : undefined),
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
    personalAgent: generated.personalAgent,
    builtinAgents: generated.builtinAgents.map(agent => ({
      ...agent,
      source: agent.kind === 'assistant' ? getSource(...currentSources.ada)
        : getSource('src/agent/starter-agents.ts', `id: '${agent.id}'`),
    })),
    toolSources: buildToolSources(generated.builtinAgents, (path, marker) =>
      existsSync(join(source, path)) ? getSource(path, marker) : undefined),
    ...(preview ? { localPreview: true } : {}),
    skillLoading: generated.skillLoading, toolCalling: generated.toolCalling,
    sources: Object.fromEntries([
      ...Object.entries(currentSources),
      ...Object.entries(optionalSources).filter(([, [file]]) => existsSync(join(source, file))),
    ].map(([name, args]) => [name, getSource(...args)])),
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
  assert(!/\/Users\/|file:\/\/\/|\.xopc\/agents\/|\/private\/tmp\/|(?:personal|assistant)-[a-f0-9]{12}/i.test(json),
    'A host path or profile ID escaped the synthetic fixture.');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, json);
  console.log(`xopc ${revision.slice(0, 9)} · ${variants.length} runtime samples · ${delta.variants.length} changed`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
