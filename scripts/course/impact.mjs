import { courseRevision, promptNodes, trackedChapters } from './content.mjs';
import sideEvidence from './side-evidence.json' with { type: 'json' };

const promptLabels = new Set(promptNodes.flatMap(node => node.labels));
const promptDraft = variants => variants.filter(sample => ['ada', 'data-analyst'].includes(sample.id)).map(({ id, blocks }) => [
  id, blocks.filter(block => promptLabels.has(block.label)).map(({ label, text }) => [label, text]),
]);
const samples = {
  'system-prompt': snapshot => promptDraft(snapshot.prompts ?? snapshot.variants),
  'skill-loading': snapshot => snapshot.skillLoading,
  'tool-calling': snapshot => snapshot.toolCalling,
  'kv-cache': snapshot => Object.fromEntries(['stablePrefixSha256', 'dynamicBeforeSha256', 'dynamicAfterSha256'].map(key => [key, snapshot.cache[key]])),
};
const dependencyPaths = {
  connections: ['src/agent/mcp/conversation-setup.ts', 'src/agent/tools/mcp-setup-tool.ts'],
  'system-prompt': ['src/agent/prompt/conversational-configuration-guide.ts'],
};

export function compareCourseImpact(baseline, latest, changedFiles) {
  if (latest.revision === courseRevision) return { status: 'current', chapters: {} };
  if (!changedFiles) return { status: 'unavailable', chapters: {} };
  const changed = new Set(changedFiles);
  const chapters = Object.entries(trackedChapters).flatMap(([id, dependencies]) => {
    const relevant = [...dependencies.map(key => (sideEvidence.sources[key] ?? baseline.sources[key]).path), ...(dependencyPaths[id] ?? [])];
    const paths = [...new Set(relevant.filter(path => changed.has(path)))].sort();
    const sample = samples[id];
    const fixtureChanged = !!sample && JSON.stringify(sample(baseline)) !== JSON.stringify(sample(latest));
    return paths.length || fixtureChanged ? [[id, { paths, fixtureChanged }]] : [];
  });
  return { status: 'compared', chapters: Object.fromEntries(chapters) };
}
