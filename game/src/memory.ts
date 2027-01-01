// The sign by the exit, and what reading it brings back. Nobody is seen: there
// are children a long way off, three things his mother said, and then the back
// of his ticket. No drawing here, so tests can check the words and the order.

// On the front of the gate post, round the corner from the notice board, so
// whoever comes to put the notice up has it in view.
export const signAt = { x: -6.75, y: 1.46, z: 17.44 }
export const signSize = { width: 0.68, height: 1.12 }

// Columns from the right, like the notice. The first is the heading.
export const signText = ['親愛的小朋友', '如果和爸爸媽媽走散了，', '請在出口旁等候。', '爸爸媽媽一定會來接你。']

// Seconds from the moment the sign is looked at. It stays in view until the
// ticket comes out, so there is time to read it.
export const lines = [
  { at: 7, text: '「小宇，票要收好喔。」' },
  { at: 11, text: '「如果走散了，\n就在出口等媽媽。」' },
  { at: 15.5, text: '「媽媽一定會來接你。」' },
]
export const moments = { laugh: 4.5, gone: 19.5, ticket: 20.5, known: 22.3, end: 23.8 }
export const known = '背面是媽媽的字。'

export const wordsAt = (time: number) =>
  time >= moments.known ? known : time >= moments.gone ? '' : lines.filter(({ at }) => time >= at).at(-1)?.text ?? ''

const ramp = (time: number, from: number, length: number) => {
  const t = Math.min(1, Math.max(0, (time - from) / length))
  return t * t * (3 - 2 * t)
}
export const memory = (time: number) => ({
  // Steps back while she speaks, and is gone before the ticket is there.
  sign: (1 - 0.6 * ramp(time, lines[0].at, 2)) * (1 - ramp(time, moments.gone, 1)),
  ticket: ramp(time, moments.ticket, 1),
})
