import assert from 'node:assert/strict';
import { fixtureFinal, fixtureModel, fixtureResponse } from './render-tool-calling.mts';

type ToolDeclaration = { name: string; description?: string; parameters?: { properties?: Record<string, unknown>; required?: string[] } };
type Tool = ToolDeclaration & { label?: string };

type ModuleLoader = (path: string) => Promise<any>;

export async function createAgentToolInspector(load: ModuleLoader, workspaceDir: string) {
  const [{ runXopcEmbeddedTurn }, { InMemoryTranscriptRuntime }, runner, { getXopcToolMetadata }] = await Promise.all([
    load('agent/embedded/run-turn.ts'), load('agent/embedded/transcript-runtime.ts'),
    load('agent/embedded/session-runner.ts'), load('agent/embedded/tool-metadata.ts'),
  ]);
  return async (conversationId: string, systemPrompt: string, tools: Tool[]) => {
    const nativeFetch = globalThis.fetch;
    const savedKey = process.env.OPENAI_API_KEY;
    const requests: { tools?: ToolDeclaration[] }[] = [];
    process.env.OPENAI_API_KEY = 'atlas-offline-fixture';
    globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      assert.equal(request.url, 'https://atlas-fixture.invalid/v1/responses');
      assert.equal(request.method, 'POST');
      requests.push(await request.json());
      return fixtureResponse(fixtureFinal('Atlas synthetic response.'));
    };
    try {
      const result = await runXopcEmbeddedTurn({
        conversationId, runId: 'atlas-agent-tools', workspaceDir,
        transcriptRuntime: new InMemoryTranscriptRuntime({ runtimeId: conversationId, cwd: workspaceDir }),
        model: fixtureModel, modelRef: `openai/${fixtureModel.id}`, thinkingLevel: 'off', timeoutMs: 10_000,
        systemPrompt, tools, userMessage: { role: 'user', content: 'Atlas tool declaration sample.', timestamp: 1 },
      });
      assert(result.ok, JSON.stringify(result));
      assert.equal(requests.length, 1);
      const initial = new Map((requests[0].tools ?? []).map(tool => [tool.name, tool]));
      const registered = new Map(tools.map(tool => [tool.name, tool]));
      return [...new Set([...initial.keys(), ...registered.keys()])].map(name => {
        const tool = registered.get(name);
        const exposure = tool ? getXopcToolMetadata(tool)?.exposure : undefined;
        const first = initial.get(name);
        const { description, parameters } = first ?? tool!;
        return {
          name, label: tool?.label ?? name,
          phase: first ? 'first' : exposure === 'deferred' ? 'deferred' : 'registered',
          registered: Boolean(tool),
          ...(description ? { summary: description.split('\n')[0].slice(0, 320) } : {}),
          ...(parameters?.properties ? { arguments: Object.keys(parameters.properties), required: parameters.required ?? [] } : {}),
        };
      });
    } finally {
      globalThis.fetch = nativeFetch;
      if (savedKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = savedKey;
      runner.evictEmbeddedSessionRunner(conversationId);
      await runner.drainEmbeddedSessionRunnerShutdowns();
    }
  };
}
