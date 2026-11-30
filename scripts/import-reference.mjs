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

const json = JSON.stringify(data);
assert(!/\/Users\/|file:\/\/\/|\.xopc\/agents\/|xopc\.db · agents\.profile_json|personal-[a-f0-9]{12}/i.test(json),
  'Machine-specific information remains in the export.');
const root = fileURLToPath(new URL('../', import.meta.url));
writeFileSync(`${root}/site/data/prompt-archive.json`, json + '\n');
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
