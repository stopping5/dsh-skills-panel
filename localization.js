/**
 * Curated Chinese introductions for skills bundled with DSH or common
 * third-party DSH plugins, used by the Skills panel when the UI is Chinese or
 * as a secondary "中文介绍" when the UI is another language.
 *
 * Matching requires both the skill name and the start of its original English
 * description, so a user's own skill that happens to reuse a built-in name is
 * not relabeled with the wrong introduction. A skill can also supply its own
 * `description_zh` / `whenToUse_zh` frontmatter keys (see frontmatter.js),
 * which take precedence over this table.
 *
 * @module dsh-skills-panel/localization
 */

/**
 * @typedef {object} BuiltinZhEntry
 * @property {string} name - skill name.
 * @property {string} prefix - required prefix of the original description.
 * @property {string} description - Chinese introduction/summary.
 */

/** @type {readonly BuiltinZhEntry[]} */
export const BUILTIN_ZH_DESCRIPTIONS = Object.freeze([
  {
    name: 'dsh-doc',
    prefix: 'Use when a task needs facts about DeepSeek Harness (DSH) itself',
    description: '需要了解 DeepSeek Harness（DSH）自身的事实或文档时使用：例如当前安装版本的功能、设置、插件、Agent 预设、工具或 Cordis API 如何工作；设计、评审、构建、安装、启用或调试 DSH 插件、Bundle、MCP 连接、Agent 预设、插件图标与详情页、DSH 工具定义或 Skill；以及把插件或 Profile 升级到新版 DSH 时。加载本技能不会授予修改文件或 Profile 的权限。',
  },
  {
    name: 'dsh-upgrade-plugin',
    prefix: 'Use when installed DSH plugins stopped loading after a DSH upgrade',
    description: 'DSH 升级后已安装的插件停止加载时使用；也用于查找、修复、重新启用、升级或检查 Profile 插件与当前 DSH 版本的兼容性。加载本技能不会授予修改 Profile 的权限。',
  },
  {
    name: 'office',
    prefix: 'Create, read, edit, and validate Word, PowerPoint, and Excel files',
    description: '创建、读取、编辑和校验 Word、PowerPoint、Excel 文件；渲染 Office 文件与 PDF；转换格式或重算公式。首次使用以启用 document_render、document_convert、document_recalculate。',
  },
  {
    name: 'archify',
    prefix: 'Create validated architecture, workflow, sequence',
    description: '创建带校验的架构图、工作流图、时序图、数据流图、生命周期/状态图、ERD、类图、树形图、时间线、瀑布图等可交互 HTML 图表，支持深浅主题、动效以及图片/SVG/WebM 导出；接受需求描述或 Mermaid，也可结合仓库证据生成代码驱动的图表，并用于分析本地仓库架构健康度、耦合与重构范围；还能把回答转成一页式讲解页面（explainer），或为现有原生图表可选添加引导式故事与视频导出。',
  },
  {
    name: 'modlens',
    prefix: 'Plug-in vision for text-only models',
    description: '为纯文本模型提供视觉桥接：当对话中出现图片路径、URL 或图片占位符而模型看不到图像内容时，先运行 modlens 将图片转成结构化 JSON 证据（逐字转录、版面区域、语义与视觉线索）；也用于了解或配置 modlens 的提供方（如 Gemini、OpenAI 兼容端点、Claude 等）。',
  },
  {
    name: 'diagnose-windows-sandbox-acl',
    prefix: 'Use on Windows for unexpected DSH sandbox access denials',
    description: '在 Windows 上遇到非预期的 DSH 沙箱访问拒绝时使用：例如工作区写入或目录列出失败，或本应可读的路径无法读取。内置命令会检查该路径及其每一级父目录，并在同一次运行中修复它能证明的 ACL 问题；预期的沙箱隔离拒绝无需修复。',
  },
  {
    name: 'dsh-market-install-card',
    prefix: 'Offer a clickable community plugin install card',
    description: '在回答下方展示可点击的 dsh-market 社区插件安装卡片，用于推荐社区插件并让用户一键安装；仅在确认插件存在于 dsh-market 目录时使用。',
  },
  {
    name: 'dsh-badge',
    prefix: 'Add the official “powered by dsh” badge',
    description: '为文档、Pull Request、Merge Request 等由 DeepSeek Harness 产出的内容添加官方 “powered by dsh” 徽章；也用于用户询问 dsh 徽章、powered-by-dsh 署名或可复用徽章素材时。',
  },
  {
    name: 'confluence-reader',
    prefix: 'Provide read-only access to Confluence through the Confluence MCP tools',
    description: '通过 Confluence MCP 工具只读访问 Confluence：按 URL、pageId 或标题获取页面，列出子页面与后代页面，使用 CQL 搜索，分块读取大页面正文，并把存储格式的 XHTML 转成可读 Markdown；适用于任意 Confluence wiki 查询，包括金太阳/JTYAPP 等内网文档。',
  },
])

/**
 * Find the curated Chinese introduction for a registry summary.
 * @param {{ name?: unknown, description?: unknown }} skill - skill summary.
 * @returns {{ description: string } | undefined} Chinese introduction, when the name and English prefix match.
 */
export function builtinZhFor(skill) {
  if (typeof skill?.name !== 'string' || typeof skill?.description !== 'string') return undefined
  const entry = BUILTIN_ZH_DESCRIPTIONS.find(candidate => candidate.name === skill.name
    && skill.description.startsWith(candidate.prefix))
  return entry === undefined ? undefined : { description: entry.description }
}
