export const skillsRevision = '28e6400a9ca7a882823c1d28103b8ef954c7abf7';

export const skillLessons = {
  'skill-loading': {
    tag: 'Agent Runtime',
    title: 'Skill 加载机制',
    summary: '追踪 SKILL.md 怎样被发现、筛选并编入模型可见目录，以及 Agent 何时才读取正文。',
    question: 'Skill 已装在项目目录，为什么在设置里能找到，Ada 这轮却没加载它？',
    flow: [
      ['决定从哪里发现', '本地加载器解析额外目录、启用的插件、内置目录、全局目录和工作区目录。同源根去重；工作区 .agents/skills 作为只读兼容来源，需要明确的项目信任。', '工作区、Agent、项目、信任与来源配置', '带来源和优先级的候选目录', 'skillSources'],
      ['解析并合并', '读取 SKILL.md 及其 frontmatter。同名候选按优先级合并；工作区 .xopc/skills 优先于受信的项目 .agents/skills，后者优先于 xopc 全局目录。额外目录、插件、内置和兼容全局来源的顺序见源码。', 'Skill 文档及来源', '有效 Skill 集合与诊断', 'skillLoader'],
      ['筛选当前回合', '先按 Agent 的 Skill allowlist，再看共享启用状态、可被模型调用的标志和依赖。工具门控按本轮注册的工具集处理 requires_* 和 fallback_for_*。', '有效集合、Skill 配置、Agent allowlist 和工具集', '当前回合可见的 Skill', 'skillVisibility'],
      ['注入有预算的目录', '本轮提供 skill_view 时，SystemPromptBuilder 可把 &lt;available_skills&gt; 追加在稳定前缀。目录通常只列名称和描述，较大目录可以压缩条目或给出 &lt;more_skills&gt; 提示。', '可见 Skill 集合与目录预算', '稳定前缀中的名称和描述', 'skillCatalog'],
      ['需要时读取正文', '模型可用 skills_list 搜索目录中未展开的条目，再用 skill_view 读取 SKILL.md 或允许的附属文件。skill_view 会按当前 Agent 与工具集重做可见性检查。', 'Skill 名称、可选相对路径和本轮上下文', '正文、截断结果或明确拒绝原因', 'skillView'],
      ['刷新运行时', '发生磁盘或信任变化时，SkillManager 重扫来源并更新版本与诊断；仅配置变化可以基于已加载的 Skill 重算目录。AgentManager 会按相关变化更新运行时提示词。', '磁盘、信任或配置信号', '更新后的 Skill 目录和提示词', 'skillReload'],
    ],
    lab: 'skill-loading',
    example: ['同名 CSV Skill 的加载结果', '全局与项目 .agents/skills 里都存在 atlas-csv-check。\n项目版本声明 requires_tools: [read_file]。', '项目未受信时，全局版本生效。\n项目受信时，兼容目录里的版本生效。\n没有 read_file 时，项目版本虽然已发现，仍不会进入当前 Agent 的目录。此阶段不会回退到已被覆盖的全局版本。', '下方实验从公开源码实际生成，覆盖来源竞争、工具门控和正文读取。'],
    decisions: [
      ['找到、启用、可见、读取是四件事', '已安装表示文件被发现。是否能在当前会话使用，还要经过启用、依赖、Agent allowlist 和工具门控。缺少必需工具时，已安装的 Skill 也不能靠加载目录取得它。', 'skillGating'],
      ['目录常驻，正文按需', '目录只带必要摘要，并按置顶状态和来源优先级排序。默认最多 50 项、目录 12,000 字符；超过预算的可见条目可用搜索补足。用户显式写 /skill:名称 时，展开通过同样可见性筛选的 Skill 到输入。', 'skillManager'],
      ['来源与读取边界分别校验', '工作区来源遵从信任策略；正文与附属文件读取遵从 Skill 目录边界。公开加载器也支持由认知资产存储提供虚拟文档，走解析与重名合并。', 'cognitiveSkillStore'],
    ],
    exercise: ['复验项目优先级、工具门控和目录裁剪', '先看未受信与受信工作区的同名 Skill 结果，再去掉 read_file，比较目录与 skill_view 的拒绝回执。若只在目录列表找不到条目，还要核对是否被预算延后。', 'skillLoaderTests', 'pnpm exec vitest run src/agent/skills/__tests__/load-skills.test.ts src/agent/skills/__tests__/skill-tool-gating.test.ts src/agent/skills/__tests__/format-skills-prompt.test.ts src/agent/skills/__tests__/skill-view-path.test.ts'],
    related: ['agent-tools', 'tool-calling', 'system-prompt', 'kv-cache', 'connections'],
  },
};
