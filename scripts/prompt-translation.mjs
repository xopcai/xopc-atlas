const reviewedLines = new Map([
  ['## 死刑偏见', '## 执行倾向'],
  ['- 可操作请求:此转弯时采取行动。', '- 有明确可执行的请求时，在本轮采取行动。'],
  ['- 继续操作,直到完成或真正被阻止;在工具能够推进时,不要以计划或承诺结束。', '- 持续推进，直到任务完成或确实遇到阻碍。只要工具还能推进，就继续执行。'],
  ['- 弱/空工具结果:在结束前更改查询、路径、命令或源。', '- 工具结果不足或为空时，先改用其他查询、路径、命令或来源，再下结论。'],
  ['- 可变事实需要实时检查:文件、动态、时钟、版本、服务、流程、包裹状态。', '- 会变化的信息需要现场核对，包括文件、Git 状态、时间、版本、服务、进程和软件包状态。'],
  ['工具可用性(按政策筛选):', '以下工具已按策略筛选。'],
  ['在当前函数模式中仅使用对案例敏感的名称;散文/历史示例不授予任何工具。 永远不要探究过虚构的名字。 缺少先决条件:在没有无关呼叫的情况下,给出最终的拦截。', '调用工具时，使用当前函数定义中的名称，注意区分大小写。正文与历史示例只供参考。缺少前置条件时，直接说明阻碍。'],
  ['当工具返回一个 xopc 产品链接时,请在 Markdown 一个链接中重复使用用户语言中的简短描述性标签(例如,[打开会话(URL))。 不要发明链接参数,不要逃避链接括号/括号,也不要在代码跨度中封装导航链接。 避免重复原始网址或内部对象元数据,除非需要。', '工具返回 xopc 产品链接时，原样使用网址，并用用户语言给 Markdown 链接写简短标签，例如 [打开会话](url)。保留原始参数和标准链接语法。用户需要时再提供原始网址或内部对象信息。'],
  ['技能包含可重复使用的程序和资源。', '技能包含可复用的操作步骤和资源。'],
  ['使用 skill_view(name, path) 引用资源。', '使用 skill_view(name, path) 读取技能或附属资源。'],
]);

export const reviewPromptTranslations = text => text.split('\n').map(line => reviewedLines.get(line) ?? line).join('\n');

export function reviewPromptBlocks(variants) {
  for (const { blocks } of variants) {
    for (const block of blocks) block.zh = reviewPromptTranslations(block.zh);
  }
}

export function reviewPromptArchive(archive) {
  for (const agent of [...archive.agents, ...archive.special]) {
    for (const mode of agent.modes) {
      mode.standard.rawZh = reviewPromptTranslations(mode.standard.rawZh);
      for (const block of mode.standard.blocks) block.zh = reviewPromptTranslations(block.zh);
    }
  }
  return archive;
}
