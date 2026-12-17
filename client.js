/**
 * dsh-skills-panel browser half: a Skills entry in the left sidebar and the
 * page it opens. The page reads the authenticated Host catalog route, then
 * searches and filters locally so typing stays instant. It never imports a
 * Harness Client package: React comes from the browser module table.
 *
 * @module dsh-skills-panel/client
 */

window.__ModuleLoader__.load({
  id: 'dsh-skills-panel',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React

    /** Panel id shared by the sidebar entry and the main keyed slot. */
    const PANEL_ID = 'skills'
    /** Locale dictionary namespace. */
    const NS = 'skillsPanel'
    /**
     * Document-relative form of the Host route `/skills-panel/catalog`, matching
     * the open-in-app convention so reverse-proxied base paths keep working.
     */
    const CATALOG_ROUTE = 'skills-panel/catalog'
    /** Document-relative form of the Host POST route `/skills-panel/action`. */
    const ACTION_ROUTE = 'skills-panel/action'
    /** Document-relative form of the Host POST route `/skills-panel/open`. */
    const OPEN_ROUTE = 'skills-panel/open'

    const zh = {
      panel: '技能',
      title: '技能',
      subtitle: '查看当前 DSH 可用的技能，按来源区分自创与系统自带；点「管理」可设置全局共享与调用权限。',
      summary: '共 {total} 个技能：{custom} 个自创，{system} 个系统自带',
      refresh: '刷新',
      refreshing: '正在刷新…',
      manage: '管理',
      manageDone: '完成',
      globalBadgeOn: '全局启用',
      globalBadgeOff: '未全局启用',
      globalBadgeUnknown: '全局状态未知',
      manageSectionTitle: '范围与权限',
      manageGlobal: '全局可用',
      manageGlobalHint: '开启后，其他工作区的会话也能使用这个技能；关闭后只保留在来源工作区或预设中。',
      manageGlobalConflict: '同名技能已从其他路径全局共享；开启会把全局共享切换为当前这份文件。',
      manageGlobalUser: '用户技能默认在所有工作区可用，无需额外共享。',
      manageGlobalSystem: '随 DSH 提供，在支持技能的会话预设中可用。',
      manageGlobalPlugin: '由插件提供，默认在所有支持技能的会话中可用。',
      manageGlobalUnknown: '由运行时或外部提供方提供，可用范围取决于提供方，无法在此确认全局状态。',
      manageModel: '允许模型调用',
      manageModelHint: '关闭后模型不会在技能目录中看到它；仍可由用户在会话里用 /名称 调用（若用户调用开启）。',
      manageUser: '允许用户调用',
      manageUserHint: '开启后，用户可以在会话中输入 /技能名 直接触发它。',
      managePermissionReadOnly: '由 DSH 或插件提供，权限不可在此修改。',
      manageSaving: '正在保存…',
      manageScopeSupported: '全局技能会在以下支持技能的预设中生效：{supported}。',
      manageScopeUnsupported: '以下预设未启用技能工具，这些预设的会话无法使用任何技能：{unsupported}。',
      manageScopeUnknown: '未能读取预设组合清单；全局共享只会在挂载了技能工具的预设会话中生效。',
      errSkillMissing: '技能已不存在，请刷新后重试。',
      errGlobalUnsupported: '这个技能不支持全局共享（仅工作区或预设本地的自创技能可共享）。',
      errGlobalMismatch: '全局共享记录已被其他同名技能占用，请刷新后重试。',
      errPermissionsUnsupported: '这个技能由 DSH 或插件提供，权限不可修改。',
      errInvalid: '请求无效，请刷新后重试。',
      errAction: '修改未保存，请稍后重试。',
      errActionDetail: '详情：{detail}',
      errPermission: '当前连接无权修改技能，仅本地所有者可以操作。',
      loading: '正在读取技能…',
      loadError: '读取技能目录失败，请稍后重试。',
      loadErrorDetail: '详情：{detail}',
      permissionError: '当前连接无权读取技能目录，仅本地所有者可以查看。',
      retry: '重试',
      incomplete: '部分技能来源暂时不可用，显示的列表可能不完整。',
      searchLabel: '搜索技能',
      searchPlaceholder: '搜索名称、描述、来源或路径…',
      clearSearch: '清除搜索',
      filterLabel: '按来源筛选',
      filterAll: '全部',
      filterCustom: '自创',
      filterSystem: '系统自带',
      filterOption: '{label}，{count} 个',
      originSystem: '系统自带',
      originCustom: '自创',
      sourceSystem: 'DSH 内置',
      sourceProject: '项目技能',
      sourceCustomDir: '自定义目录',
      sourceUser: '用户技能',
      sourcePlugin: '插件技能',
      sourceRuntime: '运行时技能',
      sourceOther: '外部来源',
      cardExpand: '展开详情',
      cardCollapse: '收起详情',
      whenToUse: '适用场景',
      originalDescription: '原文',
      detailOrigin: '来源分类',
      detailSource: '提供方',
      detailSourceValue: '{provider}（{source}）',
      detailInvocation: '调用方式',
      detailPath: '文件位置',
      openLocation: '在文件管理器中显示',
      openLocationTitle: '在文件管理器中显示所在目录',
      openingLocation: '正在打开…',
      errOpenLocationUnavailable: '该技能没有可打开的文件位置。',
      errOpenUnsupported: '当前环境不支持打开本地文件位置。',
      errOpenFailed: '无法打开文件位置，请稍后重试。',
      errOpenPermission: '当前连接无权打开本地文件位置，仅本地所有者可以操作。',
      invocationBothShort: '模型/用户',
      invocationModelShort: '仅模型',
      invocationUserShort: '仅用户',
      invocationNoneShort: '不可调用',
      invocationBoth: '模型与用户均可调用',
      invocationModel: '仅模型可调用',
      invocationUser: '仅用户可调用',
      invocationNone: '不可直接调用',
      emptyTitle: '还没有发现任何技能',
      emptyHint: '可以把技能放到项目的 .dsh/skills 或用户目录 ~/.dsh/skills，也可以安装带技能的插件。',
      noResultsTitle: '没有匹配的技能',
      noResultsHint: '试试更短的关键词，或切换到其他来源筛选。',
      clearFilters: '清除搜索和筛选',
      resultCount: '显示 {shown} / {total}',
      listLabel: '技能列表',
    }

    const en = {
      panel: 'Skills',
      title: 'Skills',
      subtitle: 'Browse the skills available in this DSH profile, tell custom skills apart from the ones DSH ships with, and use Manage to share them globally or change invocation permissions.',
      summary: '{total} skills: {custom} custom, {system} built in',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      manage: 'Manage',
      manageDone: 'Done',
      globalBadgeOn: 'Globally enabled',
      globalBadgeOff: 'Not global',
      globalBadgeUnknown: 'Global status unknown',
      manageSectionTitle: 'Scope and permissions',
      manageGlobal: 'Global sharing',
      manageGlobalHint: 'When on, sessions in other workspaces can use this skill too. Turning it off keeps it only in its source workspace or preset.',
      manageGlobalConflict: 'A skill with this name is shared globally from a different file. Turning this on switches global sharing to this file.',
      manageGlobalUser: 'User skills are available across workspaces by default; no extra sharing is needed.',
      manageGlobalSystem: 'Provided by DSH and available in skill-capable session presets.',
      manageGlobalPlugin: 'Provided by a plugin and available in skill-capable sessions by default.',
      manageGlobalUnknown: 'Provided at runtime or externally; whether it is globally available depends on the provider and cannot be confirmed here.',
      manageModel: 'Model can invoke',
      manageModelHint: 'When off, the model does not see or load it; users can still invoke it with /name while user invocation is on.',
      manageUser: 'Users can invoke',
      manageUserHint: 'When on, users can trigger the skill directly with /skill-name in a session.',
      managePermissionReadOnly: 'Provided by DSH or a plugin; permissions cannot be changed here.',
      manageSaving: 'Saving…',
      manageScopeSupported: 'Globally shared skills take effect in these skill-capable presets: {supported}.',
      manageScopeUnsupported: 'These presets do not mount the skill tool, so no skill is usable in their sessions: {unsupported}.',
      manageScopeUnknown: 'Could not read the preset inventory; global sharing only takes effect in preset sessions that mount the skill tool.',
      errSkillMissing: 'This skill no longer exists. Refresh and try again.',
      errGlobalUnsupported: 'Global sharing is only available for custom skills local to a workspace or preset.',
      errGlobalMismatch: 'Global sharing for this name now points at another file. Refresh and try again.',
      errPermissionsUnsupported: 'This skill is provided by DSH or a plugin; its permissions cannot be edited here.',
      errInvalid: 'The request was invalid. Refresh and try again.',
      errAction: 'The change was not saved. Try again in a moment.',
      errActionDetail: 'Details: {detail}',
      errPermission: 'This connection cannot change skills; only the local owner can.',
      loading: 'Reading skills…',
      loadError: 'Could not load the skill catalog. Try again in a moment.',
      loadErrorDetail: 'Details: {detail}',
      permissionError: 'This connection cannot read the skill catalog; only the local owner can view it.',
      retry: 'Retry',
      incomplete: 'Some skill sources are temporarily unavailable, so this list may be incomplete.',
      searchLabel: 'Search skills',
      searchPlaceholder: 'Search names, descriptions, sources, or paths…',
      clearSearch: 'Clear search',
      filterLabel: 'Filter by origin',
      filterAll: 'All',
      filterCustom: 'Custom',
      filterSystem: 'Built in',
      filterOption: '{label}, {count}',
      originSystem: 'Built in',
      originCustom: 'Custom',
      sourceSystem: 'Shipped with DSH',
      sourceProject: 'Project skill',
      sourceCustomDir: 'Custom directory',
      sourceUser: 'User skill',
      sourcePlugin: 'Plugin skill',
      sourceRuntime: 'Runtime skill',
      sourceOther: 'External source',
      cardExpand: 'Show details',
      cardCollapse: 'Hide details',
      whenToUse: 'When to use',
      originalDescription: 'Original',
      detailOrigin: 'Origin',
      detailSource: 'Provider',
      detailSourceValue: '{provider} ({source})',
      detailInvocation: 'Invocation',
      detailPath: 'Location',
      openLocation: 'Show in file manager',
      openLocationTitle: 'Show the containing folder in the file manager',
      openingLocation: 'Opening…',
      errOpenLocationUnavailable: 'This skill has no file location to open.',
      errOpenUnsupported: 'This environment cannot open local file locations.',
      errOpenFailed: 'Could not open the file location. Try again in a moment.',
      errOpenPermission: 'This connection cannot open local file locations; only the local owner can.',
      invocationBothShort: 'Model + user',
      invocationModelShort: 'Model only',
      invocationUserShort: 'User only',
      invocationNoneShort: 'Not invocable',
      invocationBoth: 'Callable by both the model and users',
      invocationModel: 'Callable by the model only',
      invocationUser: 'Callable by users only',
      invocationNone: 'Not directly invocable',
      emptyTitle: 'No skills found yet',
      emptyHint: 'Add skills under the project’s .dsh/skills or your ~/.dsh/skills directory, or install a plugin that provides skills.',
      noResultsTitle: 'No matching skills',
      noResultsHint: 'Try a shorter keyword or switch the origin filter.',
      clearFilters: 'Clear search and filters',
      resultCount: 'Showing {shown} of {total}',
      listLabel: 'Skills list',
    }

    const SOURCE_KEYS = new Set(['system', 'project', 'custom-dir', 'user', 'runtime', 'plugin', 'other'])
    const SOURCE_LABEL_KEY = {
      system: 'sourceSystem',
      project: 'sourceProject',
      'custom-dir': 'sourceCustomDir',
      user: 'sourceUser',
      runtime: 'sourceRuntime',
      plugin: 'sourcePlugin',
      other: 'sourceOther',
    }

    /** Scoped styles; every color comes from a host theme token. */
    const STYLES = `
.dsh-skills-page {
  box-sizing: border-box;
  height: 100%;
  overflow-y: auto;
  padding: 28px 24px 48px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
}
html[data-platform='darwin'] .dsh-skills-page {
  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
}
.dsh-skills-inner {
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.dsh-skills-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 16px;
}
.dsh-skills-head-actions {
  flex: none;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.dsh-skills-heading { min-width: 0; }
.dsh-skills-title {
  margin: 0;
  font-size: 20px;
  font-weight: 500;
  line-height: 28px;
}
.dsh-skills-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-skills-refresh,
.dsh-skills-manage {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
}
.dsh-skills-refresh:hover:not(:disabled),
.dsh-skills-manage:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.dsh-skills-refresh:disabled { cursor: default; color: var(--dsw-alias-label-secondary); }
.dsh-skills-manage[aria-pressed='true'] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-manage[aria-pressed='true']:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
}
.dsh-skills-refresh:focus-visible,
.dsh-skills-manage:focus-visible,
.dsh-skills-clear:focus-visible,
.dsh-skills-chip:focus-visible,
.dsh-skills-more:focus-visible,
.dsh-skills-switch:focus-visible,
.dsh-skills-action:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 58%, transparent);
  outline-offset: 2px;
}
.dsh-skills-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.dsh-skills-search {
  position: relative;
  flex: 1 1 260px;
  min-width: 200px;
}
.dsh-skills-search-icon {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  color: var(--dsw-alias-label-secondary);
  pointer-events: none;
}
.dsh-skills-input {
  box-sizing: border-box;
  width: 100%;
  height: 36px;
  padding: 0 38px 0 34px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  outline: none;
  -webkit-appearance: none;
  appearance: none;
}
.dsh-skills-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: 1; }
.dsh-skills-input:focus {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
}
.dsh-skills-input::-webkit-search-cancel-button,
.dsh-skills-input::-webkit-search-decoration { -webkit-appearance: none; appearance: none; }
.dsh-skills-clear {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.dsh-skills-clear:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-skills-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.dsh-skills-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
}
.dsh-skills-chip:hover { border-color: var(--dsw-alias-border-l2); color: var(--dsw-alias-label-primary); }
.dsh-skills-chip[aria-pressed='true'] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-chip-count {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.dsh-skills-result {
  margin-left: auto;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.dsh-skills-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 9px 12px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent);
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 16px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent);
}
.dsh-skills-error-title {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-error-detail {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-skills-action {
  flex: none;
  height: 30px;
  padding: 0 11px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.dsh-skills-action:hover { background: var(--dsw-alias-bg-layer-2); }
.dsh-skills-action-primary {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
}
.dsh-skills-status {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-skills-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dsh-skills-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  transition: border-color 120ms ease;
}
.dsh-skills-card:hover { border-color: var(--dsw-alias-border-l2); }
.dsh-skills-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 12px;
  min-width: 0;
}
.dsh-skills-card-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
}
.dsh-skills-glyph {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-skills-name {
  margin: 0;
  min-width: 0;
  font-family: ui-monospace, 'Cascadia Code', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsh-skills-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border: 0.5px solid transparent;
  border-radius: 999px;
  font-size: 11px;
  line-height: 18px;
  font-weight: 500;
  white-space: nowrap;
}
.dsh-skills-badge-system {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-skills-badge-custom {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 13%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.dsh-skills-global-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border: 0.5px solid transparent;
  border-radius: 999px;
  font-size: 11px;
  line-height: 18px;
  font-weight: 500;
  white-space: nowrap;
}
.dsh-skills-global-badge-on {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 11%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.dsh-skills-global-badge-off {
  border-color: var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}
.dsh-skills-global-badge-unknown {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent);
  color: var(--dsw-alias-label-secondary);
}
.dsh-skills-source {
  flex: none;
  font-size: 12px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.dsh-skills-invocation {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
}
.dsh-skills-desc {
  margin: 0;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  overflow-wrap: anywhere;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-desc-expanded {
  display: block;
  overflow: visible;
  -webkit-line-clamp: unset;
}
.dsh-skills-card-foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px 12px;
  min-width: 0;
}
.dsh-skills-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  flex: 1 1 auto;
  min-width: 0;
}
.dsh-skills-more {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-height: 28px;
  box-sizing: border-box;
  padding: 4px 7px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
}
.dsh-skills-more:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent); }
.dsh-skills-chevron { transition: transform 120ms ease; }
.dsh-skills-chevron-open { transform: rotate(180deg); }
.dsh-skills-details {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: 1px;
  padding-top: 10px;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
}
.dsh-skills-manage-banner {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-skills-manage-banner p { margin: 0; overflow-wrap: anywhere; }
.dsh-skills-manage-panel {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-skills-manage-title {
  margin: 0 0 2px;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-switch-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
}
.dsh-skills-switch-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dsh-skills-switch-label {
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-switch-desc {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-skills-switch {
  position: relative;
  flex: none;
  box-sizing: border-box;
  width: 34px;
  height: 20px;
  margin-top: 1px;
  padding: 0;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}
.dsh-skills-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary);
  transition: transform 120ms ease, background-color 120ms ease;
}
.dsh-skills-switch[aria-checked='true'] {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
}
.dsh-skills-switch[aria-checked='true'] .dsh-skills-switch-thumb {
  transform: translateX(14px);
  background: var(--dsw-alias-bg-base);
}
.dsh-skills-switch[aria-checked='mixed'] {
  border-color: var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-skills-switch[aria-checked='mixed'] .dsh-skills-switch-thumb {
  transform: translateX(7px);
  background: var(--dsw-alias-label-secondary);
}
.dsh-skills-switch[aria-disabled='true'] {
  opacity: 0.55;
  cursor: default;
}
.dsh-skills-manage-status {
  margin: 2px 0 0;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-skills-action-error {
  margin: 2px 0 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-state-error-primary);
  overflow-wrap: anywhere;
}
.dsh-skills-when { margin: 2px 0 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dsh-skills-detail-label {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-skills-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 8px 16px;
  margin: 0;
}
.dsh-skills-meta-item { min-width: 0; }
.dsh-skills-meta dt {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-skills-meta dd {
  margin: 2px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.dsh-skills-meta-path {
  font-family: ui-monospace, 'Cascadia Code', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  font-size: 11px;
  line-height: 17px;
  word-break: break-all;
}
.dsh-skills-path-block {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  min-width: 0;
}
.dsh-skills-path-button {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 7px 9px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.dsh-skills-path-button:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, var(--dsw-alias-border-l1));
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-skills-path-button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 1px;
}
.dsh-skills-path-button:disabled {
  cursor: progress;
  opacity: 0.72;
}
.dsh-skills-path-button .dsh-skills-meta-path {
  display: block;
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-path-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-brand-primary);
}
.dsh-skills-path-error {
  margin: 0;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-state-error-primary);
  overflow-wrap: anywhere;
}
.dsh-skills-skeletons { display: flex; flex-direction: column; gap: 10px; }
.dsh-skills-skeleton {
  height: 94px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  animation: dsh-skills-pulse 1.4s ease-in-out infinite;
}
@keyframes dsh-skills-pulse {
  0%, 100% { opacity: 0.62; }
  50% { opacity: 1; }
}
.dsh-skills-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 34px 20px;
  border: 0.5px dashed var(--dsw-alias-border-l2);
  border-radius: 12px;
  text-align: center;
}
.dsh-skills-empty-title {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}
.dsh-skills-empty-hint {
  margin: 0;
  max-width: 460px;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-skills-empty .dsh-skills-action { margin-top: 8px; }
@media (max-width: 767px) {
  .dsh-skills-page { padding-left: 20px; padding-right: 20px; }
  .dsh-skills-result { margin-left: 0; }
}
@media (pointer: coarse) {
  .dsh-skills-input { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-skills-card,
  .dsh-skills-path-button,
  .dsh-skills-chevron { transition: none; }
  .dsh-skills-switch,
  .dsh-skills-switch-thumb { transition: none; }
  .dsh-skills-skeleton { animation: none; opacity: 0.8; }
}
`

    function asString(value) {
      return typeof value === 'string' ? value : ''
    }

    function invocationKey(skill) {
      if (skill.modelInvocable && skill.userInvocable) return 'both'
      if (skill.modelInvocable) return 'model'
      if (skill.userInvocable) return 'user'
      return 'none'
    }

    const INVOCATION_SHORT_KEY = {
      both: 'invocationBothShort',
      model: 'invocationModelShort',
      user: 'invocationUserShort',
      none: 'invocationNoneShort',
    }
    const INVOCATION_LONG_KEY = {
      both: 'invocationBoth',
      model: 'invocationModel',
      user: 'invocationUser',
      none: 'invocationNone',
    }

    function sourceLabel(t, sourceKind) {
      return t(SOURCE_LABEL_KEY[sourceKind] || 'sourceOther')
    }

    function normalizeSkill(raw) {
      const safe = raw !== null && typeof raw === 'object' ? raw : {}
      const origin = safe.origin === 'system' ? 'system' : 'custom'
      const sourceKind = SOURCE_KEYS.has(safe.sourceKind) ? safe.sourceKind : (origin === 'system' ? 'system' : 'other')
      const canToggleGlobal = safe.canToggleGlobal === true
      const globalState = ['toggle', 'always', 'unknown'].includes(safe.globalState)
        ? safe.globalState
        : (canToggleGlobal ? 'toggle' : (sourceKind === 'runtime' || sourceKind === 'other' ? 'unknown' : 'always'))
      const skill = {
        name: asString(safe.name),
        description: asString(safe.description),
        whenToUse: asString(safe.whenToUse),
        descriptionZh: asString(safe.descriptionZh),
        whenToUseZh: asString(safe.whenToUseZh),
        path: asString(safe.path),
        provider: asString(safe.provider),
        source: asString(safe.source),
        origin,
        sourceKind,
        modelInvocable: safe.modelInvocable === true,
        userInvocable: safe.userInvocable === true,
        canToggleGlobal,
        globalState,
        globalEnabled: globalState === 'toggle' ? safe.globalEnabled === true : globalState === 'always',
        globalConflict: safe.globalConflict === true,
        permissionsEditable: safe.permissionsEditable === true,
      }
      skill.haystack = [
        skill.name,
        skill.description,
        skill.whenToUse,
        skill.descriptionZh,
        skill.whenToUseZh,
        skill.path,
        skill.provider,
        skill.source,
      ].join(' ').toLowerCase()
      return skill
    }

    function normalizeCatalog(body) {
      const rawSkills = Array.isArray(body?.skills) ? body.skills : []
      const skills = rawSkills.map(normalizeSkill).filter(skill => skill.name !== '')
      const presets = Array.isArray(body?.presets)
        ? body.presets
          .map(preset => ({
            id: asString(preset?.id),
            name: asString(preset?.name) || asString(preset?.id),
            skills: preset?.skills === true,
          }))
          .filter(preset => preset.id !== '')
        : []
      const counts = { total: skills.length, system: 0, custom: 0 }
      for (const skill of skills) {
        if (skill.origin === 'system') counts.system += 1
        else counts.custom += 1
      }
      return {
        skills,
        counts,
        presets,
        complete: body?.complete !== false,
        generatedAt: asString(body?.generatedAt),
      }
    }

    function SearchIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 15, height: 15, fill: 'none', 'aria-hidden': true, focusable: 'false',
      },
        h('circle', { cx: 7, cy: 7, r: 4.4, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('path', { d: 'M10.4 10.4 14 14', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
      )
    }

    function RefreshIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', 'aria-hidden': true, focusable: 'false',
      },
        h('path', {
          d: 'M13.2 8a5.2 5.2 0 1 1-1.6-3.75M13.2 2.8v2.9h-2.9',
          stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
        }),
      )
    }

    function FolderIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', 'aria-hidden': true, focusable: 'false',
      },
        h('path', {
          d: 'M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.5 1.6h5.7c.6 0 1.1.5 1.1 1.1v5.6c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4Z',
          stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round',
        }),
      )
    }

    function ChevronIcon({ expanded }) {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 12,
        height: 12,
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
        className: 'dsh-skills-chevron' + (expanded ? ' dsh-skills-chevron-open' : ''),
      },
        h('path', {
          d: 'M4 6l4 4 4-4',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      )
    }

    function SkillGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, fill: 'currentColor', 'aria-hidden': true, focusable: 'false',
      },
        h('path', { d: 'M8 1.6l1.35 3.75L13 6.7 9.35 8.05 8 11.8 6.65 8.05 3 6.7l3.65-1.35L8 1.6Z' }),
        h('path', { d: 'M12.8 10.5l.55 1.5 1.5.55-1.5.55-.55 1.5-.55-1.5-1.5-.55 1.5-.55.55-1.5Z', opacity: 0.65 }),
      )
    }

    function PanelIcon({ size }) {
      const edge = typeof size === 'number' && size > 0 ? size : 20
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true, focusable: 'false',
      },
        h('path', { d: 'M11 3.4l1.75 4.85L17.6 10l-4.85 1.75L11 16.6l-1.75-4.85L4.4 10l4.85-1.75L11 3.4Z' }),
        h('path', { d: 'M17.6 14.3l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1 1.1-2.9Z', opacity: 0.65 }),
      )
    }

    function MetaItem({ label, children }) {
      return h('div', { className: 'dsh-skills-meta-item' },
        h('dt', null, label),
        h('dd', null, children),
      )
    }

    function SwitchRow({ id, label, description, checked, mixed, disabled, pending, onChange }) {
      const descriptionId = description === '' ? undefined : `${id}-desc`
      const inert = disabled === true || pending === true
      return h('div', { className: 'dsh-skills-switch-row' },
        h('div', { className: 'dsh-skills-switch-text' },
          h('span', { className: 'dsh-skills-switch-label' }, label),
          description === ''
            ? null
            : h('span', { className: 'dsh-skills-switch-desc', id: descriptionId }, description),
        ),
        h('button', {
          type: 'button',
          className: 'dsh-skills-switch',
          role: 'switch',
          'aria-checked': mixed === true ? 'mixed' : checked === true,
          'aria-label': label,
          'aria-describedby': descriptionId,
          'aria-disabled': inert ? true : undefined,
          onClick: function () {
            if (inert) return
            onChange(checked !== true)
          },
        }, h('span', { className: 'dsh-skills-switch-thumb', 'aria-hidden': true })),
      )
    }

    function globalDescriptionKey(skill) {
      switch (skill.sourceKind) {
        case 'user': return 'manageGlobalUser'
        case 'system': return 'manageGlobalSystem'
        case 'plugin': return 'manageGlobalPlugin'
        default: return 'manageGlobalUnknown'
      }
    }

    function actionErrorText(t, failure) {
      switch (failure.code) {
        case 'skill-not-found': return t('errSkillMissing')
        case 'global-not-supported': return t('errGlobalUnsupported')
        case 'global-path-mismatch': return t('errGlobalMismatch')
        case 'permissions-not-editable': return t('errPermissionsUnsupported')
        case 'invalid-request':
        case 'payload-too-large':
        case 'unsupported-media-type':
          return t('errInvalid')
        case 'permission': return t('errPermission')
        default: return t('errAction')
      }
    }

    function isKnownActionError(failure) {
      return [
        'permission', 'skill-not-found', 'global-not-supported', 'global-path-mismatch',
        'permissions-not-editable', 'invalid-request', 'payload-too-large', 'unsupported-media-type',
      ].includes(failure.code)
    }

    function openErrorText(t, failure) {
      switch (failure.code) {
        case 'skill-not-found': return t('errSkillMissing')
        case 'location-unavailable': return t('errOpenLocationUnavailable')
        case 'open-unavailable': return t('errOpenUnsupported')
        case 'permission': return t('errOpenPermission')
        default: return t('errOpenFailed')
      }
    }

    function isKnownOpenError(failure) {
      return ['permission', 'skill-not-found', 'location-unavailable', 'open-unavailable'].includes(failure.code)
    }

    function SkillsPage(props) {
      const { t } = props
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [refreshing, setRefreshing] = useState(false)
      const [error, setError] = useState(null)
      const [query, setQuery] = useState('')
      const [filter, setFilter] = useState('all')
      const [expanded, setExpanded] = useState(function () { return new Set() })
      const [manage, setManage] = useState(false)
      const [busy, setBusy] = useState(null)
      const [actionError, setActionError] = useState(null)
      const [reveal, setReveal] = useState(null)
      const requestRef = useRef(0)
      const abortRef = useRef(null)
      const inputRef = useRef(null)
      const busyRef = useRef(null)
      const revealPendingRef = useRef(false)

      const load = useCallback(async function (isRefresh) {
        if (busyRef.current !== null) return
        const requestId = requestRef.current + 1
        requestRef.current = requestId
        if (abortRef.current !== null) abortRef.current.abort()
        const controller = new AbortController()
        abortRef.current = controller
        if (isRefresh) setRefreshing(true)
        else setLoading(true)
        setError(null)
        setActionError(null)
        try {
          const response = await fetch(CATALOG_ROUTE, {
            method: 'GET',
            headers: { accept: 'application/json' },
            credentials: 'same-origin',
            cache: 'no-store',
            signal: controller.signal,
          })
          let body = null
          try { body = await response.json() } catch { body = null }
          if (!response.ok || body === null || body.ok !== true || !Array.isArray(body.skills)) {
            const detail = body !== null && typeof body.detail === 'string' ? body.detail : null
            const kind = response.status === 401 || response.status === 403 ? 'permission' : 'server'
            const failure = new Error(detail !== null && detail !== '' ? detail : 'HTTP ' + String(response.status))
            failure.kind = kind
            failure.detail = detail
            throw failure
          }
          if (requestRef.current !== requestId) return
          setData(normalizeCatalog(body))
          setError(null)
        } catch (failure) {
          if (failure !== null && typeof failure === 'object' && failure.name === 'AbortError') return
          if (requestRef.current !== requestId) return
          const kind = failure !== null && typeof failure === 'object' && typeof failure.kind === 'string' ? failure.kind : 'network'
          const detail = failure !== null && typeof failure === 'object' && typeof failure.detail === 'string'
            ? failure.detail
            : (failure instanceof Error ? failure.message : String(failure))
          setError({ kind, detail })
        } finally {
          if (requestRef.current === requestId) {
            setLoading(false)
            setRefreshing(false)
          }
        }
      }, [])

      const act = useCallback(async function (name, payload) {
        if (busyRef.current !== null) return
        // A mutation supersedes any catalog read started before it: abort that
        // read and invalidate its request id so its stale response cannot
        // overwrite the refreshed catalog returned by the action.
        requestRef.current += 1
        if (abortRef.current !== null) {
          abortRef.current.abort()
          abortRef.current = null
        }
        setLoading(false)
        setRefreshing(false)
        const key = name + ':' + payload.action
        busyRef.current = key
        setBusy(key)
        setActionError(null)
        try {
          const response = await fetch(ACTION_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(payload),
          })
          let body = null
          try { body = await response.json() } catch { body = null }
          if (!response.ok || body === null || body.ok !== true || body.catalog === null || typeof body.catalog !== 'object') {
            const code = response.status === 401 || response.status === 403
              ? 'permission'
              : (body !== null && typeof body.error === 'string' ? body.error : 'action-failed')
            const detail = body !== null && typeof body.detail === 'string' && body.detail !== '' ? body.detail : null
            const failure = new Error(detail !== null ? detail : 'HTTP ' + String(response.status))
            failure.code = code
            failure.detail = detail
            throw failure
          }
          setData(normalizeCatalog(body.catalog))
          setError(null)
          setActionError(null)
        } catch (failure) {
          const code = failure !== null && typeof failure === 'object' && typeof failure.code === 'string'
            ? failure.code
            : 'action-failed'
          const detail = failure !== null && typeof failure === 'object' && typeof failure.detail === 'string'
            ? failure.detail
            : (failure instanceof Error ? failure.message : String(failure))
          setActionError({ name, code, detail })
        } finally {
          busyRef.current = null
          setBusy(null)
        }
      }, [])

      const revealLocation = useCallback(async function (skill) {
        if (revealPendingRef.current) return
        revealPendingRef.current = true
        setReveal({ name: skill.name, pending: true, code: null, detail: null })
        try {
          const response = await fetch(OPEN_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ name: skill.name }),
          })
          let body = null
          try { body = await response.json() } catch { body = null }
          if (!response.ok || body === null || body.ok !== true) {
            const code = response.status === 401 || response.status === 403
              ? 'permission'
              : (body !== null && typeof body.error === 'string' ? body.error : 'open-failed')
            const detail = body !== null && typeof body.detail === 'string' && body.detail !== '' ? body.detail : null
            const failure = new Error(detail !== null ? detail : 'HTTP ' + String(response.status))
            failure.code = code
            failure.detail = detail
            throw failure
          }
          setReveal(null)
        } catch (failure) {
          const code = failure !== null && typeof failure === 'object' && typeof failure.code === 'string'
            ? failure.code
            : 'open-failed'
          const detail = failure !== null && typeof failure === 'object' && typeof failure.detail === 'string'
            ? failure.detail
            : (failure instanceof Error ? failure.message : String(failure))
          setReveal({ name: skill.name, pending: false, code, detail })
        } finally {
          revealPendingRef.current = false
        }
      }, [])

      useEffect(function () {
        void load(false)
        return function () {
          // Invalidate the in-flight request first so its finally block does
          // not touch state after unmount.
          requestRef.current += 1
          if (abortRef.current !== null) abortRef.current.abort()
        }
      }, [load])

      const skills = data === null ? [] : data.skills
      const counts = data === null ? { total: 0, system: 0, custom: 0 } : data.counts
      const trimmedQuery = query.trim().toLowerCase()
      const tokens = trimmedQuery === '' ? [] : trimmedQuery.split(/\s+/).filter(Boolean)
      const filtered = data === null ? [] : skills.filter(function (skill) {
        if (filter !== 'all' && skill.origin !== filter) return false
        if (tokens.length === 0) return true
        const originText = t(skill.origin === 'system' ? 'originSystem' : 'originCustom')
        const haystack = [
          skill.haystack,
          originText,
          sourceLabel(t, skill.sourceKind),
          t(INVOCATION_SHORT_KEY[invocationKey(skill)]),
        ].join(' ').toLowerCase()
        return tokens.every(function (token) { return haystack.includes(token) })
      })

      const filters = [
        { id: 'all', label: t('filterAll'), count: counts.total },
        { id: 'custom', label: t('filterCustom'), count: counts.custom },
        { id: 'system', label: t('filterSystem'), count: counts.system },
      ]
      const filtering = tokens.length > 0 || filter !== 'all'
      const showSkeleton = loading && data === null && error === null
      const showError = data === null && error !== null
      const showEmpty = data !== null && skills.length === 0
      const showNoResults = data !== null && skills.length > 0 && filtered.length === 0
      const actionErrorVisible = actionError !== null
        && !(manage && filtered.some(function (skill) { return skill.name === actionError.name }))

      const clearFilters = function () {
        setQuery('')
        setFilter('all')
      }
      const toggleExpanded = function (name) {
        setExpanded(function (current) {
          const next = new Set(current)
          if (next.has(name)) next.delete(name)
          else next.add(name)
          return next
        })
      }
      const changeGlobal = function (skill, enabled) {
        void act(skill.name, { action: 'global', name: skill.name, enabled })
      }
      const changeInvocation = function (skill, field, value) {
        const modelInvocable = field === 'modelInvocable' ? value : skill.modelInvocable
        const userInvocable = field === 'userInvocable' ? value : skill.userInvocable
        void act(skill.name, { action: 'permissions', name: skill.name, modelInvocable, userInvocable })
      }

      function renderManageSection(skill, index) {
        const anyBusy = busy !== null
        const pendingGlobal = busy === skill.name + ':global'
        const pendingPermissions = busy === skill.name + ':permissions'
        const cardError = actionError !== null && actionError.name === skill.name ? actionError : null
        const globalMixed = skill.globalState === 'unknown'
        const globalChecked = skill.globalState === 'always' || (skill.globalState === 'toggle' && skill.globalEnabled)
        const globalToggleable = skill.globalState === 'toggle' && skill.canToggleGlobal
        const globalDescription = globalToggleable
          ? (skill.globalConflict ? t('manageGlobalConflict') : t('manageGlobalHint'))
          : t(globalDescriptionKey(skill))
        const permissionDescription = skill.permissionsEditable ? null : t('managePermissionReadOnly')
        const knownError = cardError !== null && isKnownActionError(cardError)
        return h('div', { className: 'dsh-skills-manage-panel' },
          h('p', { className: 'dsh-skills-manage-title' }, t('manageSectionTitle')),
          h(SwitchRow, {
            key: 'global',
            id: 'dsh-skills-global-' + String(index),
            label: t('manageGlobal'),
            description: globalDescription,
            checked: globalChecked,
            mixed: globalMixed,
            disabled: !globalToggleable || anyBusy,
            pending: pendingGlobal,
            onChange: function (next) { changeGlobal(skill, next) },
          }),
          h(SwitchRow, {
            key: 'model',
            id: 'dsh-skills-model-' + String(index),
            label: t('manageModel'),
            description: skill.permissionsEditable ? t('manageModelHint') : permissionDescription,
            checked: skill.modelInvocable,
            disabled: !skill.permissionsEditable || anyBusy,
            pending: pendingPermissions,
            onChange: function (next) { changeInvocation(skill, 'modelInvocable', next) },
          }),
          h(SwitchRow, {
            key: 'user',
            id: 'dsh-skills-user-' + String(index),
            label: t('manageUser'),
            description: skill.permissionsEditable ? t('manageUserHint') : permissionDescription,
            checked: skill.userInvocable,
            disabled: !skill.permissionsEditable || anyBusy,
            pending: pendingPermissions,
            onChange: function (next) { changeInvocation(skill, 'userInvocable', next) },
          }),
          pendingGlobal || pendingPermissions
            ? h('p', { className: 'dsh-skills-manage-status', role: 'status' }, t('manageSaving'))
            : null,
          cardError !== null
            ? h('div', { className: 'dsh-skills-action-error', role: 'alert' },
              h('span', null, actionErrorText(t, cardError)),
              !knownError && cardError.detail !== null && cardError.detail !== ''
                ? h('span', null, t('errActionDetail', { detail: cardError.detail }))
                : null,
            )
            : null,
        )
      }

      function renderScopeNote() {
        if (!manage || data === null) return null
        const presets = data.presets
        if (!Array.isArray(presets) || presets.length === 0) {
          return h('div', { className: 'dsh-skills-manage-banner' },
            h('p', null, t('manageScopeUnknown')),
          )
        }
        const supported = presets.filter(function (preset) { return preset.skills }).map(function (preset) { return preset.name })
        const unsupported = presets.filter(function (preset) { return !preset.skills }).map(function (preset) { return preset.name })
        if (supported.length === 0 && unsupported.length === 0) return null
        return h('div', { className: 'dsh-skills-manage-banner' },
          supported.length > 0
            ? h('p', null, t('manageScopeSupported', { supported: supported.join(', ') }))
            : null,
          unsupported.length > 0
            ? h('p', null, t('manageScopeUnsupported', { unsupported: unsupported.join(', ') }))
            : null,
        )
      }

      function renderError() {
        if (error === null) return null
        const permission = error.kind === 'permission'
        return h('div', { className: 'dsh-skills-error', role: 'alert' },
          h('p', { className: 'dsh-skills-error-title' }, permission ? t('permissionError') : t('loadError')),
          !permission && error.detail !== null && error.detail !== ''
            ? h('p', { className: 'dsh-skills-error-detail' }, t('loadErrorDetail', { detail: error.detail }))
            : null,
          h('button', {
            type: 'button',
            className: 'dsh-skills-action dsh-skills-action-primary',
            onClick: function () { void load(data !== null) },
          }, t('retry')),
        )
      }

      function renderCard(skill, index) {
        const isExpanded = expanded.has(skill.name)
        const detailsId = 'dsh-skills-details-' + String(index)
        const invocation = invocationKey(skill)
        const originLabel = t(skill.origin === 'system' ? 'originSystem' : 'originCustom')
        const originSource = sourceLabel(t, skill.sourceKind)
        const globalBadgeState = skill.globalState === 'unknown'
          ? 'unknown'
          : (skill.globalState === 'always' || skill.globalEnabled ? 'on' : 'off')
        const globalBadgeText = globalBadgeState === 'on'
          ? t('globalBadgeOn')
          : globalBadgeState === 'off' ? t('globalBadgeOff') : t('globalBadgeUnknown')
        // Chinese introductions are the primary reading text whenever available
        // (the panel's audience prefers Chinese); the original stays one click
        // away in the expanded details.
        const primaryDescription = skill.descriptionZh !== '' ? skill.descriptionZh : skill.description
        const primaryWhenToUse = skill.whenToUseZh !== '' ? skill.whenToUseZh : skill.whenToUse
        const hasSecondaryDescription = skill.descriptionZh !== ''
          && skill.description !== ''
          && skill.descriptionZh !== skill.description
        const secondaryDescriptionLabel = t('originalDescription')
        const secondaryDescription = skill.description
        const revealState = reveal !== null && reveal.name === skill.name ? reveal : null
        const revealThisPending = revealState !== null && revealState.pending === true
        const anyRevealPending = reveal !== null && reveal.pending === true
        return h('li', { key: skill.name, className: 'dsh-skills-card' },
          h('div', { className: 'dsh-skills-card-head' },
            h('div', { className: 'dsh-skills-card-title' },
              h('span', { className: 'dsh-skills-glyph' }, h(SkillGlyph)),
              h('h2', { className: 'dsh-skills-name' }, skill.name),
            ),
          ),
          primaryDescription !== '' ? h('p', {
            className: 'dsh-skills-desc' + (isExpanded ? ' dsh-skills-desc-expanded' : ''),
          }, primaryDescription) : null,
          isExpanded ? h('div', { className: 'dsh-skills-details', id: detailsId },
            primaryWhenToUse !== '' ? h('div', null,
              h('div', { className: 'dsh-skills-detail-label' }, t('whenToUse')),
              h('p', { className: 'dsh-skills-when' }, primaryWhenToUse),
            ) : null,
            hasSecondaryDescription ? h('div', null,
              h('div', { className: 'dsh-skills-detail-label' }, secondaryDescriptionLabel),
              h('p', { className: 'dsh-skills-when' }, secondaryDescription),
            ) : null,
            h('dl', { className: 'dsh-skills-meta' },
              h(MetaItem, { key: 'origin', label: t('detailOrigin') }, originLabel + ' · ' + originSource),
              h(MetaItem, { key: 'invocation', label: t('detailInvocation') }, t(INVOCATION_LONG_KEY[invocation])),
              h(MetaItem, { key: 'provider', label: t('detailSource') },
                t('detailSourceValue', {
                  provider: skill.provider !== '' ? skill.provider : '—',
                  source: skill.source !== '' ? skill.source : '—',
                }),
              ),
              skill.path !== ''
                ? h(MetaItem, { key: 'path', label: t('detailPath') },
                  h('div', { className: 'dsh-skills-path-block' },
                    h('button', {
                      type: 'button',
                      className: 'dsh-skills-path-button',
                      title: t('openLocationTitle'),
                      'aria-busy': revealThisPending ? true : undefined,
                      disabled: anyRevealPending,
                      onClick: function () { void revealLocation(skill) },
                    },
                      h('code', { className: 'dsh-skills-meta-path' }, skill.path),
                      h('span', { className: 'dsh-skills-path-action' },
                        h(FolderIcon),
                        revealThisPending ? t('openingLocation') : t('openLocation'),
                      ),
                    ),
                    revealState !== null && !revealState.pending
                      ? h('p', { className: 'dsh-skills-path-error', role: 'alert' },
                        openErrorText(t, revealState),
                        !isKnownOpenError(revealState) && revealState.detail !== null && revealState.detail !== ''
                          ? ' ' + t('errActionDetail', { detail: revealState.detail })
                          : null,
                      )
                      : null,
                  ))
                : null,
            ),
          ) : null,
          manage ? renderManageSection(skill, index) : null,
          h('div', { className: 'dsh-skills-card-foot' },
            h('div', { className: 'dsh-skills-tags' },
              h('span', { className: 'dsh-skills-badge dsh-skills-badge-' + skill.origin }, originLabel),
              h('span', {
                className: 'dsh-skills-global-badge dsh-skills-global-badge-' + globalBadgeState,
              }, globalBadgeText),
              h('span', { className: 'dsh-skills-source' }, originSource),
              h('span', { className: 'dsh-skills-invocation', title: t(INVOCATION_LONG_KEY[invocation]) }, t(INVOCATION_SHORT_KEY[invocation])),
            ),
            h('button', {
              type: 'button',
              className: 'dsh-skills-more',
              'aria-expanded': isExpanded,
              'aria-controls': isExpanded ? detailsId : undefined,
              onClick: function () { toggleExpanded(skill.name) },
            },
              h(ChevronIcon, { expanded: isExpanded }),
              isExpanded ? t('cardCollapse') : t('cardExpand'),
            ),
          ),
        )
      }

      return h('div', { className: 'dsh-skills-page' },
        h('style', null, STYLES),
        h('div', { className: 'dsh-skills-inner' },
          h('header', { className: 'dsh-skills-head' },
            h('div', { className: 'dsh-skills-heading' },
              h('h1', { className: 'dsh-skills-title' }, t('title')),
              h('p', { className: 'dsh-skills-subtitle' },
                data === null ? t('subtitle') : t('summary', { total: counts.total, custom: counts.custom, system: counts.system }),
              ),
            ),
            h('div', { className: 'dsh-skills-head-actions' },
              h('button', {
                type: 'button',
                className: 'dsh-skills-manage',
                'aria-pressed': manage,
                onClick: function () { setManage(function (current) { return !current }) },
              }, manage ? t('manageDone') : t('manage')),
              h('button', {
                type: 'button',
                className: 'dsh-skills-refresh',
                disabled: loading || refreshing || busy !== null,
                onClick: function () { void load(true) },
              },
                h(RefreshIcon),
                refreshing ? t('refreshing') : t('refresh'),
              ),
            ),
          ),
          h('div', { className: 'dsh-skills-toolbar' },
            h('div', { className: 'dsh-skills-search', role: 'search' },
              h('span', { className: 'dsh-skills-search-icon' }, h(SearchIcon)),
              h('input', {
                ref: inputRef,
                type: 'search',
                className: 'dsh-skills-input',
                value: query,
                placeholder: t('searchPlaceholder'),
                'aria-label': t('searchLabel'),
                autoComplete: 'off',
                spellCheck: false,
                onChange: function (event) { setQuery(event.target.value) },
              }),
              query !== ''
                ? h('button', {
                  type: 'button',
                  className: 'dsh-skills-clear',
                  'aria-label': t('clearSearch'),
                  title: t('clearSearch'),
                  onClick: function () {
                    setQuery('')
                    if (inputRef.current !== null) inputRef.current.focus()
                  },
                }, h('span', { 'aria-hidden': true }, '×'))
                : null,
            ),
            h('div', { className: 'dsh-skills-filters', role: 'group', 'aria-label': t('filterLabel') },
              filters.map(function (item) {
                return h('button', {
                  key: item.id,
                  type: 'button',
                  className: 'dsh-skills-chip',
                  'aria-pressed': filter === item.id,
                  'aria-label': t('filterOption', { label: item.label, count: item.count }),
                  onClick: function () { setFilter(item.id) },
                },
                  item.label,
                  h('span', { className: 'dsh-skills-chip-count', 'aria-hidden': true }, String(item.count)),
                )
              }),
            ),
            filtering && data !== null
              ? h('span', { className: 'dsh-skills-result', role: 'status' }, t('resultCount', { shown: filtered.length, total: counts.total }))
              : null,
          ),
          renderScopeNote(),
          data !== null && !data.complete
            ? h('div', { className: 'dsh-skills-notice', role: 'status' }, t('incomplete'))
            : null,
          actionErrorVisible
            ? h('div', { className: 'dsh-skills-error', role: 'alert' },
              h('p', { className: 'dsh-skills-error-title' }, actionErrorText(t, actionError)),
              !isKnownActionError(actionError) && actionError.detail !== null && actionError.detail !== ''
                ? h('p', { className: 'dsh-skills-error-detail' }, t('errActionDetail', { detail: actionError.detail }))
                : null,
            )
            : null,
          data !== null && error !== null ? renderError() : null,
          showError ? renderError() : null,
          showSkeleton
            ? h('div', { 'aria-busy': 'true' },
              h('p', { className: 'dsh-skills-status', role: 'status' }, t('loading')),
              h('div', { className: 'dsh-skills-skeletons', 'aria-hidden': 'true' },
                h('div', { className: 'dsh-skills-skeleton' }),
                h('div', { className: 'dsh-skills-skeleton' }),
                h('div', { className: 'dsh-skills-skeleton' }),
              ),
            )
            : null,
          showEmpty
            ? h('div', { className: 'dsh-skills-empty' },
              h('p', { className: 'dsh-skills-empty-title' }, t('emptyTitle')),
              h('p', { className: 'dsh-skills-empty-hint' }, t('emptyHint')),
            )
            : null,
          showNoResults
            ? h('div', { className: 'dsh-skills-empty' },
              h('p', { className: 'dsh-skills-empty-title' }, t('noResultsTitle')),
              h('p', { className: 'dsh-skills-empty-hint' }, t('noResultsHint')),
              h('button', {
                type: 'button',
                className: 'dsh-skills-action',
                onClick: clearFilters,
              }, t('clearFilters')),
            )
            : null,
          filtered.length > 0
            ? h('ul', { className: 'dsh-skills-list', 'aria-label': t('listLabel') },
              filtered.map(function (skill, index) { return renderCard(skill, index) }),
            )
            : null,
        ),
      )
    }

    const inject = ['slots', 'locale']

    function apply(ctx) {
      ctx.effect(function () {
        return ctx.locale.register(NS, { zh, en })
      }, 'skills-panel: dictionaries')
      const t = ctx.locale.bind(NS)
      ctx.slots.inject('sidebar.panellist', function () {
        return ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 2,
          label: function () { return t('panel') },
          locale: NS,
        }, PanelIcon)
      })
      ctx.slots.inject('main', function () {
        return ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, SkillsPage)
      })
    }

    const module = { exports: {} }
    module.exports.inject = inject
    module.exports.apply = apply
    return module.exports
  },
})
