# xopc Atlas

[xopc 技术架构图谱](https://xopcai.github.io/xopc-atlas) 从产品全景走到运行链路和模块源码。一个合成 CSV 委派案例串起消息、提示词、模型缓存、Worker 验收与交付。

- **图解课程** 从首页产品地图选场景，再从 [运行链路](https://xopcai.github.io/xopc-atlas/journey.html) 点入机制章节。支持节点深链、返回原步骤、键盘操作和静态流程文字。
- **分支回执** 聊天恢复、自动报告、连接与跨端使用固定源码版本的合成样本，由真实 xopc 组件生成。复验时在核验版本的 xopc checkout 中运行 `node_modules/.bin/tsx /path/to/xopc-atlas/scripts/course/render-side-evidence.mts .`。
- **学习路径 / 技术模块** 从产品、运行时、模型请求、数据、任务、连接和多端展开到发布与运维。章节包含交互时序、输入输出、设计取舍、版本固定的源码入口与练习。
- **模型请求实验** 在隔离工作区执行真实的 read_file，用上游会话投影函数生成首轮和带工具结果的历史。
- **Skill 加载实验** 用隔离工作区复验同名来源覆盖、项目权限、工具门控、目录注入和按需读取。
- **Tool 调用实验** 用脚本化模型响应驱动真实的 xopc 工具循环，复验延迟激活、文件读取、参数校验和回执。
- **System Prompt** 包含当前公开 xopc 源码生成的 Agent 样本，以及归档双语图谱、逐段源码、注入路径与辅助模型调用。
- **KV Cache** 用真实构建器比较两个只改变活跃项目的输入，核对稳定前缀和动态后缀的指纹，并解释 Provider 适配及缓存计量。
- **站点更新** 展示源码 commit 和上一份快照的提示词差异。
- **诊断与贡献** 从真实运行时回执和标注的示意场景判断发生问题的层级。练习页提供复现反馈入口和可复制到自己 Ada 会话的课题。
- **Ada A/B** 使用历史真实模型测量和独立 Gateway 复测。公开教学数据包含匿名化的成对测量字段，站点测试复算指标。

## 本地预览

需要 Node.js 26.12.1 或更新版本。站点本身没有第三方运行时依赖。

```sh
npm run check
npm run dev
```

打开 [http://127.0.0.1:4173/xopc-atlas/](http://127.0.0.1:4173/xopc-atlas/)。构建产物位于 `dist/`。

## 更新源码快照

对公开 [xopc](https://github.com/xopcai/xopc) 使用干净的 checkout，安装它的依赖后执行：

```sh
pnpm --dir ../xopc install --filter @xopcai/xopc... --frozen-lockfile --ignore-scripts
npm run refresh -- ../xopc
npm run check
npm run build
```

刷新脚本调用 xopc 的 SystemPromptBuilder，使用内存 SQLite 与合成输入。源码链接固定到生成样本时的 xopc 提交。已有中文按精确匹配复用，新增内容先显示原文。主页面维护在 `scripts/pages.mjs`，教学章节和已核验版本维护在 `scripts/handbook/`，翻译和区块索引维护在 `scripts/prompt-reference.json`。章节源码随公开快照重新定位，正文的核验版本独立标注。

图解链路和重点机制的核验数据位于 `scripts/course/`。定时刷新对比核验提交与公开上游，并把相关源码和样本变化列在「站点更新」。人工复核图、文字和运行样本后，从目标提交生成快照，更新 `courseRevision` 及相关章节核验版本，再运行 `npm run course:freeze`。Tool 与 Skill 章节使用独立的核验样本；当前提示词快照与归档图谱有各自入口。

归档图谱保留标准产品样本。重新导入原 HTML 时使用 `node scripts/import-reference.mjs <html>`，脚本会移除本机档案分支、绝对路径和仅属于本机的源码引用，并把归档数据写入 `site/data/prompt-archive.json`。

GitHub Actions 每天 08:17（北京时间）检查 xopc 主分支，每周一 09:43 完整重建。快照有变化才提交，站点由同一条工作流部署。也可以在 Actions 手动运行刷新。

源代码摘录来自 xopc，按仓库 MIT 许可证分发。
