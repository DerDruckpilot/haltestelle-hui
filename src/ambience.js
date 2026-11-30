// A short seamless soundscape for each district, synthesized locally.
// Each cue specifies its start, duration, pitch, pitch sweep and loudness.
const soundscapes = [
  [.038, .009, 2, [[1, .20, 1830, 630, .10], [1.31, .25, 2370, -480, .07], [4.7, .27, 1710, 870, .08], [6.6, .19, 2490, -770, .07]]],
  [.106, .007, 3, [[1.7, .45, 830, -440, .07], [3, .36, 1280, -520, .055], [6.25, .4, 990, -530, .07]]],
  [.104, .006, 1, [[1, .9, 406, 46, .032], [2.8, 1.3, 663, -32, .026], [5.5, .9, 584, 53, .032]]],
  [.019, .003, 1, [[1.1, .71, 660, 3, .038], [2.2, 1.08, 990, -8, .043], [4.25, 1.1, 1770, -6, .025], [6, .93, 1320, 4, .035]]],
  [.030, .004, 2, [[1.2, .46, 980, -40, .08], [1.68, 1.07, 1960, -20, .037], [4, 1.2, 1490, -60, .062], [6.1, .7, 1115, 34, .054]]],
  [.064, .035, 2, [[.5, .15, 890, -160, .065], [1.6, .13, 790, 230, .047], [4.4, .16, 1150, -410, .058], [6.32, .16, 1090, -360, .065]]],
  [.117, .021, 4, [[.9, .35, 149, -63, .09], [2, .11, 950, -400, .045], [4.8, .47, 183, -80, .105], [6.9, .11, 750, -360, .042]]],
  [.086, .013, 1, [[1.1, 1.08, 342, 21, .029], [1.4, 1.4, 509, -16, .025], [4.55, 1.34, 679, 8, .028]]],
  [.052, .029, 3, [[1.1, .15, 1212, -150, .069], [1.38, .21, 824, -210, .044], [4.3, .62, 473, -17, .062], [6, .18, 1310, -420, .057]]],
  [.060, .031, 5, [[.72, .24, 440, -230, .055], [2, .14, 590, -310, .064], [3.6, .22, 425, -190, .068], [5.7, .26, 540, -250, .06]]],
  [.023, .006, 2, Array.from({ length: 16 }, (_, i) => [i * .5 + .15, .065, i % 2 ? 476 : 690, -280, i % 4 ? .049 : .12])],
  [.054, .004, 3, [[.81, .31, 220, 450, .087], [1.22, .16, 413, 491, .058], [3.2, .27, 270, 370, .073], [5, .34, 295, 670, .074], [6.1, .21, 343, 480, .063]]],
]

export function districtAmbience(context, district) {
  const rate = 16000
  const duration = 8
  const length = rate * duration
  const buffer = context.createBuffer(1, length, rate)
  const samples = buffer.getChannelData(0)
  const [bed, texture, pulses, cues] = soundscapes[district]
  let seed = (district + 1) * 12671
  let low = 0
  let middle = 0
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const noise = seed / 2147483648 - 1
    low += .016 * (noise - low)
    middle += .17 * (noise - middle)
    const swell = .55 + .4 * Math.sin(i / length * pulses * Math.PI * 2)
    samples[i] = (low * bed + (middle - low) * texture) * swell
  }
  for (const [start, seconds, pitch, glide, volume] of cues) {
    for (let i = 0, offset = Math.round(start * rate); i < seconds * rate; i++) {
      const t = i / rate
      const phase = Math.PI * 2 * t * (pitch + glide * t / (2 * seconds))
      const envelope = Math.min(1, t * 96) * (1 - t / seconds) ** 2
      samples[(offset + i) % length] += (Math.sin(phase) + .20 * Math.sin(phase * 2.01)) * envelope * volume
    }
  }
  for (let i = 0; i < 128; i++) {
    const mix = i / 256
    const end = length - 1 - i
    const middle = (samples[i] + samples[end]) / 2
    samples[i] = middle * (1 - 2 * mix) + samples[i] * 2 * mix
    samples[end] = middle * (1 - 2 * mix) + samples[end] * 2 * mix
  }
  return buffer
}
