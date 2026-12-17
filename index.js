/**
 * Host half of dsh-skills-panel.
 *
 * - `GET /skills-panel/catalog` serves the merged skill catalog to the
 *   sidebar Skills page: global registry layer, every preset scope (so
 *   preset-provided skills such as `dsh-doc` are included) and every known
 *   workspace / live-Agent directory (so project skills are included).
 * - `POST /skills-panel/action` applies the panel's management switches:
 *   global sharing for local workspace/preset skills and invocation
 *   permissions for local filesystem skills.
 * - `POST /skills-panel/open` reveals the skill's source file in the Host's
 *   desktop file manager, resolving the path from the current catalog.
 * - A provider registered on the Host-wide skill registry exposes globally
 *   shared local skills in the global layer, so other sessions and workspaces
 *   can discover and load them without copying the skill.
 *
 * Both routes require an authenticated local owner Peer.
 *
 * @module dsh-skills-panel
 */

import { homedir } from 'node:os'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { collectSkillCatalog } from './catalog.js'
import { parseSkillFrontmatter } from './frontmatter.js'
import { createGlobalManager } from './manage.js'

export const name = 'skills-panel'
export const inject = ['skills', 'webServer']

/** Absolute route path serving the read-only catalog. */
export const CATALOG_PATH = '/skills-panel/catalog'

/** Absolute route path applying management switches. */
export const ACTION_PATH = '/skills-panel/action'

/** Absolute route path revealing a skill's source location on the Host desktop. */
export const OPEN_PATH = '/skills-panel/open'

/** Upper bound for one catalog/action read, in milliseconds. */
const REQUEST_TIMEOUT_MS = 15_000

/** Largest accepted action JSON body, in bytes. */
const MAX_ACTION_BODY_BYTES = 8 * 1024

/**
 * Write one JSON response with no-store caching.
 * @param {import('node:http').ServerResponse} res - response being written.
 * @param {number} status - HTTP status code.
 * @param {unknown} payload - JSON-serializable body.
 */
function sendJson(res, status, payload) {
  if (res.writableEnded || res.destroyed) return
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(JSON.stringify(payload))
}

/**
 * Render an error as a short single-line detail safe for the page.
 * @param {unknown} error - thrown value.
 * @returns {string} detail text.
 */
function errorDetail(error) {
  const message = error instanceof Error ? error.message : String(error)
  return message.replace(/\s+/g, ' ').trim().slice(0, 300)
}

/**
 * Build a thrown error carrying an HTTP response status and stable error code.
 * @param {number} status - HTTP status code.
 * @param {string} code - stable error code for the Client.
 * @param {string} message - bounded detail.
 * @returns {Error} error object understood by the action route.
 */
function httpError(status, code, message) {
  const error = new Error(message)
  error.status = status
  error.code = code
  return error
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Read and parse one bounded JSON request body.
 * @param {import('node:http').IncomingMessage} req - incoming request.
 * @param {number} limit - byte ceiling.
 * @returns {Promise<unknown>} parsed JSON body.
 */
async function readJsonBody(req, limit) {
  const chunks = []
  let size = 0
  let tooLarge = false
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.byteLength
    if (size > limit) {
      // Keep draining without storing so the 413 response can still be
      // delivered instead of the request stream being destroyed mid-read.
      tooLarge = true
      chunks.length = 0
      continue
    }
    if (!tooLarge) chunks.push(buffer)
  }
  if (tooLarge) throw httpError(413, 'payload-too-large', `request body exceeds ${limit} bytes`)
  const text = Buffer.concat(chunks, size).toString('utf8')
  try {
    return JSON.parse(text)
  } catch {
    throw httpError(400, 'invalid-request', 'request body must be valid JSON')
  }
}

/**
 * Resolve the DSH home directory that stores the panel's sharing manifest.
 * @param {any} ctx - Host plugin context.
 * @returns {string} absolute DSH home directory.
 */
export function resolveDshHome(ctx) {
  try {
    const home = ctx.get('profileContext')?.home
    if (typeof home === 'string' && home.trim() !== '') return home
  } catch {
    // Non-profile compositions have no profileContext service.
  }
  const envHome = process.env.DSH_HOME
  if (typeof envHome === 'string' && envHome.trim() !== '') return envHome
  return join(homedir(), '.dsh')
}

/**
 * Directories whose skills should be listed: the working-directory default,
 * every registered workspace, and every live Agent's working directory.
 * Duplicate and blank paths are filtered by the collector.
 * @param {any} ctx - Host plugin context.
 * @returns {string[]} candidate directories.
 */
export function requestCwds(ctx) {
  const cwds = []
  const push = (value) => {
    if (typeof value === 'string' && value.trim() !== '') cwds.push(value)
  }
  try {
    push(ctx.get('workingDirectory')?.defaultDirectory)
  } catch {
    // An optional service that is absent or unready contributes no directory.
  }
  try {
    const registry = ctx.get('workspaceRegistry')
    if (registry !== undefined && typeof registry.list === 'function') {
      for (const workspace of registry.list()) push(workspace?.path)
    }
  } catch {
    // A failed registry read must not prevent the default directory lookup.
  }
  try {
    const agents = ctx.get('agents')
    if (agents !== undefined && typeof agents.list === 'function') {
      for (const agent of agents.list()) {
        try {
          push(ctx.get('workingDirectory')?.get(agent?.session))
        } catch {
          // One Agent without a resolvable directory is skipped.
        }
      }
    }
  } catch {
    // An absent Agent registry leaves workspace and default directories.
  }
  if (cwds.length === 0) push(process.cwd())
  return cwds
}

/**
 * Resolve where DSH is installed for shipped-skill classification.
 *
 * In a profile-launched Host, `ctx.profileContext.installAnchor` is the
 * package.json of the running DSH package (inside `app.asar` on Desktop).
 * `DSH_INSTALL_DIR` is only a per-command shell variable, not part of the Host
 * environment, so it is a fallback for other launch shapes.
 * @param {any} ctx - Host plugin context.
 * @returns {string | undefined} install anchor or directory.
 */
export function requestInstallLocation(ctx) {
  try {
    const anchor = ctx.get('profileContext')?.installAnchor
    if (typeof anchor === 'string' && anchor.trim() !== '') return anchor
  } catch {
    // A non-profile composition has no profileContext service.
  }
  const envDir = process.env.DSH_INSTALL_DIR
  return typeof envDir === 'string' && envDir.trim() !== '' ? envDir : undefined
}

/**
 * Acquire the default preset and every other preset scope, default first.
 * Leases retain the mounted preset revision until the caller disposes them.
 * @param {any} ctx - Host plugin context.
 * @returns {Promise<{ leases: Array<{ key: unknown, [Symbol.asyncDispose]?: () => Promise<void> }>, incomplete: boolean }>} acquired leases and whether listing/acquiring failed.
 */
export async function requestScopes(ctx) {
  const presets = ctx.get('agentPresets')
  if (presets === undefined || typeof presets.acquireScope !== 'function') {
    return { leases: [], incomplete: false }
  }
  const ids = []
  let incomplete = false
  try {
    if (typeof presets.defaultId === 'string' && presets.defaultId !== '') ids.push(presets.defaultId)
  } catch {
    // A missing default identity is resolved by acquireScope() below.
  }
  try {
    if (typeof presets.list === 'function') {
      const listed = await presets.list()
      if (Array.isArray(listed)) {
        for (const preset of listed) {
          if (preset !== null && typeof preset === 'object' && typeof preset.id === 'string' && preset.id !== '' && !ids.includes(preset.id)) {
            ids.push(preset.id)
          }
        }
      }
    }
  } catch {
    incomplete = true
  }
  if (ids.length === 0) ids.push(undefined)
  const leases = []
  for (const id of ids) {
    try {
      const lease = await presets.acquireScope(id)
      if (lease !== undefined && lease !== null) leases.push(lease)
    } catch {
      incomplete = true
    }
  }
  return { leases, incomplete }
}

/**
 * Describe the profile's Agent presets and whether each mounts the skill tool.
 * A preset without `@deepseek-ai/dsh-tool-skill` has no skill catalog, skill
 * loader, or `/name` invocation, so no skill (global or otherwise) is usable in
 * its sessions. Used by the page to explain where global sharing takes effect.
 * @param {any} ctx - Host plugin context.
 * @returns {Promise<Array<{ id: string, name: string, skills: boolean }>>} preset rows; empty when inspection is unavailable.
 */
export async function requestPresets(ctx) {
  const presets = ctx.get('agentPresets')
  if (presets === undefined || typeof presets.compositionInventory !== 'function') return []
  try {
    const inventory = await presets.compositionInventory()
    if (!Array.isArray(inventory)) return []
    return inventory
      .filter(preset => preset !== null && typeof preset === 'object' && typeof preset.id === 'string' && preset.id !== '')
      .map(preset => ({
        id: preset.id,
        name: typeof preset.name === 'string' && preset.name !== '' ? preset.name : preset.id,
        skills: Array.isArray(preset.rows)
          && preset.rows.some(row => row !== null && typeof row === 'object'
            && row.moduleName === '@deepseek-ai/dsh-tool-skill'
            && row.enabled === true),
      }))
  } catch {
    return []
  }
}

/**
 * Merge optional Chinese frontmatter fields (`description_zh`, `whenToUse_zh`)
 * from each skill's instruction file into its panel row.
 * @param {Record<string, any>[]} rows - catalog rows (mutated in place).
 * @param {AbortSignal} signal - request cancellation.
 * @returns {Promise<void>} resolves after all readable files were checked.
 */
async function enrichLocalizedRows(rows, signal) {
  await Promise.all(rows.map(async (row) => {
    if (typeof row.path !== 'string' || row.path === '') return
    try {
      const raw = await readFile(row.path, { encoding: 'utf8', signal })
      const parsed = parseSkillFrontmatter(raw)
      if (parsed === null) return
      // A skill's own frontmatter translation overrides the curated table.
      if (typeof parsed.descriptionZh === 'string' && parsed.descriptionZh !== '') row.descriptionZh = parsed.descriptionZh
      if (typeof parsed.whenToUseZh === 'string' && parsed.whenToUseZh !== '') row.whenToUseZh = parsed.whenToUseZh
    } catch (error) {
      if (signal?.aborted) throw error
      // Localized metadata is optional; an unreadable file must not hide the
      // catalog row that the registry already discovered.
    }
  }))
}

/**
 * Collect one request's catalog and release every preset lease afterwards.
 * @param {any} ctx - Host plugin context.
 * @param {AbortSignal} signal - timeout/cancellation signal.
 * @param {ReturnType<typeof createGlobalManager>} manager - global-sharing manager.
 * @param {(() => void) | undefined} invalidateGlobal - invalidates the global provider's registry contribution.
 * @returns {Promise<Record<string, any>>} catalog payload without the `ok` envelope.
 */
async function catalogForRequest(ctx, signal, manager, invalidateGlobal) {
  let stateWarning = null
  try {
    const prune = await manager.pruneMissing()
    if (prune.pruned) invalidateGlobal?.()
    stateWarning = prune.warning
  } catch (error) {
    stateWarning = errorDetail(error)
  }
  let globalPaths = new Map()
  try {
    const snapshot = await manager.globalEntries()
    globalPaths = snapshot.paths
    stateWarning = stateWarning ?? snapshot.warning
  } catch (error) {
    stateWarning = stateWarning ?? errorDetail(error)
  }
  const cwds = requestCwds(ctx)
  const { leases, incomplete } = await requestScopes(ctx)
  try {
    const catalog = await collectSkillCatalog({
      skills: ctx.skills,
      cwds,
      scopes: leases.map(lease => lease.key),
      installDir: requestInstallLocation(ctx),
      globalPaths,
      signal,
    })
    if (incomplete || stateWarning !== null) catalog.complete = false
    const presets = await requestPresets(ctx)
    await enrichLocalizedRows(catalog.skills, signal)
    return { ...catalog, presets }
  } finally {
    for (const lease of leases) {
      try {
        if (typeof lease?.[Symbol.asyncDispose] === 'function') await lease[Symbol.asyncDispose]()
      } catch {
        // A failed lease release must not mask the catalog result.
      }
    }
  }
}

/**
 * Apply one validated management action and return the refreshed catalog.
 * @param {any} ctx - Host plugin context.
 * @param {ReturnType<typeof createGlobalManager>} manager - global-sharing manager.
 * @param {(() => void) | undefined} invalidateGlobal - invalidates the global provider's registry contribution.
 * @param {unknown} payload - parsed JSON action body.
 * @param {AbortSignal} signal - timeout/cancellation signal.
 * @returns {Promise<Record<string, any>>} refreshed catalog.
 */
async function applyAction(ctx, manager, invalidateGlobal, payload, signal) {
  if (!isPlainObject(payload)) throw httpError(400, 'invalid-request', 'request body must be a JSON object')
  const action = payload.action
  const name = payload.name
  if (action !== 'global' && action !== 'permissions') {
    throw httpError(400, 'invalid-request', 'action must be "global" or "permissions"')
  }
  if (typeof name !== 'string' || name.trim() === '') throw httpError(400, 'invalid-request', 'name is required')
  if (action === 'global' && typeof payload.enabled !== 'boolean') {
    throw httpError(400, 'invalid-request', 'enabled must be a boolean')
  }
  if (action === 'permissions' && (typeof payload.modelInvocable !== 'boolean' || typeof payload.userInvocable !== 'boolean')) {
    throw httpError(400, 'invalid-request', 'modelInvocable and userInvocable must be booleans')
  }
  const catalog = await catalogForRequest(ctx, signal, manager, invalidateGlobal)
  const skill = catalog.skills.find(row => row.name === name)
  if (skill === undefined) throw httpError(404, 'skill-not-found', `skill "${name}" is not in the current catalog`)
  if (action === 'global') {
    if (skill.canToggleGlobal !== true) {
      throw httpError(422, 'global-not-supported', `skill "${name}" is not a workspace or preset-local custom skill`)
    }
    if (payload.enabled === false && skill.globalEnabled !== true) {
      if (skill.globalConflict === true) {
        throw httpError(409, 'global-path-mismatch', 'global sharing for this name now points at another file')
      }
      // Already not shared: no manifest change is needed.
    } else {
      await manager.setGlobal(skill, payload.enabled)
    }
  } else {
    if (skill.permissionsEditable !== true) {
      throw httpError(422, 'permissions-not-editable', `skill "${name}" is provided by DSH or a plugin and cannot be edited here`)
    }
    await manager.updatePermissions(skill, {
      modelInvocable: payload.modelInvocable,
      userInvocable: payload.userInvocable,
    })
  }
  invalidateGlobal?.()
  return catalogForRequest(ctx, signal, manager, invalidateGlobal)
}

/**
 * Reveal one skill's source file in the Host's desktop file manager.
 * The path is always resolved from the current catalog, never sent by the client.
 * @param {any} ctx - Host plugin context.
 * @param {ReturnType<typeof createGlobalManager>} manager - global-sharing manager.
 * @param {(() => void) | undefined} invalidateGlobal - invalidates the global provider's registry contribution.
 * @param {unknown} payload - parsed JSON body carrying the skill name.
 * @param {AbortSignal} signal - timeout/cancellation signal.
 * @returns {Promise<{ ok: true, opened: true }>} confirmation envelope.
 */
async function openSkillLocation(ctx, manager, invalidateGlobal, payload, signal) {
  if (!isPlainObject(payload)) throw httpError(400, 'invalid-request', 'request body must be a JSON object')
  const name = payload.name
  if (typeof name !== 'string' || name.trim() === '') throw httpError(400, 'invalid-request', 'name is required')
  const catalog = await catalogForRequest(ctx, signal, manager, invalidateGlobal)
  const skill = catalog.skills.find(row => row.name === name)
  if (skill === undefined) throw httpError(404, 'skill-not-found', `skill "${name}" is not in the current catalog`)
  if (typeof skill.path !== 'string' || skill.path === '') {
    throw httpError(422, 'location-unavailable', `skill "${name}" has no file location to open`)
  }
  let desktopFiles
  try {
    desktopFiles = ctx.get('desktopFiles')
  } catch {
    desktopFiles = undefined
  }
  if (desktopFiles === undefined || desktopFiles === null || typeof desktopFiles.open !== 'function') {
    throw httpError(503, 'open-unavailable', 'this DSH environment cannot open local file locations')
  }
  if (typeof desktopFiles.canOpen === 'function') {
    let canOpen = false
    try {
      canOpen = desktopFiles.canOpen() === true
    } catch {
      canOpen = false
    }
    if (!canOpen) throw httpError(503, 'open-unavailable', 'this DSH environment cannot open local file locations')
  }
  try {
    await desktopFiles.open({ path: skill.path, action: 'reveal' }, signal)
  } catch (error) {
    if (Number.isInteger(error?.status)) throw error
    throw httpError(500, 'open-failed', errorDetail(error))
  }
  return { ok: true, opened: true }
}

/**
 * Register the catalog and action routes plus the global skill provider.
 * All routes require an authenticated local owner Peer.
 * @param {any} ctx - Host plugin context.
 */
export function apply(ctx) {
  const manager = createGlobalManager({ home: resolveDshHome(ctx), logger: ctx.logger })
  let invalidateGlobal = null
  ctx.effect(() => {
    const dispose = ctx.skills.registerProvider((control) => {
      invalidateGlobal = () => {
        try { control.invalidate() } catch { /* registration may already be disposed */ }
      }
      return manager.createProvider()
    })
    return () => {
      invalidateGlobal = null
      dispose()
    }
  }, 'skills-panel: global skill provider')

  let actionQueue = Promise.resolve()
  const runAction = (operation) => {
    const run = actionQueue.then(operation, operation)
    actionQueue = run.then(() => undefined, () => undefined)
    return run
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    auth: 'required',
    path: CATALOG_PATH,
    handler: async (req, res, peer) => {
      if (peer?.principal?.kind !== 'owner') {
        sendJson(res, 403, { ok: false, error: 'forbidden', detail: 'owner access required' })
        return
      }
      if (req.method !== 'GET') {
        res.setHeader('allow', 'GET')
        sendJson(res, 405, { ok: false, error: 'method-not-allowed', detail: 'GET only' })
        return
      }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      if (typeof timer.unref === 'function') timer.unref()
      try {
        const catalog = await catalogForRequest(ctx, controller.signal, manager, invalidateGlobal ?? undefined)
        sendJson(res, 200, { ok: true, generatedAt: new Date().toISOString(), ...catalog })
      } catch (error) {
        const detail = controller.signal.aborted ? `timed out after ${REQUEST_TIMEOUT_MS}ms` : errorDetail(error)
        try {
          ctx.logger?.warn?.(`skills-panel: catalog read failed: ${detail}`)
        } catch {
          // Logging is best-effort.
        }
        sendJson(res, 503, { ok: false, error: 'catalog-unavailable', detail })
      } finally {
        clearTimeout(timer)
      }
    },
  }), 'skills-panel: catalog route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    auth: 'required',
    path: ACTION_PATH,
    handler: async (req, res, peer) => {
      if (peer?.principal?.kind !== 'owner') {
        sendJson(res, 403, { ok: false, error: 'forbidden', detail: 'owner access required' })
        return
      }
      if (req.method !== 'POST') {
        res.setHeader('allow', 'POST')
        sendJson(res, 405, { ok: false, error: 'method-not-allowed', detail: 'POST only' })
        return
      }
      const essence = String(req.headers['content-type'] ?? '').split(';', 1)[0]?.trim().toLowerCase()
      if (essence !== 'application/json') {
        sendJson(res, 415, { ok: false, error: 'unsupported-media-type', detail: 'content-type must be application/json' })
        return
      }
      let payload
      try {
        payload = await readJsonBody(req, MAX_ACTION_BODY_BYTES)
      } catch (error) {
        sendJson(res, Number.isInteger(error?.status) ? error.status : 400, {
          ok: false,
          error: typeof error?.code === 'string' ? error.code : 'invalid-request',
          detail: errorDetail(error),
        })
        return
      }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      if (typeof timer.unref === 'function') timer.unref()
      try {
        const catalog = await runAction(() => applyAction(ctx, manager, invalidateGlobal ?? undefined, payload, controller.signal))
        sendJson(res, 200, { ok: true, generatedAt: new Date().toISOString(), catalog: { ...catalog } })
      } catch (error) {
        const status = Number.isInteger(error?.status) ? error.status : 500
        const code = typeof error?.code === 'string' && error.code !== '' ? error.code : 'action-failed'
        const detail = controller.signal.aborted ? `timed out after ${REQUEST_TIMEOUT_MS}ms` : errorDetail(error)
        try {
          ctx.logger?.warn?.(`skills-panel: action failed (${code}): ${detail}`)
        } catch {
          // Logging is best-effort.
        }
        sendJson(res, status, { ok: false, error: code, detail })
      } finally {
        clearTimeout(timer)
      }
    },
  }), 'skills-panel: action route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    auth: 'required',
    path: OPEN_PATH,
    handler: async (req, res, peer) => {
      if (peer?.principal?.kind !== 'owner') {
        sendJson(res, 403, { ok: false, error: 'forbidden', detail: 'owner access required' })
        return
      }
      if (req.method !== 'POST') {
        res.setHeader('allow', 'POST')
        sendJson(res, 405, { ok: false, error: 'method-not-allowed', detail: 'POST only' })
        return
      }
      const essence = String(req.headers['content-type'] ?? '').split(';', 1)[0]?.trim().toLowerCase()
      if (essence !== 'application/json') {
        sendJson(res, 415, { ok: false, error: 'unsupported-media-type', detail: 'content-type must be application/json' })
        return
      }
      let payload
      try {
        payload = await readJsonBody(req, MAX_ACTION_BODY_BYTES)
      } catch (error) {
        sendJson(res, Number.isInteger(error?.status) ? error.status : 400, {
          ok: false,
          error: typeof error?.code === 'string' ? error.code : 'invalid-request',
          detail: errorDetail(error),
        })
        return
      }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      if (typeof timer.unref === 'function') timer.unref()
      try {
        const result = await openSkillLocation(ctx, manager, invalidateGlobal ?? undefined, payload, controller.signal)
        sendJson(res, 200, result)
      } catch (error) {
        const status = Number.isInteger(error?.status) ? error.status : 500
        const code = typeof error?.code === 'string' && error.code !== '' ? error.code : 'open-failed'
        const detail = controller.signal.aborted ? `timed out after ${REQUEST_TIMEOUT_MS}ms` : errorDetail(error)
        try {
          ctx.logger?.warn?.(`skills-panel: open location failed (${code}): ${detail}`)
        } catch {
          // Logging is best-effort.
        }
        sendJson(res, status, { ok: false, error: code, detail })
      } finally {
        clearTimeout(timer)
      }
    },
  }), 'skills-panel: open route')
}
