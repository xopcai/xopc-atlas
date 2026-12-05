import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { renderSkillLoading } from './render-skill-loading.mts';
import { fixtureModel, renderToolCalling } from './render-tool-calling.mts';
import { createAgentToolInspector } from './render-agent-tools.mts';

const root = process.argv[2];
assert(root);
const load = (path: string) => import(pathToFileURL(join(root, 'src', path)).href);
const assistantModule = existsSync(join(root, 'src/assistant/prompts.ts')) ? 'assistant' : 'personal-agent';
const workspace = '/workspace/atlas-demo';
const [
  { SystemPromptBuilder }, { openXopcDatabase, closeXopcDatabase },
  { createConversation }, identity, { STARTER_AGENTS },
  assistantPrompt, { stripFrontMatter },
  { splitPromptCacheBoundary }, { buildSessionContextForLlm }, { createReadFileTool },
] = await Promise.all([
  load('agent/prompt/service-prompt-builder.ts'), load('storage/sqlite/index.ts'),
  load('storage/sqlite/conversation-repository.ts'), load(`${assistantModule}/repository.ts`),
  load('agent/starter-agents.ts'), load(`${assistantModule}/prompts.ts`),
  load('agent/context/workspace.ts'), load('agent/prompt/cache-boundary.ts'),
  load('session/session-context-for-llm.ts'), load('agent/tools/read.ts'),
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
const catalog = STARTER_AGENTS.filter((agent: { purpose?: string }) => agent.purpose !== 'task_dispatcher');
const personal = (identity.assistantAgentId ?? identity.personalAgentId)('atlas-synthetic-owner');
const unified = typeof (assistantPrompt.buildAssistantPromptSection ?? assistantPrompt.buildPersonalAssistantSection) === 'function';
const voicePrompt = /['"]voice['"]/.test(readFileSync(join(root, 'src/agent/prompt/types.ts'), 'utf8').match(/type PromptMode[^;]+/)?.[0] ?? '');

openXopcDatabase({ path: ':memory:' });
try {
  const isolatedWorkspace = process.env.XOPC_WORKSPACE;
  assert(isolatedWorkspace, 'Expected an isolated xopc workspace.');
  const [{ seedTestAgentCatalog }, assistantContextModule, { selectDeterministicExecutor }, replyResult] = await Promise.all([
    load('agent-catalog/test-support.ts'), load(`${assistantModule}/prompt-context.ts`), load('tasks/task-allocation-service.ts'),
    load(`${assistantModule}/reply-result.ts`),
  ]);
  const sampleAgents = catalog.filter((agent: { id: string }) => ['main', 'data-analyst', 'researcher'].includes(agent.id));
  seedTestAgentCatalog({
    agents: [...catalog.map(({ id, profile, specialistProfile, toolAllowlist }) => ({
      id, profile, specialistProfile, toolAllowlist, enabled: true, workspace: isolatedWorkspace,
    })), { id: personal, profile: { name: 'Ada', language: 'zh', description: 'Personal assistant' }, enabled: true, workspace: isolatedWorkspace }],
  });
  const chat = createConversation({
    agentId: personal,
    sourceChannel: 'webchat',
    sessionType: 'chat',
    customData: {
      ...(identity.assistantAgentId ? { assistant: true } : { personalAgent: true }),
      ownerId: 'atlas-synthetic-owner',
    },
    routing: { agentId: personal, source: 'webchat', accountId: 'atlas', peerKind: 'direct', peerId: 'atlas-synthetic-owner' },
  }, workspace, '11111111-1111-4111-8111-111111111111').key;
  const PromptContext = assistantContextModule.AssistantPromptContext ?? assistantContextModule.PersonalPromptContext;
  const personalContext = new PromptContext().build({ userContext: { enabled: false } }, chat);
  assert(personalContext?.includes('Specialists') && personalContext.includes('data-analyst'));
  const projectWithPersonalContext = (project: string) => `${project}\n\n${personalContext}`;
  let routing;
  if (typeof selectDeterministicExecutor === 'function') {
    // Feed prequalified candidates to the host's selection function. Availability is checked upstream.
    const candidates = sampleAgents.map(({ id, profile, specialistProfile }) => ({
      id, name: profile.name, profileSource: specialistProfile ? 'declared' : 'absent',
      specialistProfile, matched: [], missing: [],
    }));
    routing = [
      { id: 'suggested', requirements: { requestedAgentId: 'researcher' }, eligible: candidates.filter(item => item.id === 'researcher'), expected: 'researcher' },
      { id: 'domain', requirements: { domain: 'data' }, eligible: candidates, expected: 'data-analyst' },
      { id: 'general', requirements: {}, eligible: candidates, expected: 'main' },
      { id: 'blocked', requirements: { requestedAgentId: 'researcher' }, eligible: [], expected: null },
    ].map(({ id, requirements, eligible, expected }) => {
      const selected = selectDeterministicExecutor(eligible, requirements, [], true);
      const agentId = selected?.agent.id ?? null;
      assert.equal(agentId, expected, id);
      return { id, agentId, reason: selected?.reason ?? null };
    });
  }
  const { INLINE_REPORT_LIMIT: inlineLimit, STRUCTURED_REPORT_LIMIT: structuredLimit } = replyResult;
  const isLongReport = replyResult.isLongAssistantReport ?? replyResult.isLongPersonalReport;
  const structured = '## Summary\n\n## Details\n\n';
  assert(!isLongReport('字'.repeat(inlineLimit)) && isLongReport('字'.repeat(inlineLimit + 1)));
  assert(!isLongReport(structured.padEnd(structuredLimit, '字')) && isLongReport(structured.padEnd(structuredLimit + 1, '字')));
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
  const [{ AgentToolsFactory }, toolPolicy, { ConfigSchema }, { resolveEffectiveAgentConfigForAgent }] = await Promise.all([
    load('agent/tools/factory.ts'), load('agent/embedded/execution-tool-policy.ts'),
    load('config/schema.ts'), load('config/agent-profile.ts'),
  ]);
  const toolConfig = ConfigSchema.parse({ userContext: { enabled: false } });
  const factory = new AgentToolsFactory({
    workspace: isolatedWorkspace,
    bus: {},
    getConfig: () => toolConfig,
    getCurrentContext: () => null,
    getNotesService: () => undefined,
    getAutomationService: () => undefined,
    getProactiveHubService: () => undefined,
    getPrimaryModel: () => fixtureModel,
  });
  const inspect = await createAgentToolInspector(load, isolatedWorkspace);
  const inspectTools = (agentId: string, conversationId: string, toolAllowlist?: string[]) => {
    const config = resolveEffectiveAgentConfigForAgent(agentId).config;
    const policies = Object.entries(config.tools as Record<string, { mode: string }>);
    const disabledTools = new Set(policies.filter(([, policy]) => policy.mode === 'deny').map(([name]) => name));
    return factory.createAllTools({ agentId, conversationId, toolAllowlist: toolAllowlist ?? config.toolAllowlist, disabledTools, inspectOnly: true });
  };
  let personalTools;
  let adaTools;
  if (unified) {
    const policy = toolPolicy.resolveExecutionToolPolicy(chat);
    const exclusiveTools = [...(toolPolicy.ASSISTANT_ONLY_TOOL_IDS ?? toolPolicy.PERSONAL_ONLY_TOOL_IDS)];
    assert(policy.assistantConversation ?? policy.personalConversation);
    adaTools = inspectTools(personal, chat);
    const names = adaTools.map((tool: { name: string }) => tool.name);
    assert(names.includes('xopc_use') && names.includes('read_file'));
    assert(exclusiveTools.every(name => names.includes(name)));
    if (routing) assert(['image_generation', 'music_generation', 'video_draft'].every(name => names.includes(name)));
    personalTools = { registeredToolNames: names, exclusiveTools };
  } else {
    const { PERSONAL_MAIN_TOOL_IDS, PERSONAL_TOOL_DESCRIPTIONS } = await load('personal-agent/policy.ts');
    personalTools = { registeredToolNames: PERSONAL_MAIN_TOOL_IDS, toolSummaries: PERSONAL_TOOL_DESCRIPTIONS };
  }
  const { exclusiveTools, ...toolOptions } = personalTools;
  const baseOptions = {
    agentId: personal, conversationId: chat, agentProfile: { name: 'Ada', language: 'zh', description: 'Personal assistant' },
    activeProjectContext: projectWithPersonalContext(fixture.projectA),
    ...toolOptions,
  };
  const ada = render(defaults, baseOptions);
  const next = render(defaults, { ...baseOptions, activeProjectContext: projectWithPersonalContext(fixture.projectB) });
  const a = splitPromptCacheBoundary(ada);
  const b = splitPromptCacheBoundary(next);
  assert(a?.stablePrefix && b?.stablePrefix);
  assert.equal(a.stablePrefix, b.stablePrefix, 'Changing only the active project must preserve the stable prefix.');
  assert.notEqual(a.dynamicSuffix, b.dynamicSuffix);
  assert(a.dynamicSuffix.includes(personalContext), 'The live specialist snapshot belongs after the cache boundary.');
  assert(ada.includes(unified ? '## Personal Assistant' : '## Personal Coordination'), 'Ada fixture must use the personal role.');
  const builtinAgents = [];
  if (adaTools) {
    builtinAgents.push({
      id: 'ada', title: 'Ada', kind: 'assistant', variants: voicePrompt ? ['ada', 'ada-en', 'ada-voice'] : ['ada', 'ada-en'],
      tools: await inspect(chat, ada, adaTools),
    });
  }
  const starterVariants = [];
  for (const [index, agent] of catalog.entries()) {
    const files = new Map(defaults.map(entry => [entry.path, entry]));
    for (const [name, content] of Object.entries(agent.profileFiles) as [string, string][]) {
      const entry = file(name, content);
      files.set(entry.path, entry);
    }
    const conversationId = createConversation({
      agentId: agent.id, sourceChannel: 'webchat', sessionType: 'chat',
    }, workspace, `22222222-2222-4222-8222-${String(index + 1).padStart(12, '0')}`).key;
    const tools = inspectTools(agent.id, conversationId, agent.toolAllowlist);
    const prompt = render([...files.values()], {
      agentId: agent.id, conversationId, agentProfile: agent.profile, customInstructions: agent.profile.instructions,
      registeredToolNames: tools.map((tool: { name: string }) => tool.name),
    });
    const title = agent.profile.name;
    starterVariants.push({ id: agent.id, title, kind: '执行 Agent', prompt });
    builtinAgents.push({ id: agent.id, title, kind: 'starter', variants: [agent.id],
      description: agent.profile.description, domains: agent.specialistProfile?.domains ?? [],
      ...(agent.toolAllowlist ? { allowlist: agent.toolAllowlist } : {}),
      tools: await inspect(conversationId, prompt, tools),
    });
  }
  const variants = [
    { id: 'ada', title: 'Ada', kind: '个人对话', prompt: ada },
    { id: 'ada-en', title: 'Ada · 固定英文', kind: '个人对话', prompt: render(defaults, baseOptions, true) },
    ...(voicePrompt ? [{ id: 'ada-voice', title: 'Ada · 语音', kind: '语音模式', prompt: render(defaults, { ...baseOptions, promptMode: 'voice' }) }] : []),
    ...starterVariants,
    { id: 'subagent', title: 'Subagent · 最小模式', kind: '合成场景', prompt: render([], { agentId: 'data-analyst', promptMode: 'minimal', registeredToolNames: ['read_file'] }) },
    { id: 'automation', title: 'Automation · 最小模式', kind: '合成场景', prompt: render([], { agentId: 'main', promptMode: 'minimal', registeredToolNames: ['read_file'] }) },
  ];
  const user = { role: 'user', content: '读取 sales.csv，告诉我一月合计。', timestamp: 1 };
  const audit = { kind: 'context', text: '合成审计事件 · 输入已领取' };
  const call = {
    role: 'assistant', stopReason: 'toolUse', timestamp: 2,
    content: [
      { type: 'toolCall', id: 'atlas-read-1', name: 'read_file', arguments: { path: 'sales.csv' } },
      { type: 'toolCall', id: 'atlas-unfinished', name: 'list_dir', arguments: { path: '.' } },
    ],
  };
  writeFileSync(join(isolatedWorkspace, 'sales.csv'), 'date,amount\n2026-01-01,100\n2026-01-15,50\n');
  const read = createReadFileTool(isolatedWorkspace, { allowOutsideWorkspace: false });
  const toolOutput = await read.execute('atlas-read-1', { path: 'sales.csv' });
  assert(JSON.stringify(toolOutput.content).includes('2026-01-15,50'));
  const result = {
    role: 'toolResult', toolCallId: 'atlas-read-1', toolName: 'read_file', isError: false, timestamp: 3,
    content: toolOutput.content,
  };
  const tool = { name: read.name, description: read.description, parameters: read.parameters };
  const rows = [user, audit, call, result];
  const first = buildSessionContextForLlm(rows.slice(0, 2));
  const continued = buildSessionContextForLlm(rows);
  assert.deepEqual(first, [user]);
  assert.deepEqual(continued.map((message: { role: string }) => message.role), ['user', 'assistant', 'toolResult']);
  assert(!JSON.stringify(continued).includes('atlas-unfinished'));
  assert(!JSON.stringify(continued).includes('合成审计事件'));

  const stable = (prompt: string) => prompt.replaceAll(personal, 'personal-<fixture>');
  console.log(JSON.stringify({
    modelTurn: { rows, first, continued, tool },
    skillLoading: await renderSkillLoading(root, isolatedWorkspace),
    toolCalling: await renderToolCalling(root, isolatedWorkspace),
    builtinAgents,
    personalAgent: {
      mode: unified ? 'unified' : 'coordination',
      ...(exclusiveTools ? { exclusiveTools } : {}),
      ...(routing ? { routing } : {}),
      report: { inlineLimit, structuredLimit },
    },
    variants: variants.map(({ prompt, ...variant }) => ({ ...variant, prompt: stable(prompt) })),
    cache: { stablePrefix: stable(a.stablePrefix), dynamicBefore: stable(a.dynamicSuffix), dynamicAfter: stable(b.dynamicSuffix) },
  }));
} finally {
  closeXopcDatabase();
}
