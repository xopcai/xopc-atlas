import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { courseRevision, scenarios, trackedChapters, promptNodes } from './course/content.mjs';
import { skillLessons } from './handbook/lessons-skills.mjs';
import { toolLessons } from './handbook/lessons-tools.mjs';

const current = JSON.parse(readFileSync(new URL('../site/data/runtime.json', import.meta.url), 'utf8'));
const sideEvidence = JSON.parse(readFileSync(new URL('./course/side-evidence.json', import.meta.url), 'utf8'));
assert.equal(current.revision, courseRevision, 'Update the reviewed course revision before freezing evidence.');
assert.equal(sideEvidence.revision, courseRevision, 'Refresh the side-journey evidence at the reviewed commit before freezing.');
const lessonRefs = Object.values({ ...skillLessons, ...toolLessons }).flatMap(lesson => [
  ...lesson.flow.map(step => step.at(-1)), ...lesson.decisions.map(step => step.at(-1)), lesson.exercise[2],
]);
const sources = new Set([
  ...Object.values(trackedChapters).flat(), ...scenarios.flatMap(scene => scene.steps.flatMap(step => step.sources)),
  ...promptNodes.map(node => node.source), ...lessonRefs,
]);
for (const key of sources) assert(current.sources[key] || sideEvidence.sources[key], `Missing source ${key}`);
const labels = new Set(promptNodes.flatMap(node => node.labels));
const { stablePrefixSha256, dynamicBeforeSha256, dynamicAfterSha256 } = current.cache;
const result = {
  revision: current.revision, date: current.date,
  sources: Object.fromEntries(Object.entries(current.sources).filter(([key]) => sources.has(key))),
  prompts: current.variants.filter(sample => ['ada', 'data-analyst'].includes(sample.id))
    .map(({ id, title, blocks }) => ({ id, title, blocks: blocks.filter(block => labels.has(block.label)) })),
  cache: { stablePrefixSha256, dynamicBeforeSha256, dynamicAfterSha256 },
  modelTurn: current.modelTurn, skillLoading: current.skillLoading, toolCalling: current.toolCalling,
};
writeFileSync(new URL('./course/baseline.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`Froze course evidence at ${result.revision.slice(0, 9)}.`);
