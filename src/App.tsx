import { useState, useEffect, useRef, useCallback } from 'react'
import { invoke } from '@tauri-apps/api/core'
import characterImg from './newcharacter.png'
import SettingsPanel, { type SettingsData, DEFAULT_SETTINGS } from './SettingsPanel'
import { playJump, playGibberish, playFlip, playSilly } from './SoundEngine'

const WIN_W = 200
const WIN_H = 200
const DOCK_OFFSET = 80
const CHAR_SIZE = 96

type Behavior = 'walk' | 'jump' | 'dance' | 'flip' | 'silly' | 'hunting' | 'kidnapping' | 'sabotaging'
type Timer = ReturnType<typeof setTimeout>

function loadSettings(): SettingsData {
  try { const raw = localStorage.getItem('shimeji-settings'); if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } } catch {}
  return { ...DEFAULT_SETTINGS }
}

function App() {
  const [direction, setDirection] = useState(1)
  const [behavior, setBehavior] = useState<Behavior>('walk')
  const [message, setMessage] = useState('')
  const [showBubble, setShowBubble] = useState(false)
  const [settings, setSettings] = useState<SettingsData>(loadSettings)
  const [showSettings, setShowSettings] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)

  const requestRef = useRef<number>(0)
  const screenXRef = useRef(window.screen.width / 2)
  const directionRef = useRef(1)
  const behaviorRef = useRef<Behavior>('walk')
  const settingsRef = useRef(settings)
  const showBubbleRef = useRef(false)
  const menuOpenRef = useRef(false)
  const savedY = screen.height - WIN_H - DOCK_OFFSET

  const talkTimerRef = useRef<Timer | undefined>(undefined)
  const autoCheckTimerRef = useRef<Timer | undefined>(undefined)
  const huntTimerRef = useRef<Timer | undefined>(undefined)
  const kidnapTimerRef = useRef<Timer | undefined>(undefined)

  // Track mouse globally via mousemove (fallback when AppleScript fails)
  const globalMouseRef = useRef({ x: window.screen.width / 2, y: window.screen.height / 2 })

  useEffect(() => { behaviorRef.current = behavior }, [behavior])
  useEffect(() => { directionRef.current = direction }, [direction])
  useEffect(() => { settingsRef.current = settings }, [settings])
  useEffect(() => { showBubbleRef.current = showBubble }, [showBubble])
  useEffect(() => { localStorage.setItem('shimeji-settings', JSON.stringify(settings)) }, [settings])

  // Global mouse tracking via mousemove on window
  useEffect(() => {
    const onMove = (e: MouseEvent) => { globalMouseRef.current = { x: e.screenX, y: e.screenY } }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  // Window resize for settings
  useEffect(() => {
    if (showSettings) { invoke('resize_and_center', { width: 360, height: 500 }).catch(() => {}) }
    else { invoke('restore_bottom', { width: 200, height: 200 }).catch(() => {}) }
  }, [showSettings])

  const charSrc = settings.customCharacterDataUrl || settings.customCharacterUrl || characterImg

  // ── Animation loop ──
  useEffect(() => {
    let frame = 0
    const tick = () => {
      frame++
      if (behaviorRef.current === 'walk' && !menuOpenRef.current) {
        const speed = settingsRef.current.walkSpeed
        let x = screenXRef.current + directionRef.current * speed
        const maxX = screen.width - CHAR_SIZE / 2
        const minX = CHAR_SIZE / 2
        if (x >= maxX) { x = maxX; directionRef.current = -1; setDirection(-1) }
        else if (x <= minX) { x = minX; directionRef.current = 1; setDirection(1) }
        screenXRef.current = x
      }
      // debug: log every 120 frames (~2s)
      if (frame % 120 === 0) console.log('[shimeji] tick', frame, 'behavior', behaviorRef.current, 'x', Math.round(screenXRef.current))
      requestRef.current = requestAnimationFrame(tick)
    }
    console.log('[shimeji] animation loop mounted')
    requestRef.current = requestAnimationFrame(tick)
    return () => { console.log('[shimeji] animation loop unmounted'); cancelAnimationFrame(requestRef.current) }
  }, [])

  // ── Window movement ──
  useEffect(() => {
    let running = true
    const update = () => {
      if (!running) return
      if (!showSettings) {
        const y = behaviorRef.current === 'hunting' || behaviorRef.current === 'kidnapping'
          ? Math.round(huntYRef.current - WIN_H / 2)
          : Math.round(savedY)
        invoke('move_window', {
          x: Math.round(screenXRef.current - WIN_W / 2),
          y,
        }).catch(() => {})
      }
      setTimeout(update, 33)
    }
    update()
    return () => { running = false }
  }, [showSettings])

  // ── Left-click: dance ──
  const handleClick = () => {
    if (showSettings || contextMenu || menuOpenRef.current) return
    const b = behavior
    if (b === 'dance' || b === 'silly' || b === 'hunting' || b === 'kidnapping' || b === 'sabotaging') return
    const phrase = settings.dialogues[Math.floor(Math.random() * settings.dialogues.length)]
    if (settings.soundEnabled) playGibberish()
    setMessage(phrase)
    setShowBubble(true)
    showBubbleRef.current = true
    behaviorRef.current = 'dance'; setBehavior('dance')
    setTimeout(() => { setShowBubble(false); showBubbleRef.current = false; behaviorRef.current = 'walk'; setBehavior('walk') }, 3000)
  }

  // ── Right-click: context menu ──
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation()
    if (showSettings || contextMenu) return
    menuOpenRef.current = true
    setContextMenu({ x: e.clientX, y: e.clientY })
  }
  const closeContextMenu = () => { setContextMenu(null); menuOpenRef.current = false }

  // ── Hunt & Kidnap ──
  const huntTargetRef = useRef({ mx: 0, my: 0 })
  const huntYRef = useRef(savedY)

  const startHunt = useCallback(async () => {
    if (behaviorRef.current !== 'walk') return
    behaviorRef.current = 'hunting'
    setBehavior('hunting')
    setMessage('I see you!')
    setShowBubble(true)
    showBubbleRef.current = true
    huntYRef.current = savedY
    const tick = async () => {
      if (behaviorRef.current !== 'hunting') { setShowBubble(false); showBubbleRef.current = false; return }
      let mx: number, my: number
      try {
        const pos = await invoke<[number, number]>('get_mouse_pos')
        mx = pos[0]; my = pos[1]
      } catch {
        mx = globalMouseRef.current.x; my = globalMouseRef.current.y
      }
      huntTargetRef.current = { mx, my }

      const cx = screenXRef.current; const cy = huntYRef.current
      const dx = mx - cx; const dy = my - cy
      const dist = Math.sqrt(dx * dx + dy * dy)

      // Kidnap condition: close enough horizontally AND vertically
      if (Math.abs(dx) < 90 && Math.abs(dy) < 100) {
        setShowBubble(false); showBubbleRef.current = false
        setMessage('Gotcha!')
        setShowBubble(true)
        behaviorRef.current = 'kidnapping'
        setBehavior('kidnapping')
        const start = performance.now()
        const ktick = async () => {
          if (performance.now() - start > 2500) { setShowBubble(false); showBubbleRef.current = false; behaviorRef.current = 'walk'; setBehavior('walk'); return }
          invoke('set_mouse_pos', { x: cx, y: cy }).catch(() => {})
          kidnapTimerRef.current = window.setTimeout(ktick, 40)
        }
        ktick()
        return
      }

      // Move toward mouse in both X and Y
      const step = Math.max(4, dist * 0.1)
      const tx = cx + (dx / dist) * step
      const ty = cy + (dy / dist) * step
      screenXRef.current = Math.max(CHAR_SIZE / 2, Math.min(screen.width - CHAR_SIZE / 2, tx))
      huntYRef.current = Math.max(WIN_H / 2, Math.min(screen.height - WIN_H / 2, ty))
      setDirection(tx > cx ? 1 : -1)
      huntTimerRef.current = setTimeout(tick, 50)
    }
    tick()
  }, [])

  // ── Sabotage ──
  const startSabotage = useCallback(async () => {
    if (behaviorRef.current !== 'walk') return
    behaviorRef.current = 'sabotaging'
    setBehavior('sabotaging')
    setMessage('Watch this!')
    setShowBubble(true)
    showBubbleRef.current = true
    try {
      const info = await invoke<string>('get_active_window_info')
      if (info === 'none' || info === 'error') {
        setMessage('No window to mess with...')
        setTimeout(() => { setShowBubble(false); showBubbleRef.current = false; behaviorRef.current = 'walk'; setBehavior('walk') }, 1500)
        return
      }
      const [_appName, coords] = info.split('|')
      const [wx, _wy, _ww] = coords.split(',').map(Number)
      const tx = wx + 25
      screenXRef.current = Math.max(CHAR_SIZE / 2, Math.min(screen.width - CHAR_SIZE / 2, tx))
      setDirection(tx > screenXRef.current ? 1 : -1)
      await new Promise((r) => window.setTimeout(r, 1200))
      setMessage('Ha!')
      await invoke('shove_active_window')
      setShowBubble(false); showBubbleRef.current = false
      behaviorRef.current = 'walk'; setBehavior('walk')
    } catch {
      setMessage('Oops, failed!')
      setTimeout(() => { setShowBubble(false); showBubbleRef.current = false; behaviorRef.current = 'walk'; setBehavior('walk') }, 1500)
    }
  }, [])

  // ── Auto disruptor checker ──
  useEffect(() => {
    const run = () => {
      if (menuOpenRef.current || showBubbleRef.current) { autoCheckTimerRef.current = window.setTimeout(run, 3000); return }
      const s = settingsRef.current; const b = behaviorRef.current
      if (b !== 'walk') { autoCheckTimerRef.current = window.setTimeout(run, 3000); return }
      const roll = Math.random() * 100
      let acc = 0
      if (s.sabotageEnabled && roll < (acc += s.sabotageChance)) { startSabotage(); autoCheckTimerRef.current = window.setTimeout(run, 10000); return }
      if (s.huntEnabled && roll < (acc += s.huntChance)) { startHunt(); autoCheckTimerRef.current = window.setTimeout(run, 10000); return }
      if (s.sillyEnabled && roll < (acc += s.sillyChance)) { startSilly(); autoCheckTimerRef.current = window.setTimeout(run, 8000); return }
      if (s.flipEnabled && roll < (acc += s.flipChance)) { triggerFlip(); autoCheckTimerRef.current = window.setTimeout(run, 3000); return }
      if (s.jumpEnabled && roll < (acc += s.jumpChance)) { triggerJump(); autoCheckTimerRef.current = window.setTimeout(run, 3000); return }
      autoCheckTimerRef.current = window.setTimeout(run, 2000 + Math.random() * 3000)
    }
    console.log('[shimeji] auto-checker started')
    autoCheckTimerRef.current = window.setTimeout(run, 6000)
    return () => { console.log('[shimeji] auto-checker unmounted'); if (autoCheckTimerRef.current) clearTimeout(autoCheckTimerRef.current) }
  }, [startHunt, startSabotage])

  const startSilly = useCallback(() => {
    if (settingsRef.current.soundEnabled) playSilly()
    behaviorRef.current = 'silly'; setBehavior('silly')
    const positions = [
      { x: screen.width - WIN_W - 20, y: 0 }, { x: screen.width - WIN_W - 20, y: savedY },
      { x: 20, y: savedY }, { x: 20, y: 0 },
      { x: screen.width / 2 - WIN_W / 2, y: screen.height / 2 - WIN_H / 2 },
      { x: screen.width - WIN_W - 40, y: screen.height / 2 - WIN_H - 80 },
      { x: 40, y: screen.height / 2 - WIN_H - 80 },
      { x: screen.width / 2 - WIN_W / 2, y: savedY },
    ]
    let i = 0
    const step = () => {
      if (i >= positions.length) { screenXRef.current = screen.width / 2; behaviorRef.current = 'walk'; setBehavior('walk'); return }
      invoke('move_window', { x: Math.round(positions[i].x), y: Math.round(positions[i].y) }).catch(() => {})
      i++; setTimeout(step, 400 + Math.random() * 300)
    }
    step()
  }, [])

  const triggerJump = useCallback(() => { if (settingsRef.current.soundEnabled) playJump(); behaviorRef.current = 'jump'; setBehavior('jump'); setTimeout(() => { behaviorRef.current = 'walk'; setBehavior('walk') }, 700) }, [])
  const triggerFlip = useCallback(() => { if (settingsRef.current.soundEnabled) playFlip(); behaviorRef.current = 'flip'; setBehavior('flip'); setTimeout(() => { behaviorRef.current = 'walk'; setBehavior('walk') }, 800) }, [])

  // ── Random talking ──
  useEffect(() => {
    const schedule = () => {
      const s = settingsRef.current
      if (!s.randomTalkEnabled || s.dialogues.length === 0) return
      talkTimerRef.current = window.setTimeout(() => {
        if (showBubbleRef.current || menuOpenRef.current || behaviorRef.current !== 'walk') { talkTimerRef.current = schedule() as any; return }
        if (Math.random() * 100 > s.talkChance) { talkTimerRef.current = schedule() as any; return }
        if (s.soundEnabled) playGibberish()
        const phrase = s.dialogues[Math.floor(Math.random() * s.dialogues.length)]
        setMessage(phrase)
        setShowBubble(true)
        showBubbleRef.current = true
        window.setTimeout(() => { setShowBubble(false); showBubbleRef.current = false; talkTimerRef.current = schedule() as any }, 3000)
      }, s.talkIntervalSec * 1000)
    }
    talkTimerRef.current = schedule() as any
    return () => { if (talkTimerRef.current) clearTimeout(talkTimerRef.current) }
  }, [])

  useEffect(() => {
    if (talkTimerRef.current) clearTimeout(talkTimerRef.current)
    const s = settings
    if (!s.randomTalkEnabled || s.dialogues.length === 0) return
    const schedule = () => {
      talkTimerRef.current = window.setTimeout(() => {
        if (showBubbleRef.current || menuOpenRef.current || behaviorRef.current !== 'walk') { talkTimerRef.current = schedule() as any; return }
        if (Math.random() * 100 > s.talkChance) { talkTimerRef.current = schedule() as any; return }
        if (s.soundEnabled) playGibberish()
        const phrase = s.dialogues[Math.floor(Math.random() * s.dialogues.length)]
        setMessage(phrase)
        setShowBubble(true)
        showBubbleRef.current = true
        window.setTimeout(() => { setShowBubble(false); showBubbleRef.current = false; talkTimerRef.current = schedule() as any }, 3000)
      }, s.talkIntervalSec * 1000)
    }
    talkTimerRef.current = schedule() as any
    return () => { if (talkTimerRef.current) clearTimeout(talkTimerRef.current) }
  }, [settings.randomTalkEnabled, settings.talkIntervalSec, settings.talkChance, settings.dialogues, settings.soundEnabled])

  // ── Animation class ──
  const containerAnimClass = () => {
    switch (behavior) {
      case 'walk': return 'animate-walk'
      case 'jump': return 'animate-jump'
      case 'dance': return 'animate-dance'
      case 'flip': return 'animate-flip'
      case 'silly': return 'animate-silly'
      case 'hunting': case 'kidnapping': return 'animate-hunt'
      case 'sabotaging': return 'animate-sabotage'
      default: return 'animate-walk'
    }
  }

  return (
    <div className="relative w-full h-full select-none" style={{ background: 'transparent', overflow: 'visible' }}>
      {showSettings && <SettingsPanel settings={settings} onSave={setSettings} onClose={() => setShowSettings(false)} />}

      {/* Speech bubble */}
      {showBubble && !showSettings && (
        <div className="absolute left-1/2 pointer-events-none z-10" style={{ bottom: CHAR_SIZE + 8, transform: 'translateX(-50%)' }}>
          <div className="bg-white text-gray-800 px-3 py-1.5 rounded-2xl text-sm font-bold shadow-lg whitespace-nowrap relative" style={{ animation: 'bubbleBounce 0.6s ease infinite' }}>
            {message}
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white rotate-45" />
          </div>
        </div>
      )}

      {/* Character */}
      {!showSettings && (
        <div
          className={`absolute bottom-0 left-1/2 -translate-x-1/2 cursor-pointer ${containerAnimClass()}`}
          onClick={handleClick}
          onContextMenu={handleContextMenu}
        >
          <img src={charSrc} alt="Character" className="w-24 h-24 object-contain pointer-events-none" draggable={false}
            style={{ transform: `scaleX(${direction})` }} />
        </div>
      )}

      {/* Context menu */}
      {contextMenu && (
        <>
          <div className="fixed inset-0 z-50" onClick={closeContextMenu} />
          <div className="fixed z-[60] bg-black/90 backdrop-blur-md text-white rounded-xl py-1.5 shadow-2xl border border-white/10 text-sm min-w-[150px]"
            style={{ left: Math.min(contextMenu.x, window.innerWidth - 170), top: Math.min(contextMenu.y, window.innerHeight - 110) }}>
            <button onClick={() => { closeContextMenu(); setShowSettings(true) }} className="w-full text-left px-4 py-2 hover:bg-white/10 transition cursor-pointer flex items-center gap-2"><span>⚙️</span> Settings</button>
            <button onClick={() => { closeContextMenu(); invoke('quit_app').catch(() => {}) }} className="w-full text-left px-4 py-2 hover:bg-white/10 transition cursor-pointer flex items-center gap-2"><span>❌</span> Quit</button>
          </div>
        </>
      )}

      <style>{`
        @keyframes bubbleBounce { 0%,100% { transform:translateY(0) } 50% { transform:translateY(-6px) } }
        @keyframes walkBob      { 0%,100% { transform:translateY(0) } 50% { transform:translateY(-4px) } }
        @keyframes jumpAnim     { 0% { transform:translateY(0) scale(1) } 20% { transform:translateY(-50px) scale(1.05) } 35% { transform:translateY(-50px) scale(1) } 55% { transform:translateY(0) scale(.95) } 70% { transform:translateY(-12px) scale(1) } 85% { transform:translateY(0) scale(.98) } 100% { transform:translateY(0) scale(1) } }
        @keyframes danceAnim    { 0% { transform:translateY(0) rotate(0deg) scale(1) } 15% { transform:translateY(-30px) rotate(-8deg) scale(1.1) } 30% { transform:translateY(-20px) rotate(0deg) scale(1) } 45% { transform:translateY(-35px) rotate(8deg) scale(1.1) } 60% { transform:translateY(-15px) rotate(0deg) scale(1) } 75% { transform:translateY(-25px) rotate(-5deg) scale(1.05) } 100% { transform:translateY(0) rotate(0deg) scale(1) } }
        @keyframes flipAnim     { 0% { transform:translateY(0) rotateX(0deg) } 20% { transform:translateY(-50px) rotateX(90deg) } 40% { transform:translateY(-60px) rotateX(180deg) } 60% { transform:translateY(-40px) rotateX(270deg) } 80% { transform:translateY(-10px) rotateX(320deg) } 100% { transform:translateY(0) rotateX(360deg) } }
        @keyframes sillyAnim    { 0% { transform:scale(1) rotate(0deg) } 30% { transform:scale(1.2) rotate(5deg) } 60% { transform:scale(0.9) rotate(-5deg) } 100% { transform:scale(1) rotate(0deg) } }
        @keyframes huntAnim     { 0% { transform:scale(1) } 50% { transform:scale(1.1, 0.9) } 100% { transform:scale(1) } }
        @keyframes sabotageAnim { 0%,100% { transform:scale(1) } 25% { transform:scale(1.1) rotate(-3deg) } 75% { transform:scale(1.1) rotate(3deg) } }
        .animate-walk     { animation: walkBob 0.45s ease-in-out infinite }
        .animate-jump     { animation: jumpAnim 0.7s ease-in-out }
        .animate-dance    { animation: danceAnim 0.7s ease-in-out infinite }
        .animate-flip     { animation: flipAnim 0.8s ease-in-out }
        .animate-silly    { animation: sillyAnim 0.4s ease-in-out infinite }
        .animate-hunt     { animation: huntAnim 0.15s ease-in-out infinite }
        .animate-sabotage { animation: sabotageAnim 0.3s ease-in-out infinite }
      `}</style>
    </div>
  )
}

export default App
