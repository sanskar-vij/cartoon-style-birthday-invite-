/**
 * Self-contained Web Audio soundtrack + party SFX engine.
 * Synthesizes a warm music-box / celesta arrangement of "Happy Birthday to You"
 * with a gentle waltz accompaniment and festive interlude — zero external audio files.
 */

type Listener = (state: AudioState) => void

export interface AudioState {
  playing: boolean
  muted: boolean
  started: boolean
}

// MIDI note -> frequency in Hz
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

// Midi constants (F major: warm, bright, ideal frequency range for phone speakers)
const F3 = 53, G3 = 55, A3 = 57, Bb3 = 58
const C4 = 60, D4 = 62, Eb4 = 63, E4 = 64, F4 = 65, G4 = 67, A4 = 69, Bb4 = 70
const C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79, A5 = 81
const C6 = 84, F6 = 89

interface NoteEvent {
  /** Beat offset from start of loop (in quarter-note beats, 3/4 meter). */
  beat: number
  /** Duration in beats. */
  len: number
  /** MIDI pitch for lead melody (omit for accompaniment-only steps). */
  melody?: number
  /** Lead velocity 0..1. */
  vel?: number
  /** Chord MIDI notes to pluck softly. */
  chord?: readonly number[]
  /** Bass MIDI note for waltz downbeat. */
  bass?: number
  /** Light shaker sparkle on this beat. */
  sparkle?: boolean
}

const BPM = 112
const BEAT_SEC = 60 / BPM
// 8 bars of Happy Birthday (24 beats) + 4 bars of celebratory music-box turnaround (12 beats) = 36 beats.
const LOOP_BEATS = 36

const CHORD_F = [A3, C4, F4] as const
const CHORD_C7 = [G3, Bb3, E4] as const
const CHORD_F7 = [A3, C4, Eb4] as const
const CHORD_Bb = [Bb3, D4, F4] as const
const CHORD_Gm7 = [G3, Bb3, D4, F4] as const

/**
 * 3/4 arrangement starting with a 1-beat pickup rotated cleanly inside the 36-beat loop
 * so the melody opens right on "Hap-py birth-day to you" when triggered!
 */
const SCORE: readonly NoteEvent[] = [
  // Pickup (beat 0..1): "Hap-py"
  { beat: 0, len: 0.68, melody: C4, vel: 0.78 },
  { beat: 0.68, len: 0.32, melody: C4, vel: 0.72 },

  // Bar 1 (beats 1..4): "birth-day to" [F]
  { beat: 1, len: 0.95, melody: D4, vel: 0.9, bass: F3, chord: CHORD_F },
  { beat: 2, len: 0.95, melody: C4, vel: 0.84, chord: CHORD_F, sparkle: true },
  { beat: 3, len: 0.95, melody: F4, vel: 0.95, chord: CHORD_F, sparkle: true },

  // Bar 2 (beats 4..7): "you! | Hap-py" [C7]
  { beat: 4, len: 1.85, melody: E4, vel: 0.92, bass: C4 - 12, chord: CHORD_C7 },
  { beat: 5, len: 0.8, chord: CHORD_C7, sparkle: true },
  { beat: 6, len: 0.68, melody: C4, vel: 0.78, chord: CHORD_C7 },
  { beat: 6.68, len: 0.32, melody: C4, vel: 0.72 },

  // Bar 3 (beats 7..10): "birth-day to" [C7]
  { beat: 7, len: 0.95, melody: D4, vel: 0.9, bass: C4 - 12, chord: CHORD_C7 },
  { beat: 8, len: 0.95, melody: C4, vel: 0.84, chord: CHORD_C7, sparkle: true },
  { beat: 9, len: 0.95, melody: G4, vel: 0.98, chord: CHORD_C7, sparkle: true },

  // Bar 4 (beats 10..13): "you! | Hap-py" [F]
  { beat: 10, len: 1.85, melody: F4, vel: 0.95, bass: F3, chord: CHORD_F },
  { beat: 11, len: 0.8, chord: CHORD_F, sparkle: true },
  { beat: 12, len: 0.68, melody: C4, vel: 0.8, chord: CHORD_F },
  { beat: 12.68, len: 0.32, melody: C4, vel: 0.75 },

  // Bar 5 (beats 13..16): "birth-day dear" [F -> F7]
  { beat: 13, len: 0.95, melody: C5, vel: 1.0, bass: F3, chord: CHORD_F },
  { beat: 14, len: 0.95, melody: A4, vel: 0.92, chord: CHORD_F, sparkle: true },
  { beat: 15, len: 0.95, melody: F4, vel: 0.9, chord: CHORD_F7, sparkle: true },

  // Bar 6 (beats 16..19): "Aa-rav | Hap-py" [Bb]
  { beat: 16, len: 0.95, melody: E4, vel: 0.88, bass: Bb3 - 12, chord: CHORD_Bb },
  { beat: 17, len: 0.95, melody: D4, vel: 0.86, chord: CHORD_Bb, sparkle: true },
  { beat: 18, len: 0.68, melody: Bb4, vel: 0.85, chord: CHORD_Bb },
  { beat: 18.68, len: 0.32, melody: Bb4, vel: 0.78 },

  // Bar 7 (beats 19..22): "birth-day to" [F/C -> C7]
  { beat: 19, len: 0.95, melody: A4, vel: 0.96, bass: C4 - 12, chord: CHORD_F },
  { beat: 20, len: 0.95, melody: F4, vel: 0.88, chord: CHORD_F, sparkle: true },
  { beat: 21, len: 0.95, melody: G4, vel: 0.94, chord: CHORD_C7, sparkle: true },

  // Bar 8 (beats 22..25): "you!" + playful chime flourish [F]
  { beat: 22, len: 2.3, melody: F4, vel: 1.0, bass: F3, chord: CHORD_F },
  { beat: 23, len: 0.5, melody: A4, vel: 0.45, chord: CHORD_F, sparkle: true },
  { beat: 23.5, len: 0.5, melody: C5, vel: 0.5 },
  { beat: 24, len: 0.9, melody: F5, vel: 0.58, chord: CHORD_F, sparkle: true },

  // Interlude Bars 9-12 (beats 25..36): light celebratory music-box turnaround before looping
  // Bar 9 [Gm7]
  { beat: 25, len: 0.9, melody: G5, vel: 0.62, bass: G3, chord: CHORD_Gm7 },
  { beat: 26, len: 0.9, melody: F5, vel: 0.55, chord: CHORD_Gm7, sparkle: true },
  { beat: 27, len: 0.9, melody: D5, vel: 0.58, chord: CHORD_Gm7, sparkle: true },

  // Bar 10 [C7]
  { beat: 28, len: 0.9, melody: E5, vel: 0.64, bass: C4 - 12, chord: CHORD_C7 },
  { beat: 29, len: 0.9, melody: C5, vel: 0.55, chord: CHORD_C7, sparkle: true },
  { beat: 30, len: 0.9, melody: Bb4, vel: 0.54, chord: CHORD_C7, sparkle: true },

  // Bar 11 [F]
  { beat: 31, len: 1.4, melody: A4, vel: 0.64, bass: F3, chord: CHORD_F },
  { beat: 32.5, len: 0.45, melody: C5, vel: 0.54, chord: CHORD_F, sparkle: true },
  { beat: 33, len: 0.9, melody: F5, vel: 0.6, chord: CHORD_F, sparkle: true },

  // Bar 12 [C7 turnaround -> beat 36 wraps to beat 0 pickup]
  { beat: 34, len: 0.9, melody: E5, vel: 0.58, bass: C4 - 12, chord: CHORD_C7 },
  { beat: 35, len: 0.85, melody: D5, vel: 0.52, chord: CHORD_C7, sparkle: true },
]

class BirthdaySoundtrack {
  private ctx: AudioContext | null = null
  private musicBus: GainNode | null = null
  private sfxBus: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null

  private playing = false
  private muted = false
  private started = false
  private backgroundPaused = false

  private schedulerId = 0
  private nextLoopStart = 0
  private nextStep = 0
  private listeners = new Set<Listener>()

  subscribe(fn: Listener) {
    this.listeners.add(fn)
    fn(this.getSnapshot())
    return () => {
      this.listeners.delete(fn)
    }
  }

  getSnapshot(): AudioState {
    return { playing: this.playing, muted: this.muted, started: this.started }
  }

  private emit() {
    const snap = this.getSnapshot()
    this.listeners.forEach((fn) => fn(snap))
  }

  /** Must be called inside a synchronous user gesture on mobile browsers. */
  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null

    if (!this.ctx) {
      const ctx = new AudioCtx()
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -16
      comp.knee.value = 18
      comp.ratio.value = 4
      comp.attack.value = 0.005
      comp.release.value = 0.15

      const master = ctx.createGain()
      master.gain.value = 0.9

      const musicBus = ctx.createGain()
      musicBus.gain.value = this.muted ? 0 : 0.72

      const sfxBus = ctx.createGain()
      sfxBus.gain.value = this.muted ? 0 : 0.85

      musicBus.connect(comp)
      sfxBus.connect(comp)
      comp.connect(master)
      master.connect(ctx.destination)

      // Precompute short noise buffer for soft shaker sparkles.
      const len = Math.floor(ctx.sampleRate * 0.06)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 5)

      this.ctx = ctx
      this.musicBus = musicBus
      this.sfxBus = sfxBus
      this.noiseBuffer = buf
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  /** Starts music on the user's very first tap unless they explicitly muted first. */
  onFirstGesture() {
    if (this.started || this.muted) return
    this.startPlayback()
  }

  toggle() {
    if (!this.started) {
      this.muted = false
      this.startPlayback()
      return
    }
    this.muted = !this.muted
    const ctx = this.ensureContext()
    if (ctx && this.musicBus && this.sfxBus) {
      const now = ctx.currentTime
      this.musicBus.gain.cancelScheduledValues(now)
      this.musicBus.gain.setTargetAtTime(this.muted ? 0 : 0.72, now, 0.04)
      this.sfxBus.gain.cancelScheduledValues(now)
      this.sfxBus.gain.setTargetAtTime(this.muted ? 0 : 0.85, now, 0.03)
    }
    if (this.muted) {
      this.stopScheduler()
      this.playing = false
    } else {
      this.startScheduler()
      this.playing = true
      this.playTapSfx()
    }
    this.emit()
  }

  setBackgroundHidden(hidden: boolean) {
    if (!this.ctx) return
    if (hidden) {
      if (this.playing) {
        this.backgroundPaused = true
        this.stopScheduler()
        this.ctx.suspend().catch(() => {})
      }
    } else if (this.backgroundPaused) {
      this.backgroundPaused = false
      if (!this.muted && this.started) {
        this.ctx.resume().catch(() => {})
        this.startScheduler()
      }
    }
  }

  private startPlayback() {
    const ctx = this.ensureContext()
    if (!ctx) return
    this.started = true
    this.muted = false
    this.playing = true
    if (this.musicBus) this.musicBus.gain.setValueAtTime(0.72, ctx.currentTime)
    if (this.sfxBus) this.sfxBus.gain.setValueAtTime(0.85, ctx.currentTime)
    this.startScheduler()
    this.emit()
  }

  private startScheduler() {
    if (!this.ctx || this.schedulerId) return
    this.nextLoopStart = this.ctx.currentTime + 0.06
    this.nextStep = 0
    this.scheduleAhead()
    this.schedulerId = window.setInterval(() => this.scheduleAhead(), 75)
  }

  private stopScheduler() {
    if (this.schedulerId) {
      window.clearInterval(this.schedulerId)
      this.schedulerId = 0
    }
  }

  private scheduleAhead() {
    if (!this.ctx || !this.musicBus || this.muted) return
    const lookahead = this.ctx.currentTime + 0.24
    const loopSec = LOOP_BEATS * BEAT_SEC

    // Recover gracefully if the main thread stalled for >1 loop.
    if (this.nextLoopStart + loopSec < this.ctx.currentTime) {
      this.nextLoopStart = this.ctx.currentTime + 0.05
      this.nextStep = 0
    }

    while (true) {
      const ev = SCORE[this.nextStep]
      const time = this.nextLoopStart + ev.beat * BEAT_SEC
      if (time > lookahead) break

      const dur = ev.len * BEAT_SEC
      if (ev.melody !== undefined) this.playCelesta(time, hz(ev.melody), dur, (ev.vel ?? 0.85) * 0.24)
      if (ev.bass !== undefined) this.playBass(time, hz(ev.bass), BEAT_SEC * 0.9, 0.16)
      if (ev.chord) {
        for (const note of ev.chord) this.playChordVoice(time, hz(note), BEAT_SEC * 0.72, 0.045)
      }
      if (ev.sparkle) this.playSparkle(time)

      this.nextStep++
      if (this.nextStep >= SCORE.length) {
        this.nextStep = 0
        this.nextLoopStart += loopSec
      }
    }
  }

  /** Toy celesta / music-box voice: triangle fundamental + gentle octave bell overtone. */
  private playCelesta(time: number, freq: number, dur: number, gainPeak: number) {
    if (!this.ctx || !this.musicBus) return
    const ctx = this.ctx
    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const env = ctx.createGain()

    osc1.type = 'triangle'
    osc1.frequency.setValueAtTime(freq, time)

    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(freq * 2, time)

    const overtoneGain = ctx.createGain()
    overtoneGain.gain.setValueAtTime(0.22, time)
    overtoneGain.gain.exponentialRampToValueAtTime(0.01, time + Math.min(dur * 0.65, 0.22))

    const end = time + Math.max(0.18, dur + 0.16)
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.012)
    env.gain.exponentialRampToValueAtTime(gainPeak * 0.35, time + Math.max(0.06, dur * 0.55))
    env.gain.exponentialRampToValueAtTime(0.0001, end)

    osc1.connect(env)
    osc2.connect(overtoneGain)
    overtoneGain.connect(env)
    env.connect(this.musicBus)

    osc1.start(time)
    osc2.start(time)
    osc1.stop(end + 0.02)
    osc2.stop(end + 0.02)
  }

  private playChordVoice(time: number, freq: number, dur: number, gainPeak: number) {
    if (!this.ctx || !this.musicBus) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, time)

    const end = time + dur
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.014)
    env.gain.exponentialRampToValueAtTime(0.0001, end)

    osc.connect(env)
    env.connect(this.musicBus)
    osc.start(time)
    osc.stop(end + 0.02)
  }

  private playBass(time: number, freq: number, dur: number, gainPeak: number) {
    if (!this.ctx || !this.musicBus) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const env = ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, time)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(480, time)

    const end = time + dur
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.015)
    env.gain.exponentialRampToValueAtTime(0.0001, end)

    osc.connect(filter)
    filter.connect(env)
    env.connect(this.musicBus)
    osc.start(time)
    osc.stop(end + 0.02)
  }

  private playSparkle(time: number) {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(5200, time)
    bp.Q.value = 2.4

    const env = ctx.createGain()
    env.gain.setValueAtTime(0.024, time)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055)

    src.connect(bp)
    bp.connect(env)
    env.connect(this.musicBus)
    src.start(time)
    src.stop(time + 0.06)
  }

  /* ---------------- Party Sound Effects ---------------- */

  private sfxChime(notes: readonly number[], step = 0.06, peak = 0.16) {
    if (this.muted) return
    const ctx = this.ensureContext()
    if (!ctx || !this.sfxBus) return
    const t0 = ctx.currentTime + 0.01
    notes.forEach((midi, i) => {
      const t = t0 + i * step
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(hz(midi), t)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(peak, t + 0.01)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
      osc.connect(env)
      env.connect(this.sfxBus!)
      osc.start(t)
      osc.stop(t + 0.36)
    })
  }

  /** Gift-box pop + confetti sparkle arpeggio. */
  playPopSfx() {
    if (this.muted) return
    const ctx = this.ensureContext()
    if (!ctx || !this.sfxBus) return
    const t = ctx.currentTime

    // Cork pop sweep
    const pop = ctx.createOscillator()
    const popEnv = ctx.createGain()
    pop.type = 'sine'
    pop.frequency.setValueAtTime(210, t)
    pop.frequency.exponentialRampToValueAtTime(640, t + 0.085)
    popEnv.gain.setValueAtTime(0.001, t)
    popEnv.gain.linearRampToValueAtTime(0.28, t + 0.012)
    popEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.13)
    pop.connect(popEnv)
    popEnv.connect(this.sfxBus)
    pop.start(t)
    pop.stop(t + 0.14)

    // Celebratory upward sparkle
    this.sfxChime([F5, A5, C6, F6], 0.055, 0.15)
  }

  /** Gentle marimba tick when turning pages. */
  playSwipeSfx(forward = true) {
    if (this.muted) return
    const ctx = this.ensureContext()
    if (!ctx || !this.sfxBus) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(forward ? hz(C5) : hz(A4), t)
    osc.frequency.exponentialRampToValueAtTime(forward ? hz(F5) : hz(F4), t + 0.06)
    env.gain.setValueAtTime(0.001, t)
    env.gain.linearRampToValueAtTime(0.075, t + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    osc.connect(env)
    env.connect(this.sfxBus)
    osc.start(t)
    osc.stop(t + 0.1)
  }

  playTapSfx() {
    if (this.muted) return
    const ctx = this.ensureContext()
    if (!ctx || !this.sfxBus) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(hz(F5), t)
    env.gain.setValueAtTime(0.001, t)
    env.gain.linearRampToValueAtTime(0.07, t + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.07)
    osc.connect(env)
    env.connect(this.sfxBus)
    osc.start(t)
    osc.stop(t + 0.08)
  }

  playRsvpSfx(answer: 'yes' | 'no') {
    if (answer === 'yes') {
      this.sfxChime([F5, A5, C6, F6], 0.065, 0.18)
    } else {
      this.sfxChime([A4, F4], 0.11, 0.12)
    }
  }

  /** Playful rubbery boing + pentatonic bell note when tapping balloons or gifts. */
  playBoingSfx(variant = 0) {
    if (this.muted) return
    const ctx = this.ensureContext()
    if (!ctx || !this.sfxBus) return
    const t = ctx.currentTime
    const scale = [F5, G5, A5, C6, D5 + 12, F6]
    const targetMidi = scale[Math.abs(variant) % scale.length]
    const f = hz(targetMidi)

    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f * 0.62, t)
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.065)
    osc.frequency.exponentialRampToValueAtTime(f * 0.96, t + 0.22)

    env.gain.setValueAtTime(0.001, t)
    env.gain.linearRampToValueAtTime(0.16, t + 0.015)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)

    osc.connect(env)
    env.connect(this.sfxBus)
    osc.start(t)
    osc.stop(t + 0.28)
  }

  /** Candle blow-out puff or cheerful relight chime. */
  playCandleSfx(lit: boolean) {
    if (this.muted) return
    const ctx = this.ensureContext()
    if (!ctx || !this.sfxBus) return
    if (!lit && this.noiseBuffer) {
      const t = ctx.currentTime
      const src = ctx.createBufferSource()
      src.buffer = this.noiseBuffer
      const lp = ctx.createBiquadFilter()
      lp.type = 'bandpass'
      lp.frequency.setValueAtTime(1400, t)
      lp.Q.value = 1.1
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.16, t)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      src.connect(lp)
      lp.connect(env)
      env.connect(this.sfxBus)
      src.start(t)
      src.stop(t + 0.15)
      this.sfxChime([C6, A5, F5], 0.055, 0.13)
    } else {
      this.sfxChime([F5, A5, C6], 0.055, 0.14)
    }
  }

  /** Bright confetti-cannon fanfare chime. */
  playPartyHornSfx() {
    if (this.muted) return
    this.sfxChime([F5, A5, C6, F6], 0.045, 0.18)
  }

  dispose() {
    this.stopScheduler()
    if (this.ctx) {
      this.ctx.close().catch(() => {})
      this.ctx = null
      this.musicBus = null
      this.sfxBus = null
    }
  }
}

export const soundtrack = new BirthdaySoundtrack()
