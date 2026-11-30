import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../site/data/runtime.json', import.meta.url)));
console.log('## xopc Atlas snapshot\n');
console.log(`[\`${data.revision.slice(0, 9)}\`](${data.repository}/commit/${data.revision}) · ${data.date} · ${data.variants.length} prompt samples\n`);
if (data.delta.from) console.log(`Compared with \`${data.delta.from.slice(0, 9)}\`\n`);
for (const item of data.delta.variants) {
  console.log(`- ${item.id} · ${item.previousChars ?? 'new'} → ${item.chars} characters`);
}
for (const id of data.delta.removed) console.log(`- ${id} · removed`);
