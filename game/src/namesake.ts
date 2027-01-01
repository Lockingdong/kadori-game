// What follows by itself once the last piece is in place: the whole notice, the
// name on it, and the back of his own ticket held right under that name. Then
// the ticket turns round: the day he went missing is the day on his ticket. Last
// the face again, and the age. Nobody has to compare anything. No drawing here,
// so tests can check the order. Seconds from the moment the piece has found its
// place.
export const beats = { near: 2.2, ticket: 5.8, turn: 7.6, said: 9.4, date: 12, age: 15.6, still: 17.2, away: 20.4, over: 21.2 }
export const saying = '……我？'
export const still = '可是……\n我還是八歲。'

const ramp = (time: number, from: number, length: number) => {
  const t = Math.min(1, Math.max(0, (time - from) / length))
  return t * t * (3 - 2 * t)
}

// Every share runs from 0 to 1, but for `shown`, which ends at 0.
export const namesake = (time: number) => ({
  near: ramp(time, beats.near, 1.6),
  ticket: ramp(time, beats.ticket, 1),
  turn: ramp(time, beats.turn, 0.6),
  date: ramp(time, beats.date, 1.4),
  age: ramp(time, beats.age, 1.4),
  shown: 1 - ramp(time, beats.away, beats.over - beats.away),
  over: time >= beats.over,
})

export const wordsIn = (time: number, before: string) =>
  time >= beats.still ? still : time >= beats.date ? '' : time >= beats.said ? saying : time >= beats.ticket ? '' : before
