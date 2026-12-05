const factory = 'src/agent/tools/factory.ts';

const core = {
  apply_patch: ['apply-patch.ts', 'createApplyPatchTool'],
  automation: ['automation-tool.ts', 'createAutomationTool'],
  browser_use: ['browser/tool/browser-use-tool.ts', 'createBrowserUseTool'],
  capability_catalog: ['capability-catalog-tool.ts', 'createCapabilityCatalogTool'],
  clarify: ['clarify-tool.ts', 'createClarifyTool'],
  create_share: ['create-share-tool.ts', 'createCreateShareTool'],
  data_batch: ['dataBatch.ts', 'createDataBatchTool'],
  delegate_subagent: ['delegate-tool.ts', 'createDelegateTool', 'name: DELEGATE_SUBAGENT_TOOL_ID'],
  delegate_task: ['delegate-task-tool.ts', 'createDelegateTaskTool'],
  exec_command: ['exec-command.ts', 'createExecCommandTool'],
  find: ['find.ts', 'createFindTool'],
  follow_up: ['follow-up-tool.ts', 'createFollowUpTool'],
  grep: ['grep.ts', 'createGrepTool'],
  image_generation: ['image-generation-tool.ts', 'createImageGenerationTool'],
  inbox: ['inbox-tool.ts', 'createInboxTool'],
  knowledge_get: ['knowledge-memory-tool.ts', 'createKnowledgeGetTool'],
  knowledge_search: ['knowledge-memory-tool.ts', 'createKnowledgeSearchTool'],
  knowledge_write: ['knowledge-memory-tool.ts', 'createKnowledgeWriteTool'],
  language_diagnostics: ['language-diagnostics.ts', 'createLanguageDiagnosticsTool'],
  list_dir: ['list-dir.ts', 'createListDirTool'],
  managed_job: ['managed-job-tool.ts', 'createManagedJobTool'],
  music_generation: ['music-generation-tool.ts', 'createMusicGenerationTool'],
  publish_artifacts: ['publish-artifacts.ts', 'createPublishArtifactsTool'],
  read_file: ['read.ts', 'createReadFileTool'],
  read_media: ['media-read-tool.ts', 'createReadMediaTool'],
  read_task_result: ['read-task-result-tool.ts', 'createReadTaskResultTool'],
  request_secret: ['request-secret-tool.ts', 'createRequestSecretTool'],
  review_workspace: ['review-workspace.ts', 'createReviewWorkspaceTool'],
  send_media: ['send-media.ts', 'createSendMediaTool'],
  send_message: ['communication.ts', 'createMessageTool'],
  session_status: ['session-status-tool.ts', 'createSessionStatusTool'],
  skills_marketplace_search: ['skills-marketplace-search-tool.ts', 'createSkillsMarketplaceSearchTool'],
  text_to_speech: ['tts-tool.ts', 'createTextToSpeechTool'],
  todo: ['todo-tool.ts', 'createTodoTool'],
  tool_manual: ['tool-manual-tool.ts', 'createToolManualTool'],
  update_plan: ['update-plan-tool.ts', 'createUpdatePlanTool'],
  user_context_get: ['user-context-tool.ts', 'createUserContextGetTool'],
  user_context_search: ['user-context-tool.ts', 'createUserContextSearchTool'],
  user_context_update: ['user-context-tool.ts', 'createUserContextUpdateTool'],
  video_draft: ['video-draft-tool.ts', 'createVideoDraftTool'],
  web_extract: ['web-extract.ts', 'createWebExtractTool'],
  web_fetch: ['web.ts', 'createWebFetchTool'],
  web_search: ['web.ts', 'createWebSearchTool'],
  workbook_edit: ['workbook-tools.ts', 'createWorkbookEditTool'],
  workbook_read: ['workbook-tools.ts', 'createWorkbookReadTool'],
  write_file: ['write.ts', 'createWriteFileTool'],
  xopc_use: ['xopc-use-tool.ts', 'createXopcUseTool'],
};

const gateway = {
  xopc_require_connection: 'requireConnection',
  xopc_tool_describe: 'describe',
  xopc_tool_execute: 'execute',
  xopc_update_connection_objective: 'updateConnectionObjective',
};

function locators(name) {
  if (name === 'tool_search') return {
    definition: ['src/agent/embedded/tool-search-extension.ts', 'return createToolSearchExtension()'],
    assembly: ['src/agent/embedded/session-runner.ts', 'createXopcToolSearchExtension(tools,'],
  };
  if (Object.hasOwn(gateway, name)) return {
    definition: ['src/agent/external-tools/gateway-tools.ts', `name: EXTERNAL_TOOL_NAMES.${gateway[name]},`],
    assembly: [factory, 'const externalTools = createDefaultExternalToolGatewayTools('],
  };
  if (!Object.hasOwn(core, name)) return {};
  const [file, create, marker = `name: '${name}'`] = core[name];
  return {
    definition: [`src/agent/tools/${file}`, marker],
    assembly: [factory, `${create}(`],
  };
}

export function buildToolSources(agents, resolveSource) {
  const names = new Set(agents.flatMap(agent => agent.tools.map(tool => tool.name)));
  return Object.fromEntries([...names].sort().map(name => {
    const sources = Object.fromEntries(Object.entries(locators(name)).flatMap(([kind, locator]) => {
      const ref = resolveSource(...locator);
      return ref?.line ? [[kind, { path: ref.path, line: ref.line, url: ref.url }]] : [];
    }));
    if (!sources.definition || !sources.assembly) console.warn(`Incomplete tool source anchors for ${name}.`);
    return [name, sources];
  }));
}
