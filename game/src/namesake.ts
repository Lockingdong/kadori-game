// What follows by itself once the last piece is in place: the whole notice, the
// name on it, then the back of his own ticket held right under that name.
// Nobody has to compare anything. No drawing here, so tests can check the order.
// Seconds from the moment the piece has found its place.
export const beats = { near: 2.2, ticket: 5.8, turn: 7.6, said: 9.4, away: 12, over: 12.8 }
export const saying = '……我？'

const ramp = (time: number, from: number, length: number) => {
  const t = Math.min(1, Math.max(0, (time - from) / length))
  return t * t * (3 - 2 * t)
}

// Every share runs from 0 to 1, but for `shown`, which ends at 0.
export const namesake = (time: number) => ({
  near: ramp(time, beats.near, 1.6),
  ticket: ramp(time, beats.ticket, 1),
  turn: ramp(time, beats.turn, 0.6),
  shown: 1 - ramp(time, beats.away, beats.over - beats.away),
  over: time >= beats.over,
})
