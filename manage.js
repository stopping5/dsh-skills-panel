/**
 * Global skill sharing and local permission switches for the Skills panel.
 *
 * The manager owns two things:
 *
 * 1. A small JSON manifest at `$DSH_HOME/skills-panel/state.json` listing
 *    local skills the user chose to share globally. A provider registered on
 *    the Host-wide skill registry lists those entries in the global layer, so
 *    every Skill-capable Agent preset and every workspace can discover/load
 *    them without copying or modifying the source skill.
 * 2. Invocation-permission edits for local filesystem skills
 *    (`project-dsh`, `project-agents`, `custom`, `user-dsh`, `user-agents`):
 *    rewriting only `disable-model-invocation` / `user-invocable` in their
 *    `SKILL.md` frontmatter, keeping every other byte of the file.
 *
 * System/plugin-provided skills are never edited here; the panel exposes
 * their permissions as read-only.
 *
 * @module dsh-skills-panel/manage
 */

import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  parseSkillFrontmatter,
  splitSkillFrontmatter,
  updateInvocationFrontmatter,
} from './frontmatter.js'

/** Provider name registered in the skill registry's global layer. */
export const GLOBAL_PROVIDER_NAME = 'skills-panel-global'

/**
 * Rank for globally shared custom skills. Same as the filesystem provider's
 * project rank, so a globalized project skill takes the same precedence over
 * packaged providers as it does inside its own workspace.
 */
export const GLOBAL_SKILL_RANK = 100

/** State file path relative to `$DSH_HOME`. */
export const STATE_RELATIVE_PATH = join('skills-panel', 'state.json')

const STATE_VERSION = 1
const MAX_DESCRIPTION_CHARS = 100_000

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Replace an existing file atomically: write a sibling temporary file, copy
 * the original mode, then rename over the target. A failed write never
 * truncates the original instruction file.
 * @param {string} path - target file path.
 * @param {string} content - complete new contents.
 * @returns {Promise<void>} resolves after the rename.
 */
async function writeFileAtomic(path, content) {
  let info
  try {
    info = await stat(path)
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  const temporary = `${path}.skills-panel-tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  try {
    await writeFile(temporary, content, {
      encoding: 'utf8',
      ...(info !== undefined ? { mode: info.mode } : {}),
    })
    await rename(temporary, path)
  } catch (error) {
    try { await unlink(temporary) } catch { /* temp file may not exist */ }
    throw error
  }
}

function emptyState() {
  return { version: STATE_VERSION, globals: Object.create(null) }
}

function normalizeEntry(entry) {
  if (!isPlainObject(entry)) return undefined
  if (typeof entry.path !== 'string' || entry.path.trim() === '') return undefined
  if (typeof entry.description !== 'string' || entry.description.trim() === '') return undefined
  if (!isPlainObject(entry.invocation)) return undefined
  if (typeof entry.invocation.modelInvocable !== 'boolean' || typeof entry.invocation.userInvocable !== 'boolean') return undefined
  return {
    path: entry.path,
    description: entry.description,
    ...(typeof entry.whenToUse === 'string' && entry.whenToUse !== '' ? { whenToUse: entry.whenToUse } : {}),
    invocation: {
      modelInvocable: entry.invocation.modelInvocable,
      userInvocable: entry.invocation.userInvocable,
    },
    source: typeof entry.source === 'string' && entry.source !== '' ? entry.source : 'custom',
    ...(typeof entry.addedAt === 'string' ? { addedAt: entry.addedAt } : {}),
  }
}

function normalizeState(value) {
  if (!isPlainObject(value) || value.version !== STATE_VERSION || !isPlainObject(value.globals)) return null
  const globals = Object.create(null)
  for (const [name, entry] of Object.entries(value.globals)) {
    if (typeof name !== 'string' || name === '' || name === '__proto__') continue
    const normalized = normalizeEntry(entry)
    if (normalized !== undefined) globals[name] = normalized
  }
  return { version: STATE_VERSION, globals }
}

/**
 * Create the global-sharing and permission manager for one Host plugin life.
 * @param {object} options - manager options.
 * @param {string} options.home - DSH home directory (`$DSH_HOME`).
 * @param {{ warn?: (message: string) => void } | undefined} [options.logger] - optional Host logger.
 * @returns {object} manager API (state path, mutations, provider factory).
 */
export function createGlobalManager({ home, logger }) {
  if (typeof home !== 'string' || home.trim() === '') throw new Error('skills-panel: a DSH home directory is required')
  const statePath = join(home, STATE_RELATIVE_PATH)
  const warn = (message) => {
    try {
      logger?.warn?.(message)
    } catch {
      // Logging must not break state handling.
    }
  }

  /** Serialize state/file mutations from this manager. */
  let chain = Promise.resolve()
  const serialized = (operation) => {
    const run = chain.then(operation, operation)
    chain = run.then(() => undefined, () => undefined)
    return run
  }

  /** Read and validate the manifest; rotate an unreadable/corrupt file aside. */
  async function loadState() {
    let raw
    try {
      raw = await readFile(statePath, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') return { state: emptyState(), warning: null }
      const message = `state file unreadable: ${errorText(error)}`
      warn(`skills-panel: ${message}; global sharing is paused`)
      return { state: emptyState(), warning: message }
    }
    try {
      const parsed = normalizeState(JSON.parse(raw))
      if (parsed === null) throw new Error('state file has an unexpected shape')
      return { state: parsed, warning: null }
    } catch (error) {
      const backup = `${statePath}.corrupt-${Date.now()}`
      try {
        await rename(statePath, backup)
        warn(`skills-panel: state file ignored (${errorText(error)}); moved to ${backup}`)
      } catch (renameError) {
        warn(`skills-panel: state file ignored (${errorText(error)}); could not move it aside: ${errorText(renameError)}`)
      }
      return { state: emptyState(), warning: errorText(error) }
    }
  }

  /** Persist the manifest atomically (write beside it, then rename). */
  async function saveState(state) {
    await mkdir(dirname(statePath), { recursive: true })
    const temporary = `${statePath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const payload = `${JSON.stringify({ version: STATE_VERSION, globals: state.globals }, null, 2)}\n`
    try {
      await writeFile(temporary, payload, 'utf8')
      await rename(temporary, statePath)
    } catch (error) {
      try { await unlink(temporary) } catch { /* temp file may not exist */ }
      throw error
    }
  }

  /** Names of globally shared skills plus an optional state warning. */
  async function globalNames() {
    const { state, warning } = await loadState()
    return { names: new Set(Object.keys(state.globals)), warning }
  }

  /** Map of globally shared skill names to their manifest source paths. */
  async function globalEntries() {
    const { state, warning } = await loadState()
    const paths = new Map()
    for (const [name, entry] of Object.entries(state.globals)) paths.set(name, entry.path)
    return { paths, warning }
  }

  /** Remove manifest entries whose source file disappeared. */
  async function pruneMissing() {
    return serialized(async () => {
      const { state, warning: stateWarning } = await loadState()
      let changed = false
      let warning = stateWarning
      for (const [name, entry] of Object.entries(state.globals)) {
        try {
          const info = await stat(entry.path)
          if (!info.isFile()) {
            delete state.globals[name]
            changed = true
          }
        } catch (error) {
          if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') {
            delete state.globals[name]
            changed = true
          } else {
            warning = warning ?? `global skill "${name}" cannot be checked: ${errorText(error)}`
          }
        }
      }
      if (changed) {
        try {
          await saveState(state)
        } catch (error) {
          warning = warning ?? `could not update state file: ${errorText(error)}`
        }
      }
      return { pruned: changed, warning }
    })
  }

  /**
   * Enable or disable global sharing for one local custom skill.
   * @param {Record<string, any>} skill - panel skill row (from the current catalog).
   * @param {boolean} enabled - desired sharing state.
   * @returns {Promise<void>} resolves after the manifest is saved.
   */
  async function setGlobal(skill, enabled) {
    return serialized(async () => {
      const { state } = await loadState()
      if (enabled) {
        const description = typeof skill.description === 'string' ? skill.description : ''
        if (description.trim() === '') throw new Error('skill has no description to store for global sharing')
        if (typeof skill.path !== 'string' || skill.path.trim() === '') throw new Error('skill has no instruction-file path')
        const entry = normalizeEntry({
          path: skill.path,
          description: description.slice(0, MAX_DESCRIPTION_CHARS),
          ...(typeof skill.whenToUse === 'string' && skill.whenToUse !== '' ? { whenToUse: skill.whenToUse } : {}),
          invocation: {
            modelInvocable: skill.modelInvocable === true,
            userInvocable: skill.userInvocable === true,
          },
          source: typeof skill.source === 'string' && skill.source !== '' ? skill.source : 'custom',
          addedAt: new Date().toISOString(),
        })
        if (entry === undefined) throw new Error('skill metadata is incomplete for global sharing')
        state.globals[skill.name] = entry
      } else {
        delete state.globals[skill.name]
      }
      await saveState(state)
    })
  }

  /**
   * Rewrite invocation permissions for one local filesystem skill and refresh
   * any matching manifest metadata.
   * @param {Record<string, any>} skill - panel skill row for a local filesystem skill.
   * @param {{ modelInvocable: boolean, userInvocable: boolean }} invocation - desired flags.
   * @returns {Promise<void>} resolves after the file (and manifest, when shared) is written.
   */
  async function updatePermissions(skill, invocation) {
    return serialized(async () => {
      if (typeof skill.path !== 'string' || skill.path.trim() === '') throw new Error('skill has no instruction-file path')
      const raw = await readFile(skill.path, 'utf8')
      const updated = updateInvocationFrontmatter(raw, invocation)
      await writeFileAtomic(skill.path, updated)
      const { state } = await loadState()
      const entry = state.globals[skill.name]
      if (entry !== undefined) {
        const parsed = parseSkillFrontmatter(updated)
        if (parsed !== null && typeof parsed.description === 'string' && parsed.description.trim() !== '') {
          entry.description = parsed.description
        }
        if (parsed !== null && typeof parsed.whenToUse === 'string' && parsed.whenToUse !== '') {
          entry.whenToUse = parsed.whenToUse
        }
        entry.invocation = { modelInvocable: invocation.modelInvocable, userInvocable: invocation.userInvocable }
        try {
          await saveState(state)
        } catch (error) {
          // Keep the file and manifest consistent: undo the permission edit
          // when the manifest cannot record it, or report the partial state.
          try {
            await writeFileAtomic(skill.path, raw)
          } catch (rollbackError) {
            const combined = new Error(`permission file changed but state could not be saved (${errorText(error)}); rollback failed: ${errorText(rollbackError)}`)
            combined.code = 'permissions-partial'
            throw combined
          }
          throw error
        }
      }
    })
  }

  /**
   * Build the skill provider object served from the manifest.
   * @returns {{ name: string, list: Function, get: Function }} skill provider.
   */
  function createProvider() {
    return {
      name: GLOBAL_PROVIDER_NAME,
      async list(options) {
        const { state, warning } = await loadState()
        let complete = warning === null
        const candidates = []
        const names = Object.keys(state.globals).sort((left, right) => left.localeCompare(right, 'en'))
        for (const name of names) {
          const entry = state.globals[name]
          let raw
          try {
            raw = await readFile(entry.path, { encoding: 'utf8', signal: options.signal })
          } catch (error) {
            if (options.signal?.aborted) throw error
            if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') {
              warn(`skills-panel: global skill "${name}" cannot be read: ${errorText(error)}`)
            }
            complete = false
            continue
          }
          let parsed = null
          try {
            parsed = parseSkillFrontmatter(raw)
          } catch {
            parsed = null
          }
          const description = parsed !== null && typeof parsed.description === 'string' && parsed.description.trim() !== ''
            ? parsed.description
            : entry.description
          if (typeof description !== 'string' || description.trim() === '') {
            complete = false
            continue
          }
          const invocation = parsed !== null
            && parsed.modelInvocable !== undefined
            && parsed.userInvocable !== undefined
            ? { modelInvocable: parsed.modelInvocable, userInvocable: parsed.userInvocable }
            : entry.invocation
          const whenToUse = parsed !== null
            ? (typeof parsed.whenToUse === 'string' && parsed.whenToUse !== '' ? parsed.whenToUse : undefined)
            : (entry.whenToUse !== undefined ? entry.whenToUse : undefined)
          candidates.push({
            name,
            description,
            ...(whenToUse !== undefined ? { whenToUse } : {}),
            invocation,
            provider: GLOBAL_PROVIDER_NAME,
            source: entry.source,
            rank: GLOBAL_SKILL_RANK,
            locator: entry.path,
            path: entry.path,
            resourceBase: { kind: 'directory', path: dirname(entry.path) },
          })
        }
        return { candidates, complete }
      },
      async get(candidate, options) {
        if (typeof candidate?.path !== 'string' || candidate.path === '') {
          const error = new Error('globally shared skill has no instruction-file path')
          error.code = 'SKILL_READ_FAILED'
          throw error
        }
        const raw = await readFile(candidate.path, { encoding: 'utf8', signal: options.signal })
        const split = splitSkillFrontmatter(raw)
        const content = (split === null ? raw : split.body).trim()
        const { rank: _rank, locator: _locator, ...summary } = candidate
        return { ...summary, content }
      },
    }
  }

  return {
    statePath,
    globalNames,
    globalEntries,
    pruneMissing,
    setGlobal,
    updatePermissions,
    createProvider,
  }
}
