import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function renderSkillLoading(root: string, isolatedState: string) {
  assert(isolatedState && process.env.XOPC_STATE_DIR === isolatedState);
  const load = (path: string) => import(pathToFileURL(join(root, 'src', path)).href);
  const [{ SkillManager }, { SystemPromptBuilder }, { createSkillViewTool }, { splitPromptCacheBoundary }] = await Promise.all([
    load('agent/skills/skill-manager.ts'),
    load('agent/prompt/service-prompt-builder.ts'),
    load('agent/tools/skills-tools.ts'),
    load('agent/prompt/cache-boundary.ts'),
  ]);
  const name = 'atlas-csv-check';
  const workspace = join(isolatedState, 'skill-project');
  const bundled = join(isolatedState, 'skill-bundled');
  mkdirSync(bundled, { recursive: true });
  writeFileSync(join(isolatedState, 'skills.json'), JSON.stringify({ load: { sources: { agentsGlobal: { enabled: false } } } }));
  const writeSkill = (directory: string, description: string, body: string, conditions = '') => {
    const folder = join(directory, name);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'SKILL.md'), `---\nname: ${name}\ndescription: ${description}\n${conditions}---\n\n${body}\n`);
  };
  writeSkill(join(isolatedState, 'skills'), 'Global CSV checklist', 'Review the requested CSV columns.');
  const projectBody = 'Read sales.csv. Verify the two monthly totals before reporting.';
  writeSkill(join(workspace, '.agents', 'skills'), 'Project CSV checklist', projectBody, 'metadata:\n  xopc:\n    requires_tools: [read_file]\n');

  let trusted = false;
  const manager = new SkillManager(workspace, bundled, { isWorkspaceTrusted: () => trusted });
  const selected = () => {
    const skill = manager.findSkill(name);
    assert(skill, 'Expected a loaded synthetic skill');
    return { origin: skill.origin.id, priority: skill.origin.priority, description: skill.description };
  };
  const untrusted = selected();
  assert.equal(untrusted.origin, 'xopc-global');
  trusted = true;
  manager.reload('trust');
  const project = selected();
  assert.equal(project.origin, 'agents-workspace');
  assert(project.priority > untrusted.priority);
  assert(manager.getDiagnostics().some((item: { type: string }) => item.type === 'collision'));

  const registered = ['skills_list', 'skill_view', 'read_file'];
  const missing = ['skills_list', 'skill_view'];
  const catalog = manager.getPromptForSkillAllowlist([name], registered);
  assert(catalog.includes('<available_skills>') && catalog.includes(name) && !catalog.includes(projectBody));
  assert.equal(manager.getPromptForSkillAllowlist([name], missing), '');
  assert.equal(manager.getPromptForSkillAllowlist([name], ['skills_list', 'read_file']), '');
  const builder = new SystemPromptBuilder({ workspace: '/workspace/atlas-demo', config: {}, skillManager: manager });
  const prompt = builder.build([], { registeredToolNames: registered, skillAllowlist: [name] });
  const parts = splitPromptCacheBoundary(prompt);
  assert(parts?.stablePrefix.includes('<available_skills>'));
  assert(!parts?.dynamicSuffix.includes('<available_skills>'));

  const view = async (tools: string[]) => createSkillViewTool({
    getSkillManager: () => manager,
    getSkillIndexingContext: () => ({ registeredToolNames: tools, skillAllowlist: [name] }),
  }).execute('atlas-skill-view', { name });
  const denied = await view(missing);
  const loaded = await view(registered);
  assert.equal(denied.details.errorCode, 'skill_agent_denied');
  assert.equal(loaded.details.errorCode, undefined);
  const markdown = loaded.content[0]?.text;
  assert(markdown?.includes(projectBody));
  return {
    skill: name, untrusted, trusted: project, catalog,
    catalogLocation: 'stable-prefix',
    missingTool: 'read_file', denial: denied.details.errorCode, markdown,
  };
}
