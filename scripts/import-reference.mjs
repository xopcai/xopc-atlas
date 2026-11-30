import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
assert(source, 'Pass the original bilingual HTML file.');
const input = readFileSync(source, 'utf8');
const embedded = /<script\b[^>]*\bid="report-data"[^>]*>([\s\S]*?)<\/script>/.exec(input);
assert(embedded, 'The reference HTML does not contain the atlas data.');
const data = JSON.parse(embedded[1]);

for (const agent of [...data.agents, ...data.special]) {
  delete agent.local;
  for (const mode of agent.modes) {
    delete mode.local;
    assert(mode.standard, 'Every retained mode must have a standard sample.');
  }
}
delete data.counts.local;
delete data.defaultAgent;
for (const [key, value] of Object.entries(data.sources)) {
  if (!/^(src|extensions|docs|packages)\//.test(value.path)) {
    delete data.sources[key];
    continue;
  }
  delete value.href;
}
const keep = refs => refs.filter(ref => Object.hasOwn(data.sources, ref));
for (const entry of [...data.flow, ...data.helpers, ...Object.values(data.meta)]) entry.refs = keep(entry.refs);
for (const agent of [...data.agents, ...data.special]) {
  for (const mode of agent.modes) {
    for (const block of mode.standard.blocks) block.refs = keep(block.refs);
  }
}

const json = JSON.stringify(data).replaceAll('<', '\\u003c');
const portable = input.replace(embedded[0], () => `<script type="application/json" id="report-data">${json}</script>`)
  .replace('<div class="wordmark"><span class="mark" aria-hidden="true">x</span>xopc</div>',
    '<a class="wordmark" href="./system-prompt.html"><span class="mark" aria-hidden="true">x</span>xopc Atlas · 系统提示词</a>')
  .replace('按 Agent 查看系统提示词，中英对照，从每个区块追到配置来源和源码行。',
    '归档版 · 按 Agent 查看系统提示词，中英对照，从每个区块追到配置来源和源码行。')
  .replace("' · 含本地改动'", "' · 历史工作区快照'")
  .replace('由仓库构建器生成的本地示例', '由仓库构建器生成的标准示例')
  .replace('中文译文由本机生成。', '中文译文来自归档图谱。')
  .replace('摘录与行号对应生成时的工作区。', '摘录与行号对应历史快照。有 GitHub 链接时可查看相应版本。');
assert(!/\/Users\/|file:\/\/|\.xopc\/agents\/|xopc\.db · agents\.profile_json|personal-[a-f0-9]{12}/i.test(portable),
  'Machine-specific information remains in the export.');
const root = fileURLToPath(new URL('../', import.meta.url));
writeFileSync(`${root}/site/prompt-reference.html`, portable);
const headings = new Map();
const translations = new Map();
for (const agent of [...data.agents, ...data.special]) {
  for (const mode of agent.modes) {
    for (const block of mode.standard.blocks) {
      const lines = block.text.split('\n');
      const zh = block.zh.split('\n');
      const title = lines[0]?.trim();
      if (title && (title.startsWith('#') || title.startsWith('<'))) {
        const paths = [...new Set([...block.refs, ...data.meta[block.id].refs].map(ref => data.sources[ref].path))];
        if (!headings.has(title)) headings.set(title, { title: data.meta[block.id].title, paths, block: block.id });
      }
      if (lines.length === zh.length) {
        lines.forEach((line, i) => {
          if (line.trim() && zh[i]?.trim() && !translations.has(line)) translations.set(line, zh[i]);
        });
      }
    }
  }
}
writeFileSync(`${root}/scripts/prompt-reference.json`, JSON.stringify({
  headings: Object.fromEntries(headings), translations: Object.fromEntries(translations),
}, null, 2) + '\n');
