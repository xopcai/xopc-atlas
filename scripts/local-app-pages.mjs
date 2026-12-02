import { readFileSync } from 'node:fs';
import { escape } from './course/views.mjs';
import { icon } from './course/icons.mjs';
import { platformRecoveryRevision } from './handbook/lessons-platform.mjs';

export const localAppRevision = '97902d3b8271afdcbd7498b62238a9b59be1995a';
const repository = 'https://github.com/xopcai/xopc';
const sdk = 'packages/extension-ui-sdk/src';
const recordContract = 'packages/gateway-contract/src/space-records.ts';
const readingList = 'catalog/apps/reading-list';
const sources = {
  hub: ['web/src/pages/local-apps-page.tsx', 382],
  scaffold: ['src/local-apps/scaffold.ts', 22],
  preview: ['src/local-apps/preview-sessions.ts', 42],
  publish: ['src/local-apps/service.ts', 887],
  rollback: ['src/local-apps/service.ts', 940],
  recovery: ['src/local-apps/service.ts', 279, platformRecoveryRevision],
  recoveryTest: ['src/local-apps/__tests__/store-apps-lifecycle.test.ts', 266, platformRecoveryRevision],
  acceptance: ['src/local-apps/acceptance.ts', 71],
  catalog: [`${readingList}/xopc.extension.json`, 24],
  catalogUi: [`${readingList}/ui/app.js`, 65],
  client: [`${sdk}/client.ts`, 13],
  types: [`${sdk}/types.ts`, 82],
  transport: [`${sdk}/transport.ts`, 42],
  records: ['src/local-apps/records-store.ts', 145],
  recordContract: [recordContract, 40],
  agentRecords: ['src/local-apps/capabilities/records.ts', 76],
  capabilityCatalog: ['src/gateway/hono/routes/local-app-capabilities.ts', 28],
  capabilityRuntime: ['src/local-apps/capabilities/runtime.ts', 9],
  webBridge: ['web/src/features/extensions/extension-message-router.ts', 850],
  offlineSync: ['src/gateway/hono/routes/local-app-spaces.ts', 71],
  ios: ['apps/mobile-ios/XopcMobile/Features/Spaces/SpaceNativeBridge.swift', 171],
  android: ['apps/mobile-android/app/src/main/java/ai/xopc/mobile/ui/main/SpaceWebViewBridge.kt', 219],
  harmony: ['apps/mobile-harmony/entry/src/main/ets/service/spaceNativeBridge.ets', 495],
  contract: ['skills/engineering/build-xopc-local-app/references/app-contract.md'],
  previews: ['docs/local-app-previews.md'],
  p1: ['docs/local-app-p1.md'],
  delegation: ['docs/local-app-delegation.md'],
  automations: ['docs/local-app-automations.md'],
  security: ['docs/local-app-security.md'],
};

function source(key, label) {
  const [file, line, revision = localAppRevision] = sources[key];
  return `<a class="source-link" href="${repository}/blob/${revision}/${file}${line ? `#L${line}` : ''}">${label}</a>`;
}

const example = filename => readFileSync(new URL(`./examples/local-app-reading-list/${filename}`, import.meta.url), 'utf8').trimEnd();
const code = value => `<pre class="course-code"><code>${escape(value)}</code></pre>`;
const copy = (value, label = '复制代码') => `<div class="app-doc-code">${code(value)}<button type="button" data-copy-app-code hidden>${label}</button><span role="status"></span></div>`;
const file = (name, value, open = false) => `<details class="course-evidence app-doc-file"${open ? ' open' : ''}><summary class="reading-disclosure">${icon('code')}<strong>${name}</strong></summary>${copy(value)}</details>`;
const refLinks = refs => `<div class="source-strip">${refs.join('')}</div>`;
const section = (id, title, body) => `<section class="section app-doc-section" id="${id}"><div class="section-head"><h2>${title}</h2></div>${body}</section>`;
const revision = `<p class="course-origin app-doc-revision">以 xopc <a href="${repository}/commit/${localAppRevision}"><code>${localAppRevision.slice(0, 9)}</code></a> 和 SDK <code>0.0.524</code> 为例</p>`;

function page(title, description, current, sections, body) {
  return {
    title,
    description,
    navSection: 'local-apps',
    extraAssets: '<link rel="stylesheet" href="./assets/local-app-docs.css">\n<script src="./assets/local-app-docs.js" type="module"></script>',
    content: `<div class="app-doc">
      <header class="chapter-head app-doc-head"><p class="eyebrow">xopc 开发者文档</p><h1>${title}</h1><p class="lede">${description}</p>${revision}</header>
      <nav class="app-doc-pages" aria-label="应用开发指南">${[
        ['local-apps', 'task', '开发第一个应用'],
        ['local-app-sdk', 'code', 'SDK 能力手册'],
      ].map(([id, glyph, label]) => `<a href="./${id}.html"${id === current ? ' aria-current="location"' : ''}>${icon(glyph)}${label}</a>`).join('')}</nav>
      <div class="app-doc-layout">
        <nav class="app-doc-toc" aria-label="本页目录">${sections.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('')}</nav>
        <div class="app-doc-body">${body}</div>
      </div>
    </div>`,
  };
}

const prompt = '做一个「我的阅读清单」。可以输入文章标题并加入列表，刷新后保留。用 articles 集合保存标题和阅读状态。首版只需要应用自己的数据，不接外部服务。请在手机预览里验收一次新增条目的流程。';
const setup = `XOPC_SOURCE="/absolute/path/to/xopc"
git clone https://github.com/xopcai/xopc.git "$XOPC_SOURCE"
git -C "$XOPC_SOURCE" checkout ${localAppRevision}
pnpm --dir "$XOPC_SOURCE" install --frozen-lockfile --ignore-scripts`;
const build = `pnpm --dir "$XOPC_SOURCE" exec esbuild "$PWD/src/app.js" \\
  --bundle --format=esm --target=es2022 \\
  --alias:@xopcai/extension-ui-sdk=./packages/extension-ui-sdk/src/index.ts \\
  --outfile="$PWD/ui/app.js"`;
const validation = 'node "$XOPC_SOURCE/skills/engineering/build-xopc-local-app/scripts/validate-local-app.mjs" .';
const flow = items => `<ol class="app-doc-flow">${items.map(([glyph, title, explanation, href]) => {
  const content = `${icon(glyph)}<span><strong>${title}</strong><small>${explanation}</small></span>`;
  return `<li>${href ? `<a href="${href}">${content}</a>` : `<div>${content}</div>`}</li>`;
}).join('')}</ol>`;

const guide = page('开发第一个 Local App', '从应用工坊创建一份阅读清单，让 Ada 生成首版，或者直接改源码。完成后在预览里验证，再发布到自己的 xopc。', 'local-apps', [
  ['start', '创建应用'], ['files', '认识项目结构'], ['example', '写一个阅读清单'], ['preview', '预览与验收'], ['release', '发布、更新与回滚'],
], `
  ${section('start', '从应用工坊开始', `
    <p>在 xopc 的 Web 或桌面端打开「应用 → 新建应用」。输入需求后进入「应用工坊」，这里可以继续对话修改，也可以对预览元素用「点选修改」指出具体需求。想从现成界面起步，可以在应用目录对模板选择「基于此改版」。</p>
    ${flow([
      ['chat', '创建草稿', '应用与项目关联', '#create-request'],
      ['code', '做出可交互界面', '修改 UI 和记录集合', '#example'],
      ['task', '预览与验收', '用样例验证新增条目', '#preview'],
      ['screen', '发布应用', '安装固定版本', '#release'],
    ])}
    <h3 id="create-request">这段需求可以直接交给应用工坊</h3>${copy(prompt, '复制需求')}
    ${refLinks([source('hub', '新建入口源码'), source('catalogUi', '官方阅读清单示例')])}`)}
  ${section('files', '认识项目里的五个入口', `
    <p>工坊把草稿保存在关联项目里。开发时可以编辑界面和数据声明，发布时宿主从这些文件生成一个独立版本。</p>
    <dl class="app-doc-files">
      <div><dt><code>APP_BRIEF.md</code></dt><dd>目标、界面范围、关键操作和约束。</dd></div>
      <div><dt><code>.xopc/app.json</code></dt><dd>草稿身份、能力级别和入口。迭代时沿用已有 <code>extensionId</code>。</dd></div>
      <div><dt><code>xopc.extension.json</code></dt><dd>安装时读取的清单。保留 <code>id</code>、导航路径、<code>ui.main</code>、页面入口和宿主管理的 <code>main</code>。</dd></div>
      <div><dt><code>ui/</code></dt><dd>发布给界面的 HTML、CSS、打包后的 JS 和本地素材。宿主维护 <code>.xopc/runtime/local-ui.js</code>。</dd></div>
      <div><dt><code>.xopc/acceptance.json</code></dt><dd>工坊运行的声明式脚本，以 <code>data-xopc-test-id</code> 定位操作和断言。</dd></div>
    </dl>
    ${refLinks([source('scaffold', '查看脚手架'), source('contract', '完整文件契约')])}`)}
  ${section('example', '动手做一个最小阅读清单', `
    <ol class="app-doc-instructions">
      <li><p>在工坊生成的 <code>xopc.extension.json</code> 中设置 <code>ui.collections</code>，保留其余字段和已有的 <code>storage</code> 权限。<code>title</code> 是必填字段，<code>status</code> 默认是 <code>todo</code>。</p>
        ${file('ui.collections 的值', example('collections.json'), true)}</li>
      <li><p>保存下列三个文件。HTML 使用本地模块和样式，按钮等初始化完成才开启。JS 用 <code>records.list</code> 读清单，用 <code>records.upsert</code> 写条目并显示保存结果。</p>
        ${file('ui/index.html', example('index.html'))}${file('src/app.js', example('app.js'))}${file('ui/styles.css', example('styles.css'))}</li>
      <li><p>用 Node.js 26.12.1 或以上和 pnpm。将 <code>XOPC_SOURCE</code> 改为一个可写的 xopc 源码目录，以下命令只需准备一次。如果已有源码，可跳过克隆并核对提交。</p>
        ${file('准备 SDK 源码与打包工具', setup)}
        <p>回到应用项目根目录，在同一个终端运行打包命令。界面加载打包后的本地 <code>ui/app.js</code>。此版本的 SDK 在 npm 上有未发布的传递依赖，因此示例从源代码仓库打包。</p>${copy(build)}</li>
    </ol>
    <p>这个例子只访问自己的 <code>articles</code> 集合。若要加笔记、自动化或连接器，可继续查看 <a href="./local-app-sdk.html#capabilities">受授权的宿主能力</a>。</p>
    ${refLinks([source('client', 'SDK 客户端实现'), source('catalog', '官方示例的集合定义')])}`)}
  ${section('preview', '让预览验证可见行为', `
    <p>在「应用工坊」打开示例数据预览，切到手机视口，输入标题并点击「加入清单」。确认列表新增一项、出现回执且输入框清空。下面的验收文件把这三项变成工坊可以运行的检查。</p>
    ${file('.xopc/acceptance.json', example('acceptance.json'), true)}
    <p>默认示例和自动验收使用临时数据。要查看明确选中的真实业务数据，可单独开启真实数据只读预览。已发布版本的数据应在发布后通过正常打开应用来验证。</p>
    <p>手工开发时，可用以下命令额外校验清单、资源和测试标记。这个示例需要宿主提供 SDK 回应，交互验收请以应用工坊为准。</p>
    ${copy(validation)}
    <p>移动端检查 <code>390 × 844</code>、安全区、键盘和 44 px 点击区域。界面用本地资源、<code>addEventListener</code> 和 <code>type="button"</code>。需要联网的操作可标记 <code>data-requires-online</code> 并显示相应状态。</p>
    ${refLinks([source('previews', '预览与隔离说明'), source('preview', '预览会话实现'), source('acceptance', '验收文件校验')])}`)}
  ${section('release', '发布、验证和更新', `
    <ol class="app-doc-instructions">
      <li><p>在工坊查看构建和验收详情，处理失败项。点「发布应用」，核对版本和请求的权限，并确认发布到当前 xopc。</p></li>
      <li><p>从「应用」重新打开，添加一条真实测试记录，再刷新确认记录存在。预览用的数据与已安装应用分别管理。</p></li>
      <li><p>继续编辑草稿后用「发布更新」。发布页可以选择保留版本回滚；业务记录与发布产物分别管理，回滚后应核对旧界面能否读取当前数据格式。</p></li>
    </ol>
    ${refLinks([source('publish', '安装与激活源码'), source('rollback', '回滚源码')])}
    <h3 id="release-recovery">发布中断后怎样恢复</h3>
    <p>发布变更持有发布锁，并在修改前写入恢复标记。恢复时以已提交的应用安装记录为准。对仍处于安装状态的应用，宿主先校验当前版本包的目录及哈希，再重建扩展目录、同步启用状态。已有包文件却没有发布记录的中断产物会被移到保留目录，供后续检查。</p>
    <p>扩展目录与配置协调完成后才移除恢复标记。回归测试分别模拟应用商店安装失败后协调成功，以及协调再次失败后保留应用记录和标记。</p>
    ${refLinks([source('recovery', '中断恢复实现'), source('recoveryTest', '发布恢复回归测试')])}
    <p class="app-doc-next"><a class="button primary" href="./local-app-sdk.html">查 SDK 能力与授权 ${icon('forward')}</a></p>`)}
`);

const capabilityCode = `const descriptor = await client.capability.describe('xopc.notes.list');
const result = await client.capability.call(descriptor.id, {
  majorVersion: descriptor.majorVersion,
  descriptorDigest: descriptor.descriptorDigest,
  input: { limit: 20 },
});
console.log(result.data);`;

const capabilityGroups = [
  ['笔记、项目与任务', '<code>xopc.notes.*</code>、<code>xopc.projects.*</code>、<code>xopc.tasks.*</code>', '在用户选定的范围内读写受支持的数据。读写分别授权。新建待办进入 backlog，执行另有入口。', source('p1', '资源与操作清单')],
  ['外部连接器', '<code>xopc.connectors.describe</code>、<code>read</code>、<code>propose_write</code>', '绑定具体操作、账号和连接。写入先生成请求，<code>requests.review(id)</code> 打开宿主审核。', source('p1', '连接器审核与回执')],
  ['受选文件与导入导出', '<code>xopc.files.read</code>、<code>files.pickAttachment()</code>、<code>xopc.files.propose_export</code>', '指定文件读取、用户选择附件和导出各有授权。导出经宿主审核后触发下载。', source('p1', '文件授权与限制')],
  ['受限模型推理', '<code>xopc.agent.delegate</code>', '已安装且获批的应用可发起一次受限文本或 JSON 推理。当前输入由应用明确提供。预览中不可用。', source('delegation', '推理输入、预算和返回')],
  ['自动化', '<code>xopc.automations.*</code>、<code>automation.watchRun()</code>、<code>reviewProposal()</code>', '读取已授权定义、发起已审阅运行并跟踪事件。新建或变更先提交提案，由用户在宿主审核。预览中不可用。', source('automations', '提案、执行与回执')],
];

const sdkPage = page('Local App SDK 能力手册', '按应用的需求选择接口，并核对它在预览、已安装应用和移动端中的行为。', 'local-app-sdk', [
  ['bridge', 'SDK 如何接入宿主'], ['built-in', '界面与本应用数据'], ['records', '结构化记录与离线'], ['capabilities', '受授权的宿主能力'], ['debug', '排查调用失败'],
], `
  ${section('bridge', '一次 SDK 调用怎样到达宿主', `
    ${flow([
      ['code', '应用界面', '等待 client.whenReady()'],
      ['link', 'SDK Transport', 'Web 消息或移动端 Bridge'],
      ['gateway', '宿主校验', '按应用、版本和权限核对'],
      ['receipt', '结果回到界面', '显示成功、待同步或错误'],
    ])}
    <p>Local App 在 Web 的沙箱 iframe 或手机的 WebView 中运行。界面调用 SDK 传递请求，由宿主访问 Gateway 或执行移动端操作。Gateway 凭据留在宿主；App 工坊预览按会话绑定，如为已安装应用，则按活动版本和用户授予的范围校验。</p>
    ${refLinks([source('transport', 'SDK Transport'), source('webBridge', 'Web 宿主的记录接口'), source('capabilityRuntime', 'Gateway 授权与调用')])}`)}
  ${section('built-in', '界面体验与本应用数据', `
    <dl class="app-doc-files">
      <div><dt>主题</dt><dd><code>theme.getTheme()</code>、<code>theme.onThemeChange()</code> 读取宿主主题和变化。</dd></div>
      <div><dt>偏好设置</dt><dd><code>storage.get/set/remove/keys</code> 保存筛选偏好等小数据。预览使用会话存储，安装态使用宿主管理的应用存储。</dd></div>
      <div><dt>业务记录</dt><dd><code>records.list/upsert/delete/onChange</code> 管理清单、打卡等结构化数据。集合由 <code>ui.collections</code> 声明。</dd></div>
      <div><dt>连接状态</dt><dd><code>connectivity.getState()</code>、<code>connectivity.onChange()</code> 用于呈现在线、离线或待同步状态。按宿主返回的信息显示。</dd></div>
      <div><dt>设备与界面</dt><dd><code>media.pickImage()</code>、<code>device.haptics()</code>、<code>ui.share()</code>、<code>ui.openProduct()</code> 按宿主和权限工作；Web 的触觉反馈为空操作，选择图片允许取消。</dd></div>
    </dl>
    <p>通用 Extension UI SDK 还定义了 <code>agent</code>、<code>session</code> 和 <code>config</code>。Local App 开发以当前宿主放行的接口为准。如需模型推理，使用单独授权的 <code>xopc.agent.delegate</code>。</p>
    ${refLinks([source('types', 'SDK 类型与方法')])}`)}
  ${section('records', '用 Records 保存可以跨端同步的数据', `
    <p><code>records</code> 适合需要共享或由 Ada、自动化读取的结构化记录。清单定义字段类型和必填项，宿主按应用与集合保存记录。<code>storage</code> 更适合轻量界面偏好。</p>
    ${code(`async function markFirstUnreadDone(client, clientMutationId) {
  const { records } = await client.records.list('articles', { limit: 20 });
  const item = records.find(record => record.data.status === 'todo');
  if (!item) return;
  return client.records.upsert('articles', {
    recordId: item.recordId,
    expectedVersion: item.version,
    clientMutationId,
    data: { ...item.data, status: 'done' },
  });
}`)}
    <p>写入已有记录时传 <code>expectedVersion</code>，冲突时回读最新版本并让用户决定。每次操作生成一个 <code>clientMutationId</code>，同一操作重试沿用它。移动端在支持的记录操作上可以提供离线队列，<code>queuedOffline</code> 表示等待同步。调用宿主业务能力的按钮仍要处理 Gateway 离线。</p>
    ${refLinks([source('recordContract', '记录字段和版本契约'), source('records', '记录持久化'), source('agentRecords', 'Ada 与自动化的记录入口'), source('offlineSync', '同步入口'), source('ios', 'iOS Bridge'), source('android', 'Android Bridge'), source('harmony', 'HarmonyOS Bridge')])}`)}
  ${section('capabilities', '申请并调用宿主管理的能力', `
    <ol class="app-doc-instructions">
      <li><p>由开发者在已认证的 Gateway 能力目录 <code>GET /api/local-app-capabilities/catalog</code> 查找绑定。清单 <code>ui.capabilities</code> 逐项写入 <code>id</code>、<code>majorVersion</code>、<code>descriptorDigest</code>。</p></li>
      <li><p>安装或更新后，由用户在宿主授权界面选择实际可以访问的记录、项目、账号或操作。<code>client.ui.reviewPermissions()</code> 可以打开审核入口。</p></li>
      <li><p>在 SDK 就绪后用 <code>capability.describe()</code> 核对已声明能力，再用 <code>capability.call()</code> 提交。写操作按相应契约传稳定的 <code>idempotencyKey</code>，遇到结果未确认时沿用。</p></li>
    </ol>
    ${file('示例 · 读取已获批的笔记', capabilityCode, true)}
    ${refLinks([source('capabilityCatalog', '已认证的能力目录'), source('capabilityRuntime', '绑定和授权实现')])}
    <div class="app-doc-capabilities">${capabilityGroups.map(([title, methods, summary, ref]) => `<article class="paper"><h3>${title}</h3><p class="app-doc-methods">${methods}</p><p>${summary}</p>${ref}</article>`).join('')}</div>`)}
  ${section('debug', '按现象定位失败', `
    <dl class="app-doc-files">
      <div><dt>按钮一直灰色</dt><dd>确认打包输出路径、脚本引用和 <code>whenReady()</code>。在工坊查看预览错误和 SDK 初始化。</dd></div>
      <div><dt>权限不足或契约变化</dt><dd>核对已声明的能力、活动发布版本、当前资源范围与契约摘要。变更绑定后重新验证、发布并审核。</dd></div>
      <div><dt>预览里找不到能力</dt><dd>确认预览模式。示例与隔离验收使用临时数据。模型推理、自动化、外部连接器和文件授权操作需要在已安装应用验证。</dd></div>
      <div><dt>手机保存后未同步</dt><dd>读取 <code>queuedOffline</code> 和 <code>pendingMutations</code>，等 Gateway 重连。出现版本冲突时取回服务器版本，再决定如何合并。</dd></div>
    </dl>
    ${refLinks([source('security', '运行边界与授权'), source('previews', '预览支持范围')])}
    <p class="app-doc-next"><a class="button secondary" href="./local-apps.html#example">${icon('back')} 回到阅读清单示例</a></p>`)}
`);

export const localAppPages = { 'local-apps': guide, 'local-app-sdk': sdkPage };
