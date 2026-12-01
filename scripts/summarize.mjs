import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../site/data/runtime.json', import.meta.url)));
console.log('## xopc Atlas snapshot\n');
console.log(`[\`${data.revision.slice(0, 9)}\`](${data.repository}/commit/${data.revision}) · ${data.date} · ${data.variants.length} prompt samples\n`);
if (data.delta.from) console.log(`Compared with \`${data.delta.from.slice(0, 9)}\`\n`);
for (const item of data.delta.variants) {
  console.log(`- ${item.id} · ${item.previousChars ?? 'new'} → ${item.chars} characters`);
}
for (const id of data.delta.removed) console.log(`- ${id} · removed`);

if (data.courseImpact) {
  console.log('\n## Courses to review\n');
  const entries = Object.entries(data.courseImpact.chapters);
  if (data.courseImpact.status === 'unavailable') console.log('Course baseline unavailable for comparison.');
  else if (!entries.length) console.log('No tracked course dependencies or fixtures changed.');
  for (const [id, result] of entries) {
    const reasons = [...result.paths.map(path => `\`${path}\``), ...(result.fixtureChanged ? ['runtime fixture changed'] : [])];
    console.log(`- ${id} · ${reasons.join(', ')}`);
  }
}
