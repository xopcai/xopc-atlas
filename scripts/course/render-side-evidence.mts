import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';
import { courseRevision, repository } from './content.mjs';
import { sourceIndex } from '../source-index.mjs';
import { coreLessons } from '../handbook/lessons-core.mjs';
import { platformLessons } from '../handbook/lessons-platform.mjs';

const root = resolve(process.argv[2] ?? '../xopc');
const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
assert.equal(git('rev-parse', 'HEAD').trim(), courseRevision, 'Check out the reviewed course revision.');
assert(!git('status', '--porcelain', '--untracked-files=no'), 'Use a clean checkout.');
const temp = mkdtempSync(join(tmpdir(), 'atlas-side-journeys-'));
process.env.XOPC_STATE_DIR = temp;
process.env.XOPC_WORKSPACE = temp;
process.env.XOPC_CONFIG_PATH = join(temp, 'xopc.json');
process.env.XOPC_CONFIG = process.env.XOPC_CONFIG_PATH;
process.env.XOPC_LOG_LEVEL = 'fatal';
process.env.XOPC_LOG_FILE = 'false';
process.env.XOPC_LOG_CONSOLE = 'false';
const load = (path: string) => import(pathToFileURL(join(root, 'src', path)).href);
const sourceRef = (path: string, marker?: string) => {
  const lines = git('show', `${courseRevision}:${path}`).split('\n');
  const start = marker ? lines.findIndex(line => line.includes(marker)) : -1;
  assert(!marker || start >= 0, `Could not locate ${marker} in ${path}`);
  return { path, ...(start < 0 ? {} : { line: start + 1, excerpt: lines.slice(start, start + 13).join('\n') }),
    url: `${repository}/blob/${courseRevision}/${path}${start < 0 ? '' : `#L${start + 1}`}` };
};

const refs = {
  journeyBroker: ['src/realtime/broker.ts', '  subscribe('],
  journeyRecovery: ['web/src/features/gateway/gateway-realtime.ts', 'onGap: async'],
  journeySnapshot: ['web/src/features/chat/messages/agent-messages.ts', 'export function reconcileSessionSnapshot'],
  journeyAutomationDue: ['src/automations/service/automation-service.ts', "type: 'automation.schedule.due'"],
  journeyAutomationQueue: ['src/automations/service/automation-service.ts', '  dispatchQueuedRun(runId: string)'],
  journeyAutomationReceipt: ['src/automations/service/automation-service.ts', "this.appendRunEvent(run, 'run.completed'"],
  journeyAutomationDelivery: ['src/automations/delivery/delivery-router.ts', '  enqueue('],
  journeyConnector: ['src/connectors/account-selection.ts', 'export function selectConnectorAccount'],
  journeyPreflight: ['src/connectors/requirements-preflight.ts', 'if (active.length > 1)'],
  journeyDeviceExport: ['src/agent/tools/endpoint-sandbox-tools.ts', "name: 'endpoint_export_artifact'"],
  journeyDeviceVerify: ['src/endpoint-tools/artifact-broker.ts', '  async finalizeUpload('],
  journeyDeviceDownload: ['src/endpoint-tools/artifact-broker.ts', '  async createDownloadGrant('],
  journeyDeviceTest: ['src/endpoint-tools/__tests__/bridge-mobile-artifact-e2e.test.ts', 'const mobileImportRaw ='],
  reportDelivery: ['src/tasks/task-result-delivery-service.ts', 'const reportText = delivery.text'],
  reportPackaging: ['src/personal-agent/reply-result.ts', 'export function isLongPersonalReport'],
  reportReuse: ['src/personal-agent/reply-result.ts', 'export async function preparePersonalReplyResult'],
  reportTitle: ['src/personal-agent/reply-report-title.ts', 'export function resolvePersonalReportTitle'],
  reportRender: ['src/personal-agent/reply-report-html.ts', 'export function renderPersonalReportHtml'],
  reportArchive: ['src/space/ingest.ts', 'export function archiveSpaceTaskDelivery'],
  reportTest: ['src/personal-agent/__tests__/reply-result.test.ts', 'uses strict short-bubble thresholds'],
};
const chapters = [coreLessons['session-recovery'], platformLessons.automations, platformLessons.connections, platformLessons.devices];
const chapterRefs = new Set(chapters.flatMap(lesson => [
  ...lesson.flow.map(step => step.at(-1)), ...lesson.decisions.map(step => step.at(-1)), lesson.exercise[2],
]));
for (const key of chapterRefs) if (!Object.hasOwn(refs, key)) refs[key] = sourceIndex[key];

function replayEvidence(RealtimeBroker: any) {
  const broker = new RealtimeBroker(() => ({ replayCapacity: 2 }));
  const topic = 'run:atlas-chat';
  broker.publish(topic, 'run.start', {});
  broker.publish(topic, 'assistant.delta', { delta: '发布检查' });
  broker.publish(topic, 'assistant.delta', { delta: '已完成。' });
  const read = (afterSeq: number) => broker.subscribe(topic, afterSeq, () => {}).initial.map((frame: any) => frame.kind === 'realtime.gap'
    ? { kind: frame.kind, requestedSeq: frame.payload.requestedSeq, earliestSeq: frame.payload.earliestSeq, recoverable: frame.payload.recoverable }
    : { kind: frame.kind, seq: frame.payload.seq, event: frame.payload.event });
  const replay = read(1);
  const gap = read(0);
  assert.deepEqual(replay.map((x: any) => x.seq), [2, 3]);
  assert.equal(gap[0].kind, 'realtime.gap');
  return { topic, replay: { afterSeq: 1, frames: replay }, gap: { afterSeq: 0, frames: gap } };
}

async function automationEvidence(AutomationService: any) {
  const service = new AutomationService();
  const summary = '发布巡检完成。清单中没有新增阻塞，待办保留在下一轮复核。';
  service.setDeps({ getDefaultAgentId: () => 'main', agentService: {
    turnDispatcher: { processDirect: async () => summary }, getModelForSession: () => 'fixture/model',
  } });
  await service.initialize();
  try {
    const plan = await service.create({ name: '发布巡检', trigger: { kind: 'schedule', schedule: { kind: 'interval', everyMs: 86_400_000 } },
      action: { kind: 'agent', instruction: '检查合成发布清单，记录新增阻塞。' }, delivery: { notificationPolicy: 'none', destinations: [] } });
    const dueAtMs = plan.state.nextRunAtMs;
    assert(dueAtMs);
    const trigger = { id: 'atlas-schedule-due', type: 'automation.schedule.due', source: 'scheduler', subject: { kind: 'automation', id: plan.id },
      correlationId: 'atlas-schedule-due', dedupeKey: 'atlas-schedule-due', trust: 'system', payload: { automationId: plan.id, dueAtMs }, occurredAtMs: Date.now() };
    const initial = service.queueTriggerAtomically(plan.id, trigger);
    service.dispatchQueuedRun(initial.id);
    let run = await service.getRun(initial.id);
    for (let attempt = 0; attempt < 80 && (run?.status === 'queued' || run?.status === 'running'); attempt++) {
      await setTimeout(25);
      run = await service.getRun(initial.id);
    }
    assert.equal(run?.status, 'succeeded', run?.error);
    assert(run.summary?.includes('发布巡检完成'));
    const events = (await service.listRunEvents(initial.id)).map((entry: any) => entry.type);
    const finished = await service.get(plan.id);
    const count = service.listResultDeliveries({ runId: initial.id }).length;
    assert(events.includes('run.completed'));
    assert(finished.state.nextRunAtMs);
    assert.equal(count, 0);
    return { trigger: { type: trigger.type, source: trigger.source, queuedStatus: initial.status }, events,
      completion: { status: run.status, summary: run.summary, notificationPolicy: finished.delivery.notificationPolicy,
        deliveryRecords: count, scheduleEnabled: finished.enabled, nextRunScheduled: Boolean(finished.state.nextRunAtMs) } };
  } finally { await service.stop(); }
}

async function reportEvidence(mod: any) {
  const report = ['# 发布巡检详报', '## 检查结果', '各项发布准备齐全，当前没有新增阻塞。'.repeat(13), '## 下一轮复核', '核对版本记录与负责人。'.repeat(13)].join('\n\n');
  const packet = { objective: '整理发布巡检详报', report, delivery: { taskTitle: '发布巡检详报', taskId: 'atlas-task-report',
    createdAt: Date.parse('2026-11-24T00:00:00Z'), resultRevision: 1, outcome: { status: 'succeeded', deliverables: [] } } };
  const short = await mod.preparePersonalReplyResult({ ...packet, report: '发布巡检完成，没有新增阻塞。' });
  const packaged = await mod.preparePersonalReplyResult(packet);
  assert.equal(short, undefined);
  assert.equal(packaged?.attachment?.kind, 'site');
  return { short: { packaged: false }, long: { title: packaged.displayTitle, kind: packaged.attachment.kind,
    mimeType: packaged.attachment.mimeType, capabilities: packaged.attachment.capabilities } };
}

function accountEvidence(select: any, dbModule: any) {
  const installation = dbModule.upsertConnectorInstallation({ id: 'fixture-mail-local-owner', connectorId: 'fixture-mail', principalId: 'local-owner',
    enabled: true, allowedAgentIds: [], selectedAccountIds: null, maxScope: 'read', confirmationPolicy: 'writes' });
  for (const id of ['account-a', 'account-b']) {
    dbModule.upsertConnectorConnection({ id: `connection-${id}`, accountId: id, connectorId: installation.connectorId,
      installationId: installation.id, provider: 'fixture', principalId: installation.principalId, providerConnectionId: id,
      status: 'active', isDefault: false, identity: {}, metadata: {} });
  }
  const read = (requestedAccountId?: string) => {
    const picked = select({ installation, agentId: 'main', requestedAccountId });
    return { candidateAccounts: picked.candidates.map((item: any) => item.accountId).sort(), selectedAccount: picked.connection?.accountId ?? null };
  };
  const ambiguous = read();
  const explicit = read('account-b');
  const missing = read('unknown-account');
  assert.deepEqual(ambiguous, { candidateAccounts: ['account-a', 'account-b'], selectedAccount: null });
  assert.equal(explicit.selectedAccount, 'account-b');
  assert.equal(missing.selectedAccount, null);
  return { ambiguous, explicit, missing };
}

async function artifactEvidence(Broker: any) {
  const broker = new Broker({ rootDir: join(temp, 'artifacts'), resolveBaseUrl: () => 'https://atlas.invalid' });
  const mimeType = 'application/json';
  const bytes = Buffer.from('{"result":"release-check","newBlockers":0}\n');
  const slot = await broker.createUploadSlot();
  const token = (url: string) => new URL(url).pathname.split('/').at(-1);
  const uploaded = await broker.receivePresignedUpload({ token: token(slot.uploadUrl), bytes, mimeType });
  const metadata = await broker.finalizeUpload(slot.slotId, { artifactUri: `artifact://sha256/${uploaded.sha256}`, ...uploaded, mimeType });
  const grant = await broker.createDownloadGrant(metadata.artifactUri);
  const read = await broker.readPresignedDownload(token(grant.downloadUrl));
  assert(read.bytes.equals(bytes));
  assert.equal(grant.expectedSha256, metadata.sha256);
  return { received: { size: uploaded.size, sha256: uploaded.sha256 }, published: { artifactUri: metadata.artifactUri, mimeType: metadata.mimeType },
    download: { expectedSize: grant.expectedSize, expectedSha256: grant.expectedSha256, contents: JSON.parse(read.bytes.toString()) } };
}

let closeDatabase: (() => void) | undefined;
try {
  const [{ openXopcDatabase, closeXopcDatabase }, { RealtimeBroker }, { AutomationService }, report, { selectConnectorAccount }, connectorDb, { LocalGatewayArtifactBroker }, { seedTestAgentCatalog }] = await Promise.all([
    load('storage/sqlite/index.ts'), load('realtime/broker.ts'), load('automations/service/automation-service.ts'),
    load('personal-agent/reply-result.ts'), load('connectors/account-selection.ts'), load('storage/sqlite/connector-repository.ts'),
    load('endpoint-tools/artifact-broker.ts'), load('agent-catalog/test-support.ts'),
  ]);
  openXopcDatabase({ path: ':memory:' });
  closeDatabase = closeXopcDatabase;
  seedTestAgentCatalog({ agents: [{ id: 'main', enabled: true, workspace: temp }] });
  const data = {
    revision: courseRevision, sources: Object.fromEntries(Object.entries(refs).map(([key, [file, marker]]) => [key, sourceRef(file, marker)])),
    chat: replayEvidence(RealtimeBroker), automation: await automationEvidence(AutomationService), report: await reportEvidence(report),
    accounts: accountEvidence(selectConnectorAccount, connectorDb), artifact: await artifactEvidence(LocalGatewayArtifactBroker),
  };
  const output = `${JSON.stringify(data, null, 2)}\n`;
  assert(!output.includes(temp) && !/file:\/\/\/|\/Users\/|presigned\/[a-zA-Z0-9_-]{18}/.test(output));
  writeFileSync(new URL('./side-evidence.json', import.meta.url), output);
  console.log(`Wrote branch receipts and source excerpts at ${courseRevision.slice(0, 9)}.`);
} finally {
  closeDatabase?.();
  rmSync(temp, { recursive: true, force: true });
}
