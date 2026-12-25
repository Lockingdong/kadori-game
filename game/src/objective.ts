import type { Goal } from './progress'

// Seconds of play without progress before a reminder, and between the more
// telling ones after that.
const stuckAfter = 60, lostAfter = 180
const shownFor = 6

// The goal fades in when it changes and again if the player seems stuck.
export function bindObjective() {
  const element = document.querySelector<HTMLElement>('#objective')!
  let current = ''
  let elapsed = 0
  let lost = false
  return (goal: Goal, seconds: number, nudge: () => string) => {
    if (current !== goal.title) {
      element.textContent = current = goal.title
      elapsed = 0
      lost = false
    } else elapsed += seconds
    if (elapsed >= lostAfter) {
      const since = elapsed % lostAfter
      // Worked out once each time it is shown, from where the player then is.
      if (since < shownFor && !lost) element.textContent = nudge()
      lost = since < shownFor
    }
    const shown = elapsed < shownFor || (elapsed >= stuckAfter && elapsed < stuckAfter + shownFor) || lost
    element.classList.toggle('shown', shown && !!goal.title)
  }
}
