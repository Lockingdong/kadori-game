import type { Goal } from './progress'

// Seconds of play without progress before a reminder, shared with the hints.
export const stuckAfter = 60
const shownFor = 6

// The goal fades in when it changes and once more if the player seems stuck.
export function bindObjective() {
  const element = document.querySelector<HTMLElement>('#objective')!
  let elapsed = 0
  return (goal: Goal, seconds: number) => {
    if (element.textContent !== goal.title) {
      element.textContent = goal.title
      elapsed = 0
    } else elapsed += seconds
    const shown = elapsed < shownFor || (elapsed >= stuckAfter && elapsed < stuckAfter + shownFor)
    element.classList.toggle('shown', shown && !!goal.title)
  }
}
