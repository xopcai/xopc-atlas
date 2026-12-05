import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const fixtureModel = {
  id: 'gpt-4.1', name: 'Atlas fixture', provider: 'openai', api: 'openai-responses',
  baseUrl: 'https://atlas-fixture.invalid/v1', input: ['text'], reasoning: false, contextWindow: 128000, maxTokens: 4096,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
};

export const fixtureFinal = (text: string) => ({ type: 'message', id: 'msg_atlas', role: 'assistant', status: 'completed',
  content: [{ type: 'output_text', text, annotations: [] }] });

export function fixtureResponse(item: object) {
  const events = [
    { type: 'response.output_item.done', output_index: 0, item },
    { type: 'response.completed', response: { id: 'resp_atlas', status: 'completed', output: [item],
      usage: { input_tokens: 10, output_tokens: 5, total_tokens: 15 } } },
  ];
  return new Response(events.map(event => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(''), {
    headers: { 'content-type': 'text/event-stream' },
  });
}

export async function renderToolCalling(root: string, workspace: string) {
  assert(workspace && process.env.XOPC_STATE_DIR === workspace);
  const load = (path: string) => import(pathToFileURL(join(root, 'src', path)).href);
  const [{ AgentToolsFactory }, { getXopcToolMetadata }, { runXopcEmbeddedTurn }, { InMemoryTranscriptRuntime }, runner, { seedTestAgentCatalog }] = await Promise.all([
    load('agent/tools/factory.ts'), load('agent/embedded/tool-metadata.ts'), load('agent/embedded/run-turn.ts'),
    load('agent/embedded/transcript-runtime.ts'), load('agent/embedded/session-runner.ts'), load('agent-catalog/test-support.ts'),
  ]);
  const model = fixtureModel;
  seedTestAgentCatalog({ agents: [{ id: 'main', enabled: true, workspace }] });
  writeFileSync(join(workspace, 'tool-fixture.txt'), 'January report is ready.\n');
  const factory = new AgentToolsFactory({ workspace, bus: {}, getCurrentContext: () => null });
  const call = (id: string, name: string, args: object) => ({
    type: 'function_call', id: `fc_${id}`, call_id: id, name, arguments: JSON.stringify(args), status: 'completed',
  });
  const read = call('atlas-read', 'read_file', { path: 'tool-fixture.txt' });
  const readFailure = call('atlas-invalid', 'read_file', { offset: 1 });
  const search = call('atlas-search', 'tool_search', { query: 'data_batch', limit: 1 });
  const nativeFetch = globalThis.fetch;
  const savedKey = process.env.OPENAI_API_KEY;
  const run = async (toolAllowlist: string[], scripted: (ReturnType<typeof call> | ReturnType<typeof fixtureFinal>)[]) => {
    const conversationId = crypto.randomUUID();
    const runtime = new InMemoryTranscriptRuntime({ runtimeId: conversationId, cwd: workspace });
    const tools = factory.createAllTools({ conversationId, agentId: 'main', toolAllowlist });
    const requests: { tools?: Array<{ name: string }>; input: Array<{ type: string; call_id?: string; output?: unknown }> }[] = [];
    const events: { type: string; toolCallId: string; toolName: string; isError?: boolean }[] = [];
    globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      assert.equal(new URL(request.url).pathname, '/v1/responses');
      assert.equal(request.method, 'POST');
      const next = scripted[requests.length];
      assert(next, 'Unexpected model request from the Atlas tool fixture');
      requests.push(await request.json());
      return fixtureResponse(next);
    };
    try {
      const result = await runXopcEmbeddedTurn({
        conversationId, runId: 'atlas-tool', workspaceDir: workspace, transcriptRuntime: runtime, model,
        modelRef: `openai/${model.id}`, timeoutMs: 10_000, thinkingLevel: 'off',
        systemPrompt: 'Use the tool output for the answer.', tools,
        userMessage: { role: 'user', content: 'Read the January report status.', timestamp: 1 },
        onEvent(event: (typeof events)[number]) {
          if (event.type === 'tool_execution_start' || event.type === 'tool_execution_end') {
            const { type, toolCallId, toolName, isError } = event;
            events.push({ type, toolCallId, toolName, isError });
          }
        },
      });
      assert(result.ok, JSON.stringify(result));
      assert.equal(requests.length, scripted.length);
      return { tools, requests, events, messages: await runtime.loadMessages(), answer: result.lastAssistantText };
    } finally {
      runner.evictEmbeddedSessionRunner(conversationId);
      await runner.drainEmbeddedSessionRunnerShutdowns();
    }
  };
  process.env.OPENAI_API_KEY = 'atlas-offline-fixture';
  try {
    const success = await run(['read_file', 'data_batch'], [search, read, fixtureFinal('January report is ready.')]);
    const rejected = await run(['read_file'], [readFailure, fixtureFinal('The required path argument is missing.')]);
    const names = ({ tools }: (typeof success.requests)[number]) => (tools ?? []).map(tool => tool.name);
    const [first, afterSearch, afterRead] = success.requests;
    const offered = { first: names(first), afterSearch: names(afterSearch) };
    assert(offered.first.includes('read_file') && offered.first.includes('tool_search') && !offered.first.includes('data_batch'));
    assert(offered.afterSearch.includes('data_batch'));
    const readDefinition = first.tools?.find(tool => tool.name === 'read_file');
    assert(readDefinition);
    const toolResult = afterRead.input.find(item => item.type === 'function_call_output' && item.call_id === read.call_id);
    assert(JSON.stringify(toolResult).includes('January report is ready.'));
    const missingArgument = rejected.requests[1].input.find(item => item.type === 'function_call_output' && item.call_id === readFailure.call_id);
    assert(JSON.stringify(missingArgument).includes('path'));
    assert(rejected.events.some(event => event.toolCallId.split('|')[0] === readFailure.call_id && event.isError === true));
    assert(!rejected.tools.some(tool => tool.name === 'data_batch'));
    const saved = success.messages.find(message => message.role === 'toolResult' && message.toolCallId.split('|')[0] === read.call_id);
    assert(saved && saved.isError === false);
    return {
      eligible: success.tools.map(tool => ({ name: tool.name, exposure: getXopcToolMetadata(tool)?.exposure ?? 'eager' })),
      offered, readDefinition, search, call: read, events: success.events, toolResult,
      transcript: { role: saved.role, toolCallId: saved.toolCallId, toolName: saved.toolName, isError: saved.isError },
      answer: success.answer,
      rejected: { allowedTools: rejected.tools.map(tool => tool.name), call: readFailure, events: rejected.events, result: missingArgument },
    };
  } finally {
    globalThis.fetch = nativeFetch;
    if (savedKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = savedKey;
  }
}
