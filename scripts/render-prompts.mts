import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.argv[2];
assert(root);
const load = (path: string) => import(pathToFileURL(join(root, 'src', path)).href);
const workspace = '/workspace/atlas-demo';
const [
  { SystemPromptBuilder }, { openXopcDatabase, closeXopcDatabase },
  { createConversation }, { personalAgentId }, { STARTER_AGENTS },
  { PERSONAL_MAIN_TOOL_IDS, PERSONAL_TOOL_DESCRIPTIONS }, { stripFrontMatter },
  { splitPromptCacheBoundary },
] = await Promise.all([
  load('agent/prompt/service-prompt-builder.ts'), load('storage/sqlite/index.ts'),
  load('storage/sqlite/conversation-repository.ts'), load('personal-agent/repository.ts'),
  load('agent/starter-agents.ts'), load('personal-agent/policy.ts'),
  load('agent/context/workspace.ts'), load('agent/prompt/cache-boundary.ts'),
]);

type ProfileFile = { path: string; content: string };
const fixture = {
  skill: '<available_skills>\n<skill>\n<name>atlas-demo</name>\n<description>Synthetic CSV walkthrough.</description>\n</skill>\n</available_skills>',
  projectA: '# Active Project\n\nProject: Atlas demo · January',
  projectB: '# Active Project\n\nProject: Atlas demo · February',
};
const file = (name: string, content: string): ProfileFile => ({
  path: `${workspace}/profile/${name}`,
  content: stripFrontMatter(content),
});
const defaults = ['AGENTS.md', 'SOUL.md', 'TOOLS.md'].map((name) => file(name, readFileSync(join(root, 'docs/reference/templates', name), 'utf8')));
const toolFixture = ['read_file', 'list_dir', 'exec_command', 'web_search', 'web_fetch', 'publish_task_result', 'task_collaboration', 'skills_list'];
const catalog = STARTER_AGENTS.filter((agent: { purpose?: string }) => agent.purpose !== 'task_dispatcher');
const personal = personalAgentId('atlas-synthetic-owner');

openXopcDatabase({ path: ':memory:' });
try {
  const chat = createConversation({
    agentId: personal,
    customData: { personalAgent: true, ownerId: 'atlas-synthetic-owner' },
    routing: { agentId: personal, source: 'webchat', accountId: 'atlas', peerKind: 'direct', peerId: 'atlas-synthetic-owner' },
  }, workspace, '11111111-1111-4111-8111-111111111111').key;
  const render = (files: ProfileFile[], options: Record<string, unknown>, en = false) => {
    const builder = new SystemPromptBuilder({
      workspace,
      config: { userContext: { enabled: false, preferences: { responseLanguage: en ? 'en' : 'auto' } } },
      skillManager: { getPromptForSkillAllowlist: () => fixture.skill },
    });
    return builder.build(files, {
      skillPromptText: fixture.skill,
      modelRef: 'openai/gpt-5.6-sol',
      thinkingLevel: 'off',
      activeProjectContext: fixture.projectA,
      ...options,
    });
  };
  const baseOptions = {
    agentId: personal, conversationId: chat, agentProfile: { name: 'Ada', language: 'zh', description: 'Personal assistant' },
    registeredToolNames: PERSONAL_MAIN_TOOL_IDS, toolSummaries: PERSONAL_TOOL_DESCRIPTIONS,
  };
  const ada = render(defaults, baseOptions);
  const next = render(defaults, { ...baseOptions, activeProjectContext: fixture.projectB });
  const a = splitPromptCacheBoundary(ada);
  const b = splitPromptCacheBoundary(next);
  assert(a?.stablePrefix && b?.stablePrefix);
  assert.equal(a.stablePrefix, b.stablePrefix, 'Changing only the active project must preserve the stable prefix.');
  assert.notEqual(a.dynamicSuffix, b.dynamicSuffix);
  assert(ada.includes('## Personal Coordination'), 'Ada fixture must use the personal role.');
  const variants = [
    { id: 'ada', title: 'Ada', kind: '个人对话', prompt: ada },
    { id: 'ada-en', title: 'Ada · 固定英文', kind: '个人对话', prompt: render(defaults, baseOptions, true) },
    { id: 'ada-voice', title: 'Ada · 语音', kind: '语音模式', prompt: render(defaults, { ...baseOptions, promptMode: 'voice' }) },
    ...catalog.map((agent: { id: string; profile: { name: string; instructions?: string }; profileFiles: Record<string, string>; toolAllowlist?: string[] }) => {
      const files = new Map(defaults.map((entry) => [entry.path, entry]));
      for (const [name, content] of Object.entries(agent.profileFiles)) {
        const entry = file(name, content);
        files.set(entry.path, entry);
      }
      return {
        id: agent.id, title: agent.profile.name, kind: '执行 Agent',
        prompt: render([...files.values()], {
          agentId: agent.id, agentProfile: agent.profile, customInstructions: agent.profile.instructions,
          registeredToolNames: agent.toolAllowlist ?? toolFixture,
        }),
      };
    }),
    { id: 'subagent', title: 'Subagent · 最小模式', kind: '合成场景', prompt: render([], { agentId: 'data-analyst', promptMode: 'minimal', registeredToolNames: ['read_file'] }) },
    { id: 'automation', title: 'Automation · 最小模式', kind: '合成场景', prompt: render([], { agentId: 'main', promptMode: 'minimal', registeredToolNames: ['read_file'] }) },
  ];
  const stable = (prompt: string) => prompt.replaceAll(personal, 'personal-<fixture>');
  console.log(JSON.stringify({
    variants: variants.map(({ prompt, ...variant }) => ({ ...variant, prompt: stable(prompt) })),
    cache: { stablePrefix: stable(a.stablePrefix), dynamicBefore: stable(a.dynamicSuffix), dynamicAfter: stable(b.dynamicSuffix) },
  }));
} finally {
  closeXopcDatabase();
}
