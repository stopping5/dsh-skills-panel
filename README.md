# dsh-skills-panel（技能面板）

在 DSH 左侧边栏增加一个 **技能（Skills）** 入口：点开后在一个页面里查看当前 Profile 可用的全部技能，支持即时搜索、按来源筛选、区分**自创**与**系统自带**，并可通过「管理」打开每项技能的**全局共享**与**调用权限**开关。

## 功能

- **侧边栏快捷入口**：与 Plugins 等入口并列，侧边栏折叠成图标栏时也可点击；不需要先打开某个会话。
- **检索**：在页面顶部输入关键词，按名称、描述、适用场景、来源、提供方或文件路径匹配（空格分隔的多个关键词需同时命中）；搜索与筛选都在浏览器本地完成，输入即时生效。
- **区分自创与系统自带**：每张卡片带 **自创** 或 **系统自带** 标签与更细的来源说明；顶部筛选显示各分类数量；摘要显示总数、自创数、系统自带数。
- **全局启用标签**：浏览模式下每张卡片始终显示全局状态标签——**全局启用**（绿色）、**未全局启用**（中性）或 **全局状态未知**（运行时/未知来源，不宣称已全局）；无需进入管理模式即可看出该技能是否已全局启用。
- **查看详情**：卡片默认显示名称、来源、调用方式、描述与路径；点「展开详情」可查看完整描述、适用场景、提供方与完整文件位置。
- **中文介绍**：只要技能有中文介绍，卡片与展开详情就优先展示中文；展开详情可对照原始描述「原文」。自定义技能可直接写中文 `description`，或在 frontmatter 中提供 `description_zh` / `whenToUse_zh`。
- **管理开关**：点右上角 **管理** 后，每张卡片展开「范围与权限」：
  - **全局可用**（仅工作区/预设本地的自创技能，即 `sourceKind` 为 `project` 或 `custom-dir`）：开启后，技能进入 Host 全局技能层，其他工作区、以及挂载了技能工具的预设会话都能发现并加载它。关闭后只保留在它的来源工作区或预设中（来源工作区内的文件不会被删除）。
  - **允许模型调用**（`modelInvocable`）与 **允许用户调用**（`userInvocable`）：对本地文件系统技能（项目、用户、自定义目录）直接改写其 `SKILL.md` 里的 `disable-model-invocation` / `user-invocable`，只改这两个键，其余 frontmatter、注释和正文原样保留。
  - 系统自带、用户级、插件提供的技能：**全局可用** 开关显示为已开启但锁定（它们本来就在支持技能的会话中可用）；运行时或外部来源技能的全局状态取决于提供方，显示为中性/未知状态（不宣称已全局）；**权限开关** 对系统/插件技能只读并说明「由 DSH 或插件提供，权限不可在此修改」。
- **会话范围提示**：管理模式下读取 Profile 的预设组合清单，列出哪些预设挂载了技能工具（`@deepseek-ai/dsh-tool-skill`）、哪些没有；没有技能工具的预设（本机为 `chat`、`minimal`）不会向模型提供 `skill` 工具，也不能用 `/名称` 注入，任何技能都无法在这些会话中使用。
- **刷新与状态**：刷新按钮、加载骨架、空目录、无搜索结果、刷新失败保留旧数据、部分来源不可用提示、修改失败就地提示与重试、403/401 权限提示；中英文文案；颜色全部来自宿主主题 token。

## 自创与系统自带的判定

**系统自带**（蓝色标签）指由 DSH 安装本身提供的技能：

- 技能提供方是随包提供方：`dsh-office`（office）、`dsh-badge`（dsh-badge）、`dsh-windows-acl`（diagnose-windows-sandbox-acl）；
- 或技能的 `SKILL.md` 位于 DSH 安装内：Host 从 `ctx.profileContext.installAnchor` 解析运行中的 DSH 包位置（`DSH_INSTALL_DIR` 仅作非 profile 启动的回退），据此识别安装目录、打包的 `app.asar` / `node_modules/@deepseek-ai/dsh-*` 以及源码检出中 `packages/` 下的 bundled 技能根（例如 `dsh-doc`、`dsh-upgrade-plugin`）。

**自创**（橙色标签）指其余技能，来源说明会进一步区分：

| 来源说明 | 判定依据 | 全局开关 | 权限开关 |
|---|---|---|---|
| 项目技能 | 工作区中的 `.dsh/skills` 或 `.agents/skills`（source 为 `project-dsh` / `project-agents`） | 可切换 | 可编辑 |
| 自定义目录 | 通过 `customSkillDirs` 配置的目录（source 为 `custom`） | 可切换 | 可编辑 |
| 用户技能 | `~/.dsh/skills` 或 `~/.agents/skills`（source 为 `user-dsh` / `user-agents`） | 已全局（锁定） | 可编辑 |
| 插件技能 | 非系统自带的 `bundled` 技能或插件注册的技能（例如第三方插件附带的技能） | 已全局（锁定） | 只读 |
| 运行时技能 | 运行时注册的技能（source 为 `runtime`） | 未知（锁定，不宣称） | 只读 |
| 外部来源 | 其他自定义 provider | 未知（锁定，不宣称） | 只读 |

> 说明：由第三方插件提供的技能不是 DSH 系统自带的，因此归入「自创」大类，但卡片上的来源说明会写明「插件技能」，与手写的项目技能、用户技能区分开。

## 中文介绍

技能卡片和展开详情里的介绍按以下优先级取中文文本：

1. **技能文件自身的本地化字段**：`SKILL.md` frontmatter 中的 `description_zh` / `descriptionZh` / `description-zh` / `description_zh-CN` / `description_zh_CN`（以及 `whenToUse_zh` / `whenToUseZh` / `whenToUse-zh` / `when_to_use_zh`）。Host 读取目录时会读取每个有文件路径的技能，把这些字段合并进目录行，优先级高于内置表。
2. **插件内置的中文介绍表**：`localization.js` 为随 DSH 提供或常见插件/工作区技能维护中文简介，按「技能名 + 原始英文描述前缀」双重匹配（当前包括 `office`、`dsh-doc`、`dsh-upgrade-plugin`、`diagnose-windows-sandbox-acl`、`archify`、`modlens`、`dsh-market-install-card`、`dsh-badge`、`confluence-reader`）。同名但英文描述前缀不匹配的自建技能不会误用内置翻译。
3. **原始 `description`**：没有匹配时直接显示技能自己的描述；如果描述本身就是中文，会原样显示。

显示规则：

- 有中文介绍时，卡片主介绍与适用场景优先使用中文，不受当前界面语言限制；若原始描述与中文不同，展开详情会额外显示「原文」，方便对照。
- 没有中文介绍时，直接显示技能自己的原始 `description`（若本身就是中文则原样显示）。
- 搜索同时匹配原始描述和中文介绍，因此用中文关键词也能搜到英文描述的技能。
- 中文介绍是**摘要/意译**，不保证逐字对应原文；技能加载后模型仍读取完整的原始 `SKILL.md`。

## 全局能力与跨会话使用

DSH 的 skill 本体不是独立的权限对象；它由技能提供方按作用域进入技能注册表，再由挂载了 `@deepseek-ai/dsh-tool-skill` 的 Agent 预设暴露给模型与 `/名称`。因此「让其他会话也能用」分两层：

1. **技能发现/加载范围**：本插件给本地自创技能提供 **全局可用** 开关。开启后，Host 在技能注册表的**全局层**注册一个名为 `skills-panel-global` 的 provider（rank 100），列出清单中的技能。任何预设的 Agent 都会合并全局层，所以其他工作区、其他预设的会话都能看到并加载它，**不需要复制技能文件**，也不修改 DSH 安装或 Profile 组合。
   - 来源工作区里，原来的文件系统 provider 仍在预设层提供同一技能（最近层优先），与全局层内容一致；全局层只是让其他会话也能发现它。
   - 面板只共享本地自创技能（项目/自定义目录）；用户级技能本来就在所有支持技能的工作区可见；插件/系统/运行时技能由各自提供方提供，不需要也不允许在此「再全局化」。
   - 全局状态按**名称 + 源文件路径**对应：清单记录共享的 `path`，只有当前卡片对应的文件路径与清单一致时才显示「已全局」并可关闭。若另一工作区存在同名但不同路径的本地技能，它会遮住全局共享条目；此时该卡片不显示「全局」徽标，并提示「同名技能已从其他路径全局共享；开启会把全局共享切换为当前这份文件」。关闭不会误删另一路径的共享记录（服务端以 409 `global-path-mismatch` 拒绝），开启才会把清单改为当前文件。
   - 全局清单的变更通过注册级 `invalidate()` 清空技能注册表缓存；已打开的页面若 `/` 菜单仍显示旧目录，刷新页面或切换会话即可；模型侧目录在下一步 pre-step 重新计算后生效。
2. **预设是否挂载技能工具**：这是每个会话能否使用任何 skill 的前提。管理模式的提示会列出当前 Profile 中支持技能的预设与不支持的预设。本机 `cordis`、`standard`、`ptc` 支持；`chat`、`minimal` 没有挂载 `tool-skill`，**任何技能（包括全局技能）都无法在这些预设的会话里使用**。若要在这类会话使用技能，需要在预设组合里加入 `@deepseek-ai/dsh-tool-skill`（以及 `@deepseek-ai/dsh-skill-filesystem` 或其他技能提供方）；这属于 DSH 预设配置，不由本面板修改。

### 全局清单与存储

- 清单保存在 `$DSH_HOME/skills-panel/state.json`（Windows 上通常是 `%USERPROFILE%\.dsh\skills-panel\state.json`），形如：
  ```json
  {
    "version": 1,
    "globals": {
      "my-skill": {
        "path": "D:/work/project/.dsh/skills/my-skill/SKILL.md",
        "description": "…",
        "whenToUse": "…",
        "invocation": { "modelInvocable": true, "userInvocable": true },
        "source": "project-dsh",
        "addedAt": "…"
      }
    }
  }
  ```
- 清单只保存**源文件的绝对路径与回退元数据**；provider 每次列目录时都会重新读取源 `SKILL.md`，尽量实时解析 description / whenToUse / 调用权限；若遇到不支持的复杂 YAML，会回退到启用全局时保存的元数据。
- 源文件被移动或删除后，下一次读取目录会自动清理对应清单项（`pruneMissing`）；无法读取（权限等非 ENOENT 错误）时保留条目并提示列表可能不完整。
- 清单文件损坏（非法 JSON 或结构异常）时会被重命名为 `state.json.corrupt-<时间戳>`，以空清单继续运行并提示列表不完整；不会让插件崩溃。
- 全局共享对所有会话生效，没有按会话或按工作区的例外清单；关闭全局只影响其他工作区/预设的可见性，不删除源技能，也不影响它在本工作区内的可用性。

### 权限开关写什么

对本地文件系统技能，权限开关只改写 `SKILL.md` 顶部 frontmatter 的两个顶层键：

```yaml
---
name: my-skill
description: …
disable-model-invocation: false   # true 表示模型不可调用
user-invocable: true              # false 表示用户不能用 /名称 调用
---
```

- 只替换/补写这两个键的顶层行；已有重复键会合并；其他键、嵌套映射（如 `metadata`）、注释和正文保持原样；CRLF 换行保留。
- 写入采用「同目录临时文件 + rename」原子替换，崩溃或写入失败不会把原 `SKILL.md` 截断；若权限已写入但全局清单保存失败，会尝试把源文件回滚为原内容后再报告错误。
- 两项都可以关闭（技能仍在列表中，但模型和 `/名称` 都不会使用它）。
- 系统/插件技能的文件位于只读安装包（`app.asar` 或 profile 包）内，权限由提供方决定，本面板不会改写它们。
- 修改失败（文件只读、frontmatter 缺失、磁盘错误等）会就地提示错误，不假装保存成功。

## 数据与权限

- 页面通过同源 `GET skills-panel/catalog` 读取目录，通过同源 `POST skills-panel/action` 提交开关变更；Host 路由分别为 `/skills-panel/catalog`、`/skills-panel/action`，均要求已认证且为本地 owner Peer（非 owner 返回 403）。
- `POST /skills-panel/action` 只接受 `content-type: application/json`，请求体上限 8 KiB；动作只有：
  - `{ "action": "global", "name": "<skill>", "enabled": true|false }`
  - `{ "action": "permissions", "name": "<skill>", "modelInvocable": true|false, "userInvocable": true|false }`
  服务端只从当前目录解析技能的真实路径与能力，从不信任客户端传来的路径；不满足能力条件时返回 422 及稳定错误码（`global-not-supported` / `permissions-not-editable`），同名路径冲突的关闭操作返回 409 `global-path-mismatch`，未知技能返回 404 `skill-not-found`，超过 8 KiB 的请求体返回 413。
- 写操作串行执行；全局共享清单原子写入（临时文件 + rename）；修改权限后调用全局 provider 的注册级失效，强制注册表重新收集（因此本地文件系统的 watcher 即使尚未触发，也能立即读到新权限），然后返回刷新后的完整目录。客户端在动作开始时会中止在途的刷新读取并递增请求序号，避免旧目录响应覆盖动作返回的新目录。
- 页面只读取技能元数据（名称、描述、适用场景、路径、调用方式、来源），**不读取也不执行技能正文**（除非后续在会话中真正加载技能）；不写入会话日志或预设配置。
- 需要 Web / Desktop Host 提供 `webServer` 服务；无 Web 服务的组合里本插件保持不激活。

## 安装

本包是标准 DSH bundle（`package.json` 声明 `dsh.bundle.patch`）：

```json
"dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
```

当前构建针对 **DSH 0.3.0-rc.2**（`engines.dsh: ^0.3.0-rc.2`，即 0.3.x 系列；更早或 0.4+ 版本会被 DSH 的版本校验拒绝）。

- **源码仓库**：<https://github.com/stopping5/dsh-skills-panel>
- **重新打包**：在仓库根目录运行 `npm pack`，会生成 `dsh-skills-panel-<version>.tgz`（只包含运行所需文件）。

在其他 DSH 中安装（任选其一）：

1. 在目标 DSH 的 **Plugins → 添加插件** 中输入/粘贴 `.tgz` 的绝对路径，或本仓库的 Git 地址 `https://github.com/stopping5/dsh-skills-panel`，按提示安装并启用；
2. 或把 `dsh-skills-panel` 整个目录复制到目标机器，在 **Plugins → 添加插件** 中选择/输入该目录的绝对路径；
3. 或在目标 profile 中用 `plugin_manager` 的 `install_bundle`，`target` 指向该目录。

安装后侧边栏出现「技能」入口；安装时由目标 profile 的包管理器写入依赖与 Bundle 选择，通常不需要手动编辑 profile 文件。全局共享清单保存在**目标机器自己的** `$DSH_HOME/skills-panel/state.json`，不会随安装包迁移；源技能路径是机器相关的，换机后需要按新路径重新开启全局共享。

## 限制

- **预设不具备技能工具时无解**：`chat`、`minimal` 等未挂载 `@deepseek-ai/dsh-tool-skill` 的预设不提供任何技能用法；全局共享无法绕过这一组合约束，面板只负责如实提示。要支持这些预设，请编辑对应预设组合加入技能工具与提供方。
- **全局共享是引用，不是拷贝**：共享条目指向源 `SKILL.md`；把源文件移走/删除后，其他会话会失去该技能（清单自动清理）。需要独立副本时请自行复制到用户技能目录或插件包。
- **只能共享本地自创技能**：系统、插件、运行时技能已有各自的提供方与作用域，管理面板只读展示其状态，不提供全局化或权限改写。
- **权限改写仅限本地文件系统技能**：系统/插件技能可能位于 `app.asar` 或 profile 包中，本面板不修改；它们的 `disable-model-invocation` / `user-invocable` 由提供方决定。
- **全局 provider 的元数据解析是尽力而为**：支持常见 plain / 单双引号 / `|` / `>` 标量；复杂 YAML 结构会回退到启用全局时保存的元数据，源文件描述修改后可能需关闭再开启全局来刷新回退值。
- **中文介绍是内置摘要**：内置翻译按技能名与英文描述前缀匹配，上游技能描述改动后可能不再命中而回退显示原文；此时可在 `SKILL.md` 里加 `description_zh` 覆盖，或更新 `localization.js`。中文介绍不替代原始 `SKILL.md`。
- **同名冲突不是合并**：技能身份仍是名称；两个工作区各自共享同名技能时，清单只能指向最后开启的那一份。不同路径的同名本地技能在各自工作区显示；被遮挡的全局共享条目不会在卡片上显示为已开启。
- **已打开会话的 `/` 菜单可能缓存旧目录**：Host 技能目录在下一步会重新计算；已打开页面的 `/` 候选列表若仍显示旧列表，刷新页面或切换会话/预设即可。
- **项目技能与预设范围是并集**：面板不绑定某个会话；它列出所有已知工作区与预设中的技能。同名项目技能在不同工作区内容不同时，按「默认 preset/当前工作区优先」显示一份。
- **非 owner 连接不可用**：远程只读/协作 Peer 打开面板会看到无权读取/修改的提示。
- **仅 Web / Desktop 界面**：无 `webServer` 的 headless/TUI 组合不加载该面板；技能本身仍照常可用。
