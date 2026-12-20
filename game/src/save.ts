import { clues, hours, hoursOf, newProgress, reached, stages, type Progress } from './progress'

// Raise only when a field is renamed, removed or changes meaning, and convert
// older formats in `parse`. New fields just need a default there.
const format = 1
const key = 'kadori.save'
const backupKey = key + '.backup'
const brokenKey = key + '.broken'

type Parsed = { kind: 'ok'; progress: Progress } | { kind: 'newer'; game: string } | { kind: 'damaged' }

export type Found =
  | { kind: 'none' | 'lost' }
  | { kind: 'ok'; progress: Progress }
  // The main file cannot be used, but the previous save can.
  | { kind: 'damaged' | 'missing'; progress: Progress }
  | { kind: 'newer'; game: string }

function parse(text: string): Parsed {
  const damaged = { kind: 'damaged' } as const
  let file
  try {
    file = JSON.parse(text)
  } catch {
    return damaged
  }
  if (!Number.isInteger(file?.format) || file.format < 1) return damaged
  if (file.format > format) return { kind: 'newer', game: typeof file.game === 'string' ? file.game : '' }

  const saved = file.progress
  // Leaving is never saved, so every ending resumes at the final choice.
  if (!stages.includes(saved?.stage) || saved.stage === 'farewell') return damaged
  if (typeof saved.at_exit !== 'boolean' || (saved.at_exit && saved.stage !== 'finale')) return damaged
  // Added in D03, so older saves do not have it.
  const { retry_seen = false } = saved
  if (typeof retry_seen !== 'boolean' || (retry_seen && !reached(saved, 'loop'))) return damaged
  if (clues.some(clue => typeof saved.clues?.[clue] !== 'boolean')) return damaged
  const found = clues.filter(clue => saved.clues[clue]).length
  const expected = reached(saved, 'truth') ? found === clues.length
    : saved.stage === 'mirror' ? found < clues.length : !found
  if (!expected) return damaged
  // Added in D04. Older saves, and builds that did not know the hour, get the
  // earliest one their stage allows.
  const [earliest, latest] = hoursOf(saved)
  const { hour = earliest } = saved
  if (!hours.includes(hour) || hours.indexOf(hour) > hours.indexOf(latest)) return damaged
  const kept = hours.indexOf(hour) < hours.indexOf(earliest) ? earliest : hour
  // Unknown fields stay, so a rollback does not drop what a later build added.
  return { kind: 'ok', progress: { ...newProgress(), ...saved, hour: kept } }
}

export class Save {
  // The newest progress exists only in memory.
  failed = false
  // Another tab has saved since. This one must not write again.
  stale = false
  private seen: string | null = null
  private pending = ''
  private replace = false

  // Reading `localStorage` itself can throw, so it is looked up on every use.
  constructor(private storage: () => Storage, private game: string) {}

  get writable() {
    try {
      const probe = key + '.probe'
      this.storage().setItem(probe, '1')
      this.storage().removeItem(probe)
      return true
    } catch {
      return false
    }
  }

  // Never writes. Files stay as they are until the player chooses.
  find(): Found {
    let backup
    try {
      this.seen = this.storage().getItem(key)
      backup = this.storage().getItem(backupKey)
    } catch {
      return { kind: 'none' }
    }
    const main = this.seen === null ? undefined : parse(this.seen)
    if (main && main.kind !== 'damaged') return main
    const previous = backup === null ? undefined : parse(backup)
    if (previous?.kind === 'newer') return previous
    if (previous?.kind === 'ok') return { kind: main ? 'damaged' : 'missing', progress: previous.progress }
    return { kind: main || previous ? 'lost' : 'none' }
  }

  // Site data cleared during play is not another tab, so a missing file is fine.
  check() {
    try {
      const current = this.storage().getItem(key)
      if (current !== null && current !== this.seen) this.stale = true
    } catch { /* Unreadable storage is reported when writing fails. */ }
    return this.stale
  }

  // A new game also drops the previous one's backup.
  write(progress: Progress, fresh = false) {
    this.pending = JSON.stringify({ format, game: this.game, progress })
    this.replace ||= fresh
    this.failed = true
    this.retry()
  }

  retry() {
    if (!this.failed || this.check()) return
    try {
      const storage = this.storage()
      const current = storage.getItem(key)
      if (current !== null) {
        if (parse(current).kind === 'damaged') storage.setItem(brokenKey, current)
        else if (!this.replace) storage.setItem(backupKey, current)
      }
      storage.setItem(key, this.pending)
      this.seen = this.pending
      this.failed = false
      if (this.replace) storage.removeItem(backupKey)
      this.replace = false
    } catch { /* `failed` stays set, and the next event or pause tries again. */ }
  }

  // Storage events only fire in the other tabs.
  watch(changed: () => void) {
    window.addEventListener('storage', event => {
      if ((event.key === key || event.key === null) && !this.stale && this.check()) changed()
    })
  }
}
