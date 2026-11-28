const melodies = {
  click: [[64, .06, 0, .04]],
  drive: [[50, .13, 0, .05], [62, .15, .09, .06]],
  board: [[69, .12, 0, .085], [76, .20, .09, .06]],
  blocked: [[52, .16, 0, .075], [47, .21, .09, .05]],
  hint: [[67, .11, 0, .055], [72, .16, .10, .07]],
  win: [[60, .21, 0, .12], [64, .21, .10, .10], [67, .24, .20, .09], [72, .39, .31, .10]],
}

const tune = [60, 64, 67, null, 69, 67, 64, null, 62, 65, 69, null, 71, 69, 65, null,
  64, 67, 72, null, 74, 72, 67, null, 65, 69, 67, 62, 60, null, null, null]

export class Sound {
  constructor(settings) {
    this.settings = settings
    document.addEventListener('visibilitychange', () => this.sync())
  }

  unlock() {
    const ctx = window.AudioContext || window.webkitAudioContext
    if (!ctx) return
    this.context ??= new ctx()
    if (this.context.state !== 'running') this.context.resume().catch(() => {})
    this.sync()
  }

  tone(note, length, start, volume, wave = 'sine') {
    if (!this.context || this.context.state !== 'running') return
    const time = this.context.currentTime + start
    const oscillator = this.context.createOscillator()
    const envelope = this.context.createGain()
    oscillator.type = wave
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12)
    envelope.gain.setValueAtTime(.0001, time)
    envelope.gain.exponentialRampToValueAtTime(volume, time + .018)
    envelope.gain.exponentialRampToValueAtTime(.0001, time + length)
    oscillator.connect(envelope).connect(this.context.destination)
    oscillator.start(time)
    oscillator.stop(time + length)
  }

  play(key) {
    if (this.settings().sounds) melodies[key]?.forEach(([note, length, start, gain]) => this.tone(note, length, start, gain))
  }

  sync() {
    if (!this.settings().music || !this.context || document.hidden || this.paused) {
      clearInterval(this.timer)
      this.timer = undefined
      return
    }
    if (this.timer) return
    this.timer = setInterval(() => {
      const note = tune[(this.beat ??= 0) % tune.length]
      if (note) this.tone(note, .31, 0, .018, 'triangle')
      if (this.beat % 4 === 0) this.tone((note || 60) - 12, .44, 0, .016)
      this.beat++
    }, 290)
  }
}
