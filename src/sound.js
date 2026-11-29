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
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.context) this.unlock()
      else this.sync()
    })
  }

  unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext
    const { sounds, music } = this.settings()
    if (!Audio || (!sounds && !music)) return
    if (!this.context || this.context.state === 'closed') {
      try {
        this.context = new Audio()
      } catch {
        return
      }
      this.effects = this.context.createGain()
      this.music = this.context.createGain()
      this.effects.connect(this.context.destination)
      this.music.connect(this.context.destination)
      this.context.addEventListener('statechange', () => this.sync())
    }
    this.sync()
    if (this.context.state !== 'running') {
      // Call resume during the gesture and allow the trigger sound to follow it.
      this.resuming = this.context.resume().then(() => this.sync(), () => {})
    }
  }

  tone(note, length, start, volume, output, wave = 'sine') {
    const ctx = this.context
    if (ctx.state !== 'running') return
    const time = ctx.currentTime + start
    const oscillator = ctx.createOscillator()
    const envelope = ctx.createGain()
    oscillator.type = wave
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12)
    envelope.gain.setValueAtTime(.0001, time)
    envelope.gain.exponentialRampToValueAtTime(volume, time + .018)
    envelope.gain.exponentialRampToValueAtTime(.0001, time + length)
    oscillator.connect(envelope).connect(output)
    oscillator.onended = () => {
      oscillator.disconnect()
      envelope.disconnect()
    }
    oscillator.start(time)
    oscillator.stop(time + length)
  }

  play(key) {
    if (!this.context || !this.settings().sounds || document.hidden) return
    const triggered = performance.now()
    const playMelody = () => {
      if (!this.settings().sounds || document.hidden || performance.now() - triggered > 900) return
      for (const [note, length, start, gain] of melodies[key] ?? []) {
        this.tone(note, length, start, gain * 1.35, this.effects)
      }
    }
    if (this.context.state === 'running') playMelody()
    else this.resuming?.then(playMelody)
  }

  sync() {
    const { sounds, music } = this.settings()
    const foreground = !document.hidden
    const session = navigator.audioSession
    if (session && this.context) {
      const type = foreground && (sounds || music) ? 'playback' : 'auto'
      try {
        if (session.type !== type) session.type = type
      } catch {
        // The audio graph also works in browsers without session routing.
      }
    }
    if (this.context) {
      this.effects.gain.value = sounds && foreground ? 1 : 0
      this.music.gain.value = music && foreground ? 1 : 0
    }
    if (!music || !foreground || this.context?.state !== 'running') {
      clearInterval(this.timer)
      this.timer = undefined
    } else if (!this.timer) {
      this.playBeat()
      this.timer = setInterval(() => this.playBeat(), 290)
    }
  }

  playBeat() {
    this.beat ??= 0
    const note = tune[this.beat % tune.length]
    if (note) this.tone(note, .31, 0, .056, this.music, 'triangle')
    if (this.beat % 4 === 0) this.tone((note || 60) - 12, .44, 0, .038, this.music)
    this.beat++
  }
}
