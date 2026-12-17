/**
 * Minimal YAML-frontmatter helpers for skill files managed by the Skills panel.
 *
 * The panel only reads or rewrites the scalar fields it needs (`name`,
 * `description`, `whenToUse`, `disable-model-invocation`, `user-invocable`).
 * Other frontmatter keys, comments and the Markdown body stay verbatim. The
 * DSH filesystem provider remains the authority for discovery and validation;
 * these helpers only mirror its small frontmatter vocabulary for the
 * globally shared copy and for permission switches on local skill files.
 *
 * @module dsh-skills-panel/frontmatter
 */

/** Frontmatter block at the start of a skill file: `--- ... ---` plus one newline. */
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/

/**
 * Split a skill file into its YAML frontmatter text and Markdown body.
 * @param {unknown} raw - file contents.
 * @returns {{ frontmatter: string, body: string, eol: string } | null} parts, or null when no frontmatter block opens the file.
 */
export function splitSkillFrontmatter(raw) {
  if (typeof raw !== 'string') return null
  const match = FRONTMATTER.exec(raw)
  if (match === null) return null
  return {
    frontmatter: match[1],
    body: raw.slice(match[0].length),
    eol: match[0].includes('\r\n') ? '\r\n' : '\n',
  }
}

/**
 * Parse a YAML boolean the way DSH accepts invocation keys, or undefined.
 * @param {string | undefined} value - scalar text.
 * @returns {boolean | undefined} parsed boolean.
 */
function parseBoolean(value) {
  if (typeof value !== 'string') return undefined
  const lowered = value.trim().toLowerCase()
  if (['true', 'yes', 'on', '1'].includes(lowered)) return true
  if (['false', 'no', 'off', '0'].includes(lowered)) return false
  return undefined
}

/**
 * Return the first non-empty string value among alternative frontmatter keys.
 * @param {Record<string, string>} values - parsed top-level scalar values.
 * @param {readonly string[]} keys - accepted key spellings, in priority order.
 * @returns {string | undefined} the first value, or undefined.
 */
function firstText(values, keys) {
  for (const key of keys) {
    const value = values[key]
    if (typeof value === 'string' && value.trim() !== '') return value.trim()
  }
  return undefined
}

/**
 * Decode a double-quoted YAML scalar.
 * @param {string} value - scalar including quotes.
 * @returns {string | undefined} decoded text.
 */
function decodeDoubleQuoted(value) {
  try {
    const parsed = JSON.parse(value)
    return typeof parsed === 'string' ? parsed : undefined
  } catch {
    return undefined
  }
}

/**
 * Decode a single-quoted YAML scalar (`''` escapes one quote).
 * @param {string} value - scalar including quotes.
 * @returns {string | undefined} decoded text.
 */
function decodeSingleQuoted(value) {
  if (value.length < 2 || !value.startsWith("'") || !value.endsWith("'")) return undefined
  return value.slice(1, -1).replace(/''/g, "'")
}

/**
 * Parse the frontmatter fields the panel understands.
 *
 * Supports plain, quoted, and block (`|`/`>`) scalar values. Unknown keys are
 * ignored; nested mappings stay untouched. Returns null when the file has no
 * frontmatter block.
 * @param {unknown} raw - file contents.
 * @returns {{ name?: string, description?: string, whenToUse?: string, modelInvocable: boolean | undefined, userInvocable: boolean | undefined } | null} parsed fields.
 */
export function parseSkillFrontmatter(raw) {
  const split = splitSkillFrontmatter(raw)
  if (split === null) return null
  const lines = split.frontmatter.split(/\r?\n/)
  /** @type {Record<string, string>} */
  const values = {}
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^\s*(?:#|$)/.test(line)) continue
    // Indented lines belong to a previous key's block/nesting.
    if (/^\s/.test(line)) continue
    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line)
    if (match === null) continue
    const key = match[1]
    const rawValue = match[2].trim()
    if (/^[|>][+-]?$/.test(rawValue)) {
      const style = rawValue[0]
      const blockLines = []
      let cursor = index + 1
      while (cursor < lines.length) {
        const next = lines[cursor]
        if (next === '') {
          blockLines.push('')
          cursor += 1
          continue
        }
        if (!/^\s/.test(next)) break
        blockLines.push(next)
        cursor += 1
      }
      const nonEmpty = blockLines.filter(line => line.trim() !== '')
      const indent = nonEmpty.length === 0
        ? 0
        : Math.min(...nonEmpty.map(line => /^\s*/.exec(line)[0].length))
      const content = blockLines.map(line => (line.trim() === '' ? '' : line.slice(indent))).join('\n')
      values[key] = style === '>'
        ? content.replace(/([^\n])\n(?!\n)/g, '$1 ').replace(/\n\n/g, '\n')
        : content
      index = cursor - 1
      continue
    }
    if (rawValue === '') {
      const continuation = []
      let cursor = index + 1
      while (cursor < lines.length && (/^\s/.test(lines[cursor]) || lines[cursor] === '')) {
        continuation.push(lines[cursor].trim())
        cursor += 1
      }
      values[key] = continuation.length === 0 ? '' : continuation.join(' ').replace(/\s+/g, ' ').trim()
      index = cursor - 1
      continue
    }
    if (rawValue.startsWith('"')) {
      const decoded = decodeDoubleQuoted(rawValue)
      values[key] = decoded !== undefined ? decoded : ''
    } else if (rawValue.startsWith("'")) {
      const decoded = decodeSingleQuoted(rawValue)
      values[key] = decoded !== undefined ? decoded : ''
    } else {
      values[key] = rawValue
    }
  }
  const disableModel = parseBoolean(values['disable-model-invocation'])
  const userRaw = parseBoolean(values['user-invocable'])
  return {
    name: typeof values.name === 'string' ? values.name : undefined,
    description: typeof values.description === 'string' ? values.description : undefined,
    whenToUse: typeof values.whenToUse === 'string' ? values.whenToUse : undefined,
    descriptionZh: firstText(values, ['description_zh', 'descriptionZh', 'description-zh', 'description_zh-CN', 'description_zh_CN']),
    whenToUseZh: firstText(values, ['whenToUse_zh', 'whenToUseZh', 'whenToUse-zh', 'when_to_use_zh']),
    modelInvocable: values['disable-model-invocation'] === undefined ? true : disableModel === undefined ? undefined : !disableModel,
    userInvocable: values['user-invocable'] === undefined ? true : userRaw,
  }
}

/**
 * Set or insert one top-level key in frontmatter lines, removing duplicate
 * top-level declarations of that key.
 * @param {string[]} lines - frontmatter lines without delimiters.
 * @param {string} key - top-level key.
 * @param {string} value - scalar text.
 */
function setTopLevelKey(lines, key, value) {
  const marker = new RegExp(`^${key}\\s*:`)
  const hits = []
  for (let index = 0; index < lines.length; index += 1) {
    if (marker.test(lines[index])) hits.push(index)
  }
  if (hits.length === 0) {
    lines.push(`${key}: ${value}`)
    return
  }
  lines[hits[0]] = `${key}: ${value}`
  for (let index = hits.length - 1; index >= 1; index -= 1) lines.splice(hits[index], 1)
}

/**
 * Rewrite only the model/user invocation keys of a SKILL.md file.
 *
 * Missing keys are appended to the frontmatter; existing key lines are
 * replaced in place. Every other line, including comments, nested mappings,
 * blank lines and the Markdown body, is preserved. The file must begin with a
 * frontmatter block, otherwise this throws `NO_FRONTMATTER`.
 * @param {unknown} raw - current file contents.
 * @param {{ modelInvocable: boolean, userInvocable: boolean }} invocation - desired invocation policy.
 * @returns {string} updated file contents.
 */
export function updateInvocationFrontmatter(raw, { modelInvocable, userInvocable }) {
  const split = splitSkillFrontmatter(raw)
  if (split === null) {
    const error = new Error('SKILL.md has no YAML frontmatter block')
    error.code = 'NO_FRONTMATTER'
    throw error
  }
  const lines = split.frontmatter.split(/\r?\n/)
  setTopLevelKey(lines, 'disable-model-invocation', String(!modelInvocable))
  setTopLevelKey(lines, 'user-invocable', String(userInvocable))
  return `---${split.eol}${lines.join(split.eol)}${split.eol}---${split.eol}${split.body}`
}
