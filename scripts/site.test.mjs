import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { navigation, pages } from './pages.mjs';
import { agentPages } from './agent-pages.mjs';
import { lessonIds } from './handbook/index.mjs';
import { chatWorkLessons, chatWorkRevision } from './handbook/lessons-chat-work.mjs';
import { deliveryLessons, deliveryRevision } from './handbook/lessons-delivery.mjs';
import { platformRecoveryRevision } from './handbook/lessons-platform.mjs';
import { courseRevision, promptNodes, scenarios } from './course/content.mjs';
import { compareCourseImpact } from './course/impact.mjs';
import { baseline, escape, pinnedLessons, sideEvidence } from './course/views.mjs';
import { localAppRevision } from './local-app-pages.mjs';
import { reviewPromptArchive } from './prompt-translation.mjs';
import { recomputeBenchmark } from './course/measure.mjs';

const from = name => new URL(`../${name}`, import.meta.url);
const read = name => readFileSync(from(name), 'utf8');
const data = JSON.parse(read('site/data/runtime.json'));
const archive = read('site/data/prompt-archive.json');
const revision = data.revision;
const hash = text => createHash('sha256').update(text).digest('hex');
const localData = /\/Users\/|file:\/\/\/|\.xopc\/agents\/|\/private\/tmp\/|(?:personal|assistant)-[a-f0-9]{12}/i;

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
  const ada = data.variants.find(sample => sample.id === 'ada');
  const unified = data.personalAgent?.mode === 'unified';
  assert(ada.prompt.includes(unified ? '## Personal Assistant' : '## Personal Coordination'));
  assert(ada.blocks.find(block => block.label === (unified ? '个人助理' : '自定义指令')).sources.some(source => /^src\/(?:personal-agent|assistant)\/prompts\.ts$/.test(source.path)));
  const snapshot = ada.blocks.find(block => block.label === '个人会话动态快照');
  assert.equal(snapshot.phase, 'dynamic');
  assert.match(snapshot.text, /Specialists[^\n]+data-analyst/);
  assert(data.cache.dynamicBefore.includes(snapshot.text.trim()));
  assert(!data.localPreview);
  assert(data.variants.find(sample => sample.id === 'data-analyst').prompt.includes('## Execution Bias'));
  assert.match(data.variants.find(sample => sample.id === 'ada-en').prompt, /Write all user-facing prose in English\./);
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
  for (const id of Object.keys({ ...pages, ...agentPages(data) })) {
    const page = read(`dist/${id}.html`);
    assert(!page.includes('{{'));
    assert.equal([...page.matchAll(/aria-current="page"/g)].length, navigation.some(([key]) => key === id) ? 1 : 0);
    for (const match of page.matchAll(/(?:href|src)="\.\/([^"#?]+)"/g)) {
      assert(existsSync(from(`dist/${match[1]}`)), `Missing link from ${id} to ${match[1]}`);
    }
  }
  for (const id of lessonIds) {
    const lesson = read(`dist/${id}.html`);
    for (const section of ['flow', 'example', 'decisions', 'source-reading', 'exercise', 'related']) {
      assert(lesson.includes(`id="${section}"`), `${id} is missing ${section}`);
    }
    assert(lesson.includes('解说核验'));
    assert(lesson.includes('查看对应提交的文件'));
    const sourceRevision = id === 'reliability' || id === 'discussion-recording' ? platformRecoveryRevision
      : Object.hasOwn(chatWorkLessons, id) ? chatWorkRevision
        : pinnedLessons.has(id) ? courseRevision
          : Object.hasOwn(deliveryLessons, id) ? deliveryRevision : revision;
    assert((lesson.match(new RegExp(`/blob/${sourceRevision}/`, 'g')) ?? []).length >= 5);
  }
  const page = read('dist/prompt-reference.html');
  assert.match(page, /class="site-header"/);
  assert.match(page, /href="\.\/modules\.html" aria-current="location"/);
  assert.match(page, /id="source-dialog"/);
  assert.match(page, /src="\.\/assets\/prompt-reference\.js"/);
  assert(!page.includes('id="report-data"'));
  assert.deepEqual(JSON.parse(read('dist/data/prompt-archive.json')), reviewPromptArchive(JSON.parse(archive)));
});

test('the built-in Agent directory pairs each prompt with observed tool phases and preset sources', () => {
  const agents = data.builtinAgents;
  assert(agents.some(agent => agent.kind === 'assistant'));
  assert(agents.some(agent => agent.kind === 'starter'));
  const directory = read('dist/agents.html');
  for (const agent of agents) {
    const page = read(`dist/agent-${agent.id}.html`);
    assert(directory.includes(`agent-${agent.id}.html#tools`));
    assert(page.includes(agent.source.url));
    assert.equal(new Set(agent.tools.map(tool => tool.name)).size, agent.tools.length);
    assert(agent.tools.some(tool => tool.phase === 'first'));
    assert.equal((page.match(/data-agent-tool>/g) ?? []).length, agent.tools.length);
    for (const name of agent.variants) assert(data.variants.some(variant => variant.id === name));
    if (agent.kind === 'starter') {
      const prompt = data.variants.find(variant => variant.id === agent.id);
      assert(prompt.blocks.find(block => block.label.includes('SOUL.md')).sources.some(ref => ref.url === agent.source.url));
    }
  }
  const ada = agents.find(agent => agent.kind === 'assistant');
  assert(data.personalAgent.exclusiveTools.every(name => ada.tools.some(tool => tool.name === name)));
  assert(ada.tools.some(tool => tool.name === 'tool_search' && tool.phase === 'first'));
});

test('Agent comparison exports both agents’ prompt blocks and precise tool source anchors', () => {
  const page = read('dist/agent-compare.html');
  assert.match(page, /href="\.\/agents\.html" aria-current="location"/);
  const payload = JSON.parse(page.match(/id="compare-data">([^<]*)<\/script>/)[1]);
  assert.deepEqual(payload.agents.map(agent => agent.id), data.builtinAgents.map(agent => agent.id));
  for (const agent of payload.agents) {
    assert.match(read(`dist/agent-${agent.id}.html`), /agent-compare\.html\?left=/);
    for (const block of agent.blocks) assert(block.text && block.zh && Array.isArray(block.sources));
    for (const tool of agent.tools) assert(Object.hasOwn(payload.sources, tool.name));
  }
  for (const [name, tools] of Object.entries(payload.sources)) {
    for (const ref of Object.values(tools)) {
      assert(ref.line > 0, name);
      assert.equal(ref.url, `${data.repository}/blob/${revision}/${ref.path}#L${ref.line}`);
    }
  }
  assert.equal(payload.sources.read_file.definition.path, 'src/agent/tools/read.ts');
  assert.equal(payload.sources.delegate_task.assembly.path, 'src/agent/tools/factory.ts');
  assert.equal(payload.sources.tool_search.assembly.path, 'src/agent/embedded/session-runner.ts');
  assert.equal(payload.sources.xopc_tool_execute.definition.path, 'src/agent/external-tools/gateway-tools.ts');
});

test('current Personal Agent and recent architecture open their matching source snapshot', () => {
  const prompt = read('dist/system-prompt.html');
  assert(prompt.indexOf('id="current-ada"') < prompt.indexOf('id="prompt-assembly"'));
  assert(prompt.includes(data.sources.ada.url));
  const architecture = read('dist/architecture-latest.html');
  for (const [id, key] of [['catalog', 'agentStore'], ['calendar', 'calendarRuntime'], ['project-context', 'projectContextItems'], ['browser-tab', 'embeddedBrowser']]) {
    assert(architecture.includes(`id="${id}"`));
    assert(architecture.includes(data.sources[key].url));
  }
  const report = read('dist/personal-report.html');
  assert(report.includes('id="current-report"'));
  assert(report.includes(data.sources.personalReplyResult.url));
  assert(report.includes(`<strong>${data.personalAgent.report.inlineLimit}</strong>`));
});

test('Local App docs publish the same runnable example files and pinned SDK references', () => {
  const guide = read('dist/local-apps.html');
  const sdk = read('dist/local-app-sdk.html');
  const example = file => read(`scripts/examples/local-app-reading-list/${file}`);
  for (const file of ['collections.json', 'index.html', 'app.js', 'styles.css', 'acceptance.json']) {
    assert(guide.includes(`<code>${escape(example(file).trimEnd())}</code>`), file);
  }
  const [{ name }] = JSON.parse(example('collections.json'));
  assert(example('app.js').includes(`client.records.upsert('${name}'`));
  for (const { steps } of JSON.parse(example('acceptance.json')).scenarios) {
    for (const { target } of steps.filter(step => step.target)) {
      assert(example('index.html').includes(`data-xopc-test-id="${target}"`), target);
    }
  }
  assert(sdk.includes(`/blob/${localAppRevision}/packages/extension-ui-sdk/src/types.ts#L82`));
  for (const [page, crossLink, anchor] of [[guide, 'local-app-sdk', 'capabilities'], [sdk, 'local-apps', 'example']]) {
    assert(page.includes(`href="./${crossLink}.html#${anchor}"`));
    assert(read(`dist/${crossLink}.html`).includes(`id="${anchor}"`));
  }
  assert.match(read('dist/index.html'), /href="\.\/local-apps\.html">应用开发/);
});

test('the model turn fixture uses a real tool and keeps only paired model history', () => {
  const { rows, first, continued, tool } = data.modelTurn;
  assert.equal(rows.length, 4);
  assert.equal(rows[1].kind, 'context');
  assert.deepEqual(first, [rows[0]]);
  assert.deepEqual(continued.map(message => message.role), ['user', 'assistant', 'toolResult']);
  const [call] = continued[1].content;
  assert.equal(call.id, continued[2].toolCallId);
  assert.equal(continued[1].content.length, 1);
  assert(!JSON.stringify(continued).includes('合成审计事件'));
  assert(JSON.stringify(continued[2].content).includes('2026-01-15,50'));
  assert.equal(tool.name, 'read_file');
  assert(tool.parameters.required.includes('path'));
});

test('Skill lesson exercises real source precedence, visibility, catalog, and on-demand reads', () => {
  const sample = data.skillLoading;
  assert.equal(sample.untrusted.origin, 'xopc-global');
  assert.equal(sample.trusted.origin, 'agents-workspace');
  assert(sample.trusted.priority > sample.untrusted.priority);
  assert.equal(sample.catalogLocation, 'stable-prefix');
  assert(sample.catalog.includes('<available_skills>'));
  assert(sample.catalog.includes(sample.skill));
  assert(!sample.catalog.includes('Verify the two monthly totals'));
  assert.equal(sample.denial, 'skill_agent_denied');
  assert(sample.markdown.includes('Verify the two monthly totals'));
});

test('Tool lesson captures deferred activation, the paired Provider result, and schema rejection', () => {
  const { eligible, offered, search, call, events, readDefinition, toolResult, transcript, rejected } = data.toolCalling;
  assert.equal(eligible.find(tool => tool.name === 'data_batch')?.exposure, 'deferred');
  assert.equal(search.name, 'tool_search');
  assert(offered.first.includes('read_file') && offered.first.includes('tool_search'));
  assert(!offered.first.includes('data_batch'));
  assert(offered.afterSearch.includes('data_batch'));
  assert(readDefinition.parameters.required.includes('path'));
  assert.equal(toolResult.type, 'function_call_output');
  assert.equal(toolResult.call_id, call.call_id);
  assert.match(toolResult.output, /January report is ready/);
  assert.equal(transcript.toolCallId.split('|')[0], call.call_id);
  assert(events.some(event => event.type === 'tool_execution_end' && event.toolCallId === transcript.toolCallId && event.isError === false));
  assert.deepEqual(rejected.allowedTools, ['read_file']);
  assert.equal(rejected.result.call_id, rejected.call.call_id);
  assert.match(rejected.result.output, /path: missing/);
  assert(rejected.events.some(event => event.type === 'tool_execution_end' && event.isError === true));
});

test('the course connects every step to a real chapter anchor and bundled evidence', () => {
  assert.equal(baseline.revision, courseRevision);
  assert(!localData.test(read('scripts/course/baseline.json')));
  const journey = read('dist/journey.html');
  const home = read('dist/index.html');
  assert(home.indexOf('reading-catalog') < home.indexOf('id="product-overview"'));
  assert.match(home, /<aside class="map-inspector" aria-label="模块详情">/);
  for (const { id, steps } of scenarios) {
    assert(journey.includes(`data-scene-link="${id}"`));
    for (const step of steps) {
      const start = journey.indexOf(`id="${step.id}" data-step-panel`);
      assert(start !== -1);
      const panel = journey.slice(start, journey.indexOf('</article>', start));
      assert.match(panel, new RegExp(`<nav class="course-step-controls"[\\s\\S]+href="#receipt-${step.id}" data-read-evidence[\\s\\S]+id="receipt-${step.id}"`));
      for (const [, href] of step.links) {
        const [file, anchor] = href.split('#');
        const target = read(`dist/${file}`);
        if (anchor) assert(target.includes(`id="${anchor}"`), href);
      }
    }
  }
  assert.match(journey, /真实运行时样本 · 脚本化模型响应/);
  assert.match(journey, /示意 · 合成案例预期/);
  assert.match(read('dist/tool-calling.html'), /data-course-location="connections\/discover"/);
  assert.match(read('dist/system-prompt.html'), /section=coord/);
  for (const [page, key] of [['skill-loading', 'skillLoading'], ['tool-calling', 'toolCalling']]) {
    const fixture = JSON.parse(read(`dist/data/course/${page}.json`));
    assert.equal(fixture.revision, courseRevision);
    assert.deepEqual(fixture[key], baseline[key]);
  }
});

test('course Prompt links land on the chosen Agent block, and reviewed Chinese preserves the original', () => {
  const published = JSON.parse(read('dist/data/prompt-archive.json'));
  const original = JSON.parse(archive);
  const page = read('dist/system-prompt.html');
  for (const node of promptNodes) {
    for (const [id, hash] of Object.entries(node.archive)) {
      const query = new URLSearchParams(hash);
      const agent = published.agents.find(item => item.key === query.get('agent'));
      assert(agent.modes[0].standard.blocks.some(block => block.id === query.get('section')));
      assert(page.includes(`courseStep=prompt-${node.id}&amp;courseAgent=${id}#${hash.replaceAll('&', '&amp;')}`));
    }
  }
  const executionBlock = snapshot => snapshot.agents.find(agent => agent.key === 'data-analyst').modes[0].standard.blocks.find(block => block.id === 'exec');
  assert.equal(executionBlock(published).text, executionBlock(original).text);
  assert.match(executionBlock(published).zh, /## 执行倾向/);
  assert(!read('dist/data/runtime.json').includes('死刑偏见'));
  assert(!page.includes('死刑偏见'));
});

test('the course and mechanism panels include source snippets and contextual return links', () => {
  const journey = read('dist/journey.html');
  const step = journey.slice(journey.indexOf('id="execute"'), journey.indexOf('id="deliver"'));
  assert.match(step, /查看源码片段[\s\S]+beforeToolCall/);
  assert.match(step, /src\/agent\/embedded\/run-turn\.ts#L913/);
  for (const name of ['tool-calling', 'skill-loading']) {
    const chapter = read(`dist/${name}.html`);
    assert.match(chapter, /class="course-context"/);
    assert.match(chapter, /class="course-menu handbook-step-menu"/);
    assert.match(chapter, /查看本步源码[\s\S]+<pre class="course-code">/);
  }
});

test('the branch receipts reflect the matching journey and anchored implementation', () => {
  assert.equal(sideEvidence.revision, courseRevision);
  assert(!localData.test(read('scripts/course/side-evidence.json')));
  for (const { url } of Object.values(sideEvidence.sources)) assert(url.includes(`/blob/${courseRevision}/`));
  assert.deepEqual(sideEvidence.chat.replay.frames.map(event => event.seq), [2, 3]);
  assert.equal(sideEvidence.chat.gap.frames[0].kind, 'realtime.gap');
  assert.equal(sideEvidence.automation.trigger.queuedStatus, 'queued');
  assert(sideEvidence.automation.events.includes('run.completed'));
  assert.equal(sideEvidence.automation.completion.status, 'succeeded');
  assert.equal(sideEvidence.automation.completion.deliveryRecords, 0);
  assert.equal(sideEvidence.automation.completion.nextRunScheduled, true);
  assert.equal(sideEvidence.report.long.mimeType, 'text/html');
  assert.equal(sideEvidence.accounts.ambiguous.selectedAccount, null);
  assert.equal(sideEvidence.accounts.explicit.selectedAccount, 'account-b');
  assert.equal(sideEvidence.accounts.missing.selectedAccount, null);
  assert.equal(sideEvidence.artifact.received.sha256, sideEvidence.artifact.download.expectedSha256);
  assert.equal(sideEvidence.artifact.received.size, sideEvidence.artifact.download.expectedSize);
  const journey = read('dist/journey.html');
  const report = journey.slice(journey.indexOf('id="report"'), journey.indexOf('data-scene="connections"'));
  assert.match(report, /发布巡检完成/);
  assert(!report.includes('二月 210'));
  assert.match(read('dist/session-recovery.html'), /游标过旧的缺口回执/);
  assert.match(read('dist/devices.html'), /产物上传与回读核验/);
});

test('course impact reports unrelated source changes separately from changed evidence', () => {
  const latest = structuredClone({ ...baseline, revision: '1'.repeat(40) });
  const connectorPath = baseline.sources.connectorPreflight.path;
  latest.toolCalling.answer = 'A changed fixture';
  const result = compareCourseImpact(baseline, latest, [connectorPath, 'unrelated.txt']);
  assert.deepEqual(result, { status: 'compared', chapters: {
    'tool-calling': { paths: [], fixtureChanged: true },
    connections: { paths: [connectorPath], fixtureChanged: false },
  } });
  assert.equal(compareCourseImpact(baseline, latest).status, 'unavailable');
});

test('the public A/B example includes historical metrics and separate delivery criteria', () => {
  const ab = JSON.parse(read('site/data/ada-ab-summary.json'));
  assert.equal(ab.fixtureCases.length * 2, ab.pairs);
  const recomputed = recomputeBenchmark(ab.samples);
  assert.equal(recomputed.pairs, ab.pairs);
  assert.equal(recomputed.pairedForegroundMsDeltaMedian, ab.pairedForegroundMsDeltaMedian);
  for (const arm of ['A', 'B']) {
    for (const [key, result] of Object.entries(recomputed.arms[arm])) assert.equal(result, ab.arms[arm][key], `${arm} ${key}`);
  }
  assert(ab.arms.B.overallTokens < ab.arms.A.overallTokens);
  assert.equal(ab.delivery.length, 2);
  for (const { arms } of ab.delivery) {
    assert(arms.every(arm => arm.deliveredCorrectValues));
    assert.equal(arms.filter(arm => arm.hostVerificationPassed).length, 1);
  }
  assert.match(read('dist/practice.html'), /data-copy-study="coach-brief"/);
  assert.match(read('dist/benchmark.html'), /下载公开教学数据 JSON/);
});
