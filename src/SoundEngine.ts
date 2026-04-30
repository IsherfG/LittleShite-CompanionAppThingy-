let audioCtx: AudioContext | null = null

function ctx(): AudioContext {
  if (!audioCtx) audioCtx = new AudioContext()
  return audioCtx
}

export function playJump() {
  const c = ctx()
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.connect(gain)
  gain.connect(c.destination)
  osc.type = 'sine'
  const t = c.currentTime
  osc.frequency.setValueAtTime(350, t)
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.08)
  osc.frequency.exponentialRampToValueAtTime(280, t + 0.18)
  osc.frequency.exponentialRampToValueAtTime(400, t + 0.22)
  gain.gain.setValueAtTime(0.25, t)
  gain.gain.exponentialRampToValueAtTime(0.01, t + 0.28)
  osc.start(t)
  osc.stop(t + 0.3)
}

export function playGibberish() {
  const c = ctx()
  const notes = [261, 329, 392, 523, 440, 349, 294, 330, 370, 415, 466, 554]
  const baseLength = 0.06
  const count = 5 + Math.floor(Math.random() * 7)
  let t = c.currentTime
  for (let i = 0; i < count; i++) {
    const osc = c.createOscillator()
    const gain = c.createGain()
    const filter = c.createBiquadFilter()
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(c.destination)
    osc.type = i % 3 === 0 ? 'triangle' : i % 3 === 1 ? 'sine' : 'square'
    const freq = notes[Math.floor(Math.random() * notes.length)]
    osc.frequency.setValueAtTime(freq * (0.9 + Math.random() * 0.2), t)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(800 + Math.random() * 1200, t)
    const dur = baseLength * (0.5 + Math.random())
    gain.gain.setValueAtTime(0.1, t)
    gain.gain.setValueAtTime(0.1, t + dur * 0.5)
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
    osc.start(t)
    osc.stop(t + dur)
    t += dur * (0.5 + Math.random() * 0.3)
  }
}

export function playFlip() {
  const c = ctx()
  const bufferSize = Math.floor(c.sampleRate * 0.45)
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2)
  }
  const source = c.createBufferSource()
  source.buffer = buffer
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.5
  const t = c.currentTime
  filter.frequency.setValueAtTime(150, t)
  filter.frequency.exponentialRampToValueAtTime(2500, t + 0.2)
  filter.frequency.exponentialRampToValueAtTime(400, t + 0.4)
  const gain = c.createGain()
  gain.gain.setValueAtTime(0.2, t)
  gain.gain.exponentialRampToValueAtTime(0.01, t + 0.45)
  source.connect(filter)
  filter.connect(gain)
  gain.connect(c.destination)
  source.start(t)
  source.stop(t + 0.45)
}

export function playSilly() {
  const c = ctx()
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.connect(gain)
  gain.connect(c.destination)
  osc.type = 'sawtooth'
  const t = c.currentTime
  const steps = [
    [800, 0], [700, 0.1], [500, 0.2], [300, 0.3],
    [200, 0.4], [900, 0.5], [600, 0.6], [150, 0.8],
  ]
  steps.forEach(([freq, delay]) => {
    osc.frequency.setValueAtTime(freq, t + delay)
  })
  osc.frequency.setValueAtTime(400, t + 0.9)
  gain.gain.setValueAtTime(0.15, t)
  gain.gain.setValueAtTime(0.15, t + 0.7)
  gain.gain.exponentialRampToValueAtTime(0.01, t + 1.0)
  osc.start(t)
  osc.stop(t + 1.1)
}

export function playClick() {
  const c = ctx()
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.connect(gain)
  gain.connect(c.destination)
  osc.type = 'sine'
  const t = c.currentTime
  osc.frequency.setValueAtTime(600, t)
  osc.frequency.exponentialRampToValueAtTime(300, t + 0.05)
  gain.gain.setValueAtTime(0.15, t)
  gain.gain.exponentialRampToValueAtTime(0.01, t + 0.08)
  osc.start(t)
  osc.stop(t + 0.1)
}
