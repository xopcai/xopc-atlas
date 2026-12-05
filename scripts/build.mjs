import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { agentPages } from './agent-pages.mjs';
import { renderArchitectureRefresh, renderCurrentReport, renderPersonalAgent, renderPromptFallback, snapshotLabel } from './architecture-refresh.mjs';
import { chatWorkRevision, chatWorkSources } from './handbook/lessons-chat-work.mjs';
import { deliveryRevision, deliverySources } from './handbook/lessons-delivery.mjs';
import { platformRecoveryRevision, platformRecoverySources } from './handbook/lessons-platform.mjs';
import { navigation, pages } from './pages.mjs';
import { chapterPlaces } from './course/content.mjs';
import { baseline, courseAssets, courseContext, courseSources, courseUpdates, pinnedLessons, sourceDetails, verifyCourseReferences } from './course/views.mjs';
import { lessonRevision } from './handbook/index.mjs';
import { reviewPromptArchive, reviewPromptBlocks } from './prompt-translation.mjs';

const here = fileURLToPath(new URL('../', import.meta.url));
const site = `${here}/site`;
const preview = process.env.ATLAS_PREVIEW_DIR;
const dist = preview ? resolve(preview) : `${here}/dist`;
const runtime = JSON.parse(readFileSync(`${preview ? dist : site}/data/runtime.json`, 'utf8'));
assert(Boolean(preview) === Boolean(runtime.localPreview), 'Use the matching public snapshot or local preview directory.');
reviewPromptBlocks(runtime.variants);
const editorialSources = Object.fromEntries([
  [deliveryRevision, deliverySources],
  [platformRecoveryRevision, platformRecoverySources],
  [chatWorkRevision, chatWorkSources],
].flatMap(([revision, references]) => Object.entries(references).map(([key, [path, line]]) => [
  key,
  { path, line, url: `${runtime.repository}/blob/${revision}/${path}#L${line}` },
])));
const sources = { ...runtime.sources, ...editorialSources };
verifyCourseReferences(pages);
const repo = 'https://github.com/xopcai/xopc-atlas';

mkdirSync(dist, { recursive: true });
cpSync(site, dist, { recursive: true });
const archive = reviewPromptArchive(JSON.parse(readFileSync(`${site}/data/prompt-archive.json`, 'utf8')));
writeFileSync(`${dist}/data/prompt-archive.json`, `${JSON.stringify(archive)}\n`);
writeFileSync(`${dist}/data/runtime.json`, `${JSON.stringify(runtime)}\n`);
cpSync(`${here}/LICENSE`, `${dist}/LICENSE`);
mkdirSync(`${dist}/data/course`, { recursive: true });
for (const [name, sample] of [['skill-loading', { skillLoading: baseline.skillLoading }], ['tool-calling', { toolCalling: baseline.toolCalling }]]) {
  writeFileSync(`${dist}/data/course/${name}.json`, JSON.stringify({ revision: baseline.revision, ...sample }));
}
function renderSourceTrail(trail, pageSources) {
  const entries = trail.map(([label, key]) => {
    const source = pageSources[key];
    assert(source, `Missing handbook source ${key}`);
    return sourceDetails(label, source, 'handbook-source');
  }).join('');
  return `<section class="section handbook-section" id="source-reading"><div class="section-head"><h2>源码阅读顺序</h2>
    <p>按运行步骤打开实现。每个链接指向固定提交。</p></div><div class="paper handbook-source-list">${entries}</div></section>`;
}
const allPages = { ...pages, ...agentPages(runtime) };
for (const [id, page] of Object.entries(allPages)) {
  const pageSources = pinnedLessons.has(id) ? { ...sources, ...courseSources } : sources;
  const linkedContent = page.content.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    assert(pageSources[name], `No source registered as ${name}`);
    return pageSources[name].url;
  }).replace(/<!--step-source:(\w+)-->/g, (_, key) => {
    assert(pageSources[key], `Missing step source ${key}`);
    return sourceDetails('查看本步源码', pageSources[key]);
  });
  const sourced = page.sourceTrail ? linkedContent.replace('<!--source-reading-->', () => renderSourceTrail(page.sourceTrail, pageSources)) : linkedContent;
  const context = courseContext(id, page.title, id === 'system-prompt' ? baseline.revision : page.sourceTrail ? lessonRevision(id) : runtime.revision);
  const content = sourced.replace('<!--course-updates-->', () => courseUpdates(runtime))
    .replace('<!--current-personal-agent-->', () => renderPersonalAgent(runtime))
    .replace('<!--prompt-explorer-fallback-->', () => renderPromptFallback(runtime))
    .replace('<!--architecture-refresh-->', () => renderArchitectureRefresh(runtime))
    .replace('<!--current-report-->', () => renderCurrentReport(runtime))
    .replace('</header>', `</header>${context}`);
  const section = page.navSection === 'learn' || id === 'learn' ? 'journey' : chapterPlaces[id] || id === 'prompt-reference' ? 'modules' : page.navSection;
  const nav = navigation.map(([key, title]) => `<a href="./${key}.html"${id === key ? ' aria-current="page"' : section === key ? ' aria-current="location"' : ''}>${title}</a>`).join('');
  const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${page.description}">
<meta name="theme-color" content="#f7f8fa">
<title>${page.title}${id === 'index' ? '' : ' · xopc Atlas'}</title>
<link href="./assets/atlas.css" rel="stylesheet">
<script src="./assets/atlas.js" type="module"></script>
${courseAssets}
${page.extraAssets ?? ''}
</head><body>
<a href="#main" class="skip">跳到正文</a>
<header class="site-header"><div class="shell bar">
<a class="brand" href="./index.html"><span class="mark" aria-hidden="true">x</span>xopc Atlas</a>
<nav class="nav" aria-label="章节">${nav}</nav>
<a class="github-link" href="${repo}">GitHub</a>
</div></header>
<main id="main" class="shell">${content}</main>
<footer class="site-footer"><div class="shell foot">
<span>xopc Atlas · ${snapshotLabel(runtime)} · ${runtime.date}</span>
<div><a href="./updates.html">站点更新</a><a href="${repo}">站点源码</a><a href="${runtime.repository}">xopc 源码</a><a href="./LICENSE">MIT</a></div>
</div></footer></body></html>\n`;
  writeFileSync(`${dist}/${id}.html`, html);
}
writeFileSync(`${dist}/.nojekyll`, '');
console.log(`Built ${Object.keys(allPages).length} pages ${preview ? 'for the local preview' : 'in dist/'}.`);
