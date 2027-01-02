import { migrate, newProgress, possible, type Progress } from './progress'

// Raise only when a field is renamed, removed or changes meaning. New fields
// just need a default in `parse`. Format 1 is the first story, whose events do
// not exist any more. It is kept aside, never converted.
const format = 4
const key = 'kadori.save'
const backupKey = key + '.backup'
const brokenKey = key + '.broken'
const oldKey = key + '.v1'

type Parsed = { kind: 'ok'; progress: Progress } | { kind: 'newer'; game: string } | { kind: 'old' } | { kind: 'damaged' }

export type Found =
  // `old` is a save from before the story changed.
  | { kind: 'none' | 'lost' | 'old' }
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

  if (file.format === 2) {
    const progress = migrate(file.progress)
    return progress ? { kind: 'ok', progress } : damaged
  }
  // Both older versions gave everyone the first scrap at the start.
  if (file.format === 3) file.progress = { ...file.progress, entry: 'search' }
  if (file.format === 1) return { kind: 'old' }
  // Until alpha.96 the gate had to be tried again with the corner in hand.
  if (file.progress?.entry === 'scrap' && file.progress.ticket === true && !file.progress.pieces?.length)
    file.progress = { ...file.progress, entry: 'search' }
  if (!possible(file.progress)) return damaged
  // Unknown fields stay, so a rollback does not drop what a later build added.
  return { kind: 'ok', progress: { ...newProgress(), ...file.progress } }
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
    if (main && main.kind !== 'damaged' && main.kind !== 'old') return main
    const previous = backup === null ? undefined : parse(backup)
    if (previous?.kind === 'newer') return previous
    if (previous?.kind === 'ok') return { kind: main ? 'damaged' : 'missing', progress: previous.progress }
    if (main?.kind === 'old' || previous?.kind === 'old') return { kind: 'old' }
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
      // The main file last, as it is the newer of the two.
      for (const text of [storage.getItem(backupKey), current])
        if (text !== null && parse(text).kind === 'old') storage.setItem(oldKey, text)
      if (current !== null) {
        if (parse(current).kind === 'ok' && JSON.parse(current).format === 2)
          storage.setItem(key + '.v2', current)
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
