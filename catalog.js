/**
 * Catalog collection and origin classification for the skills panel.
 *
 * A skill is "system" when DSH itself ships it: its provider is a bundled
 * provider, or its instruction file lives in the DSH installation / packaged
 * packages. Everything else (project, user, custom directory, plugin and
 * runtime skills) is "custom" so the page can distinguish the user's own
 * additions from what DSH provides.
 *
 * Pure module with no Cordis imports so the classification and merge rules
 * run under plain Node in tests.
 */

import { builtinZhFor } from './localization.js'

/** Packaged skill providers mounted by DSH packages rather than by user plugins. */
export const BUILTIN_SKILL_PROVIDERS = new Set([
  'dsh-office',
  'dsh-badge',
  'dsh-windows-acl',
])

/** Source kinds whose scope is one workspace or one preset, so global sharing is meaningful. */
const GLOBAL_TOGGLE_SOURCE_KINDS = new Set(['project', 'custom-dir'])

/** Source kinds backed by a local instruction file whose invocation keys the panel may rewrite. */
const PERMISSIONS_EDITABLE_SOURCE_KINDS = new Set(['project', 'custom-dir', 'user'])

/**
 * Normalize a path for display/containment comparisons: forward slashes and no
 * trailing separator.
 * @param {unknown} value - candidate path.
 * @returns {string | undefined} normalized path, or undefined for non-strings.
 */
export function normalizePath(value) {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (trimmed === '') return undefined
  return trimmed.replace(/\\/g, '/').replace(/\/+$/, '')
}

/**
 * Comparable form of a path: drive-letter paths compare case-insensitively.
 * @param {string} value - normalized path.
 * @returns {string} comparison key.
 */
function comparablePath(value) {
  return /^[A-Za-z]:\//.test(value) ? value.toLowerCase() : value
}

/**
 * Resolve the DSH package directory from either an install anchor
 * (`.../package.json`) or the directory itself. Profile launches expose the
 * anchor on `ctx.profileContext`; `DSH_INSTALL_DIR` is a directory.
 * @param {string | undefined} location - anchor file or directory.
 * @returns {string | undefined} normalized directory, or undefined.
 */
export function installDirectoryOf(location) {
  const normalized = normalizePath(location)
  if (normalized === undefined) return undefined
  return /(^|\/)package\.json$/i.test(normalized)
    ? normalized.replace(/\/package\.json$/i, '')
    : normalized
}

/**
 * Roots that identify shipped DSH files. The installed CLI directory, the
 * node_modules owner above it (which also holds the sibling @deepseek-ai
 * packages), and the repository root for a source checkout (`apps/cli`).
 * @param {string | undefined} location - install anchor or DSH_INSTALL_DIR.
 * @returns {string[]} comparable roots, most specific first.
 */
export function shippedRoots(location) {
  const cliDir = installDirectoryOf(location)
  if (cliDir === undefined) return []
  const roots = new Set([cliDir])
  const nodeModulesIndex = cliDir.toLowerCase().indexOf('/node_modules/')
  if (nodeModulesIndex > 0) roots.add(cliDir.slice(0, nodeModulesIndex))
  if (/\/apps\/cli$/i.test(cliDir)) roots.add(cliDir.replace(/\/apps\/cli$/i, ''))
  return [...roots].map(comparablePath)
}

/**
 * Whether a child path is the same as or inside a root path.
 * @param {string} child - comparable child path.
 * @param {string} parent - comparable root path.
 * @returns {boolean} containment result.
 */
function isInside(child, parent) {
  return child === parent || child.startsWith(parent.endsWith('/') ? parent : `${parent}/`)
}

/**
 * Decide whether a skill summary belongs to the system-provided DSH set.
 * @param {Record<string, any>} skill - SkillSummary-shaped object from ctx.skills.
 * @param {string | undefined} location - install anchor or DSH_INSTALL_DIR.
 * @returns {boolean} true for skills shipped with DSH.
 */
export function isSystemSkill(skill, location) {
  if (BUILTIN_SKILL_PROVIDERS.has(skill?.provider)) return true
  const path = normalizePath(skill?.path)
  if (path === undefined) return false
  const comparable = comparablePath(path)
  const source = typeof skill?.source === 'string' ? skill.source : ''
  const cliDir = comparablePath(installDirectoryOf(location) ?? '')
  for (const root of shippedRoots(location)) {
    if (!isInside(comparable, root)) continue
    if (cliDir !== '' && root === cliDir) return true
    if (comparable.includes('/node_modules/@deepseek-ai/')) return true
    if (source === 'bundled' && comparable.includes('/packages/')) return true
  }
  // Packaged, npm-installed and profile-installed official DSH packages keep
  // their skills under a `@deepseek-ai/dsh-*` package directory even when the
  // launch exposed no install location.
  if (/(^|\/)node_modules\/@deepseek-ai\/dsh-/.test(comparable)) return true
  if (comparable.includes('/app.asar/') && comparable.includes('/node_modules/@deepseek-ai/')) return true
  return false
}

/**
 * Human-meaningful source bucket shown beside the origin badge.
 * @param {Record<string, any>} skill - SkillSummary-shaped object.
 * @param {boolean} system - classification result from isSystemSkill.
 * @returns {'system' | 'project' | 'custom-dir' | 'user' | 'runtime' | 'plugin' | 'other'} source kind.
 */
export function sourceKindOf(skill, system) {
  if (system) return 'system'
  switch (skill?.source) {
    case 'project-dsh':
    case 'project-agents':
      return 'project'
    case 'custom':
      return 'custom-dir'
    case 'user-dsh':
    case 'user-agents':
      return 'user'
    case 'runtime':
      return 'runtime'
    case 'bundled':
      return 'plugin'
    default:
      return typeof skill?.path === 'string' && skill.path !== '' ? 'other' : 'plugin'
  }
}

/**
 * Project one registry summary into the wire shape the Client renders.
 * @param {Record<string, any>} skill - SkillSummary-shaped object.
 * @param {string | undefined} installDir - install anchor or DSH_INSTALL_DIR.
 * @param {Map<string, string>} [globalPaths] - shared skill name to manifest source path.
 * @returns {Record<string, any>} panel skill row.
 */
export function toPanelSkill(skill, installDir, globalPaths = new Map()) {
  const system = isSystemSkill(skill, installDir)
  const sourceKind = sourceKindOf(skill, system)
  const rawPath = typeof skill.path === 'string' ? skill.path : ''
  const description = typeof skill.description === 'string' ? skill.description : ''
  const canToggleGlobal = GLOBAL_TOGGLE_SOURCE_KINDS.has(sourceKind)
    && rawPath.trim() !== ''
    && description.trim() !== ''
  const globalState = canToggleGlobal
    ? 'toggle'
    : sourceKind === 'user' || sourceKind === 'system' || sourceKind === 'plugin'
      ? 'always'
      : 'unknown'
  const sharedPath = globalPaths.get(skill.name)
  const normalizedSkillPath = comparablePath(normalizePath(rawPath) ?? '')
  const normalizedSharedPath = comparablePath(normalizePath(sharedPath) ?? '')
  const globalMatches = typeof sharedPath === 'string'
    && normalizedSkillPath !== ''
    && normalizedSkillPath === normalizedSharedPath
  const globalEnabled = globalState === 'toggle' ? globalMatches : globalState === 'always'
  const globalConflict = globalState === 'toggle'
    && typeof sharedPath === 'string'
    && !globalMatches
  const builtinZh = builtinZhFor({ name: skill.name, description })
  return {
    name: skill.name,
    description,
    ...(typeof skill.whenToUse === 'string' && skill.whenToUse !== '' ? { whenToUse: skill.whenToUse } : {}),
    ...(builtinZh !== undefined && builtinZh.description !== description ? { descriptionZh: builtinZh.description } : {}),
    ...(typeof skill.path === 'string' && skill.path !== '' ? { path: skill.path } : {}),
    provider: typeof skill.provider === 'string' ? skill.provider : '',
    source: typeof skill.source === 'string' ? skill.source : '',
    origin: system ? 'system' : 'custom',
    sourceKind,
    modelInvocable: skill.invocation?.modelInvocable === true,
    userInvocable: skill.invocation?.userInvocable === true,
    canToggleGlobal,
    globalState,
    globalEnabled,
    globalConflict,
    permissionsEditable: PERMISSIONS_EDITABLE_SOURCE_KINDS.has(sourceKind),
  }
}

/**
 * Collect the merged catalog for the supplied workspaces and preset scopes.
 *
 * Each lookup merges the global layer with the scope chain itself, so the
 * first result that names a skill wins: the default preset is passed first,
 * followed by the remaining presets, and the default/current workspace is
 * passed first. A later workspace or preset only fills in names not yet seen.
 *
 * @param {object} options - lookup inputs.
 * @param {{ snapshot: (options: { cwd: string, scope?: unknown, signal?: AbortSignal }) => Promise<{ skills?: unknown, complete?: boolean }> }} options.skills - skill registry.
 * @param {readonly string[]} options.cwds - workspace directories to inspect.
 * @param {readonly unknown[]} [options.scopes] - preset scope keys to inspect.
 * @param {string | undefined} [options.installDir] - install anchor or DSH_INSTALL_DIR.
 * @param {Map<string, string> | Readonly<Record<string, string>>} [options.globalPaths] - shared skill name to manifest source path.
 * @param {AbortSignal | undefined} [options.signal] - request cancellation.
 * @returns {Promise<{ complete: boolean, cwds: string[], skills: Record<string, any>[], counts: { total: number, system: number, custom: number } }>} merged catalog.
 */
export async function collectSkillCatalog({ skills, cwds, scopes = [], installDir, globalPaths = new Map(), signal }) {
  const sharedPaths = globalPaths instanceof Map
    ? globalPaths
    : new Map(Object.entries(globalPaths).filter(([, value]) => typeof value === 'string'))
  const uniqueCwds = []
  const seenCwds = new Set()
  for (const cwd of cwds) {
    const normalized = normalizePath(cwd)
    if (normalized === undefined) continue
    const key = comparablePath(normalized)
    if (seenCwds.has(key)) continue
    seenCwds.add(key)
    uniqueCwds.push(normalized)
  }
  const uniqueScopes = []
  const seenScopes = new Set()
  for (const scope of scopes) {
    if (scope === undefined || scope === null || seenScopes.has(scope)) continue
    seenScopes.add(scope)
    uniqueScopes.push(scope)
  }

  const collected = new Map()
  let complete = true
  let succeeded = 0
  let attempted = 0
  let lastError
  const run = async (options) => {
    attempted += 1
    try {
      const snapshot = await skills.snapshot({ ...options, signal })
      succeeded += 1
      if (snapshot?.complete === false) complete = false
      const list = Array.isArray(snapshot?.skills) ? snapshot.skills : []
      for (const skill of list) {
        if (!skill || typeof skill.name !== 'string' || skill.name === '') continue
        if (!collected.has(skill.name)) collected.set(skill.name, skill)
      }
    } catch (error) {
      if (signal?.aborted) throw error
      complete = false
      lastError = error
    }
  }

  for (const cwd of uniqueCwds) {
    if (uniqueScopes.length === 0) {
      await run({ cwd })
      continue
    }
    let covered = false
    for (const scope of uniqueScopes) {
      const before = succeeded
      await run({ cwd, scope })
      if (succeeded > before) covered = true
    }
    // Every preset lookup failed: still try the global layer so a broken
    // preset does not hide provider-wide skills.
    if (!covered) await run({ cwd })
  }

  if (attempted > 0 && succeeded === 0) {
    throw lastError instanceof Error ? lastError : new Error('skill catalog discovery failed for every source')
  }

  const list = [...collected.values()]
    .map(skill => toPanelSkill(skill, installDir, sharedPaths))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const counts = { total: list.length, system: 0, custom: 0 }
  for (const skill of list) {
    if (skill.origin === 'system') counts.system += 1
    else counts.custom += 1
  }
  return { complete, cwds: uniqueCwds, skills: list, counts }
}
