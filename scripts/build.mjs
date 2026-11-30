import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { navigation, pages } from './pages.mjs';

const here = fileURLToPath(new URL('../', import.meta.url));
const site = `${here}/site`;
const dist = `${here}/dist`;
const runtime = JSON.parse(readFileSync(`${site}/data/runtime.json`, 'utf8'));
const repo = 'https://github.com/xopcai/xopc-atlas';

mkdirSync(dist, { recursive: true });
cpSync(site, dist, { recursive: true });
cpSync(`${here}/LICENSE`, `${dist}/LICENSE`);
for (const [id, page] of Object.entries(pages)) {
  const content = page.content.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    assert(runtime.sources[name], `No source registered as ${name}`);
    return runtime.sources[name].url;
  });
  const nav = navigation.map(([key, title]) => `<a href="./${key}.html"${id === key ? ' aria-current="page"' : page.navSection === key ? ' aria-current="location"' : ''}>${title}</a>`).join('');
  const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${page.description}">
<meta name="theme-color" content="#fafbfe">
<title>${page.title}${id === 'index' ? '' : ' · xopc Atlas'}</title>
<link href="./assets/atlas.css" rel="stylesheet">
<script src="./assets/atlas.js" type="module"></script>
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
<span>xopc Atlas · 源码快照 <a href="${runtime.repository}/commit/${runtime.revision}"><code>${runtime.revision.slice(0, 9)}</code></a> · ${runtime.date}</span>
<div><a href="./updates.html">站点更新</a><a href="${repo}">站点源码</a><a href="${runtime.repository}">xopc 源码</a><a href="./LICENSE">MIT</a></div>
</div></footer></body></html>\n`;
  writeFileSync(`${dist}/${id}.html`, html);
}
writeFileSync(`${dist}/.nojekyll`, '');
console.log(`Built ${Object.keys(pages).length} pages in dist/.`);
