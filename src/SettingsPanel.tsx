import { useState, useRef } from 'react'

export interface SettingsData {
  customCharacterUrl: string
  customCharacterDataUrl: string
  randomTalkEnabled: boolean
  talkChance: number
  talkIntervalSec: number
  dialogues: string[]
  walkSpeed: number
  jumpEnabled: boolean; jumpChance: number
  flipEnabled: boolean; flipChance: number
  sillyEnabled: boolean; sillyChance: number
  huntEnabled: boolean; huntChance: number
  sabotageEnabled: boolean; sabotageChance: number
  soundEnabled: boolean
}

export const DEFAULT_SETTINGS: SettingsData = {
  customCharacterUrl: '', customCharacterDataUrl: '',
  randomTalkEnabled: true, talkChance: 30, talkIntervalSec: 20,
  dialogues: ["Hey!", "I'm busy!", "Nice code!", "Debugging...", "What's up?", "Keep typing!", "Coffee break?", "You got this!", "Don't give up!", "Hello there!"],
  walkSpeed: 2,
  jumpEnabled: true, jumpChance: 15,
  flipEnabled: true, flipChance: 8,
  sillyEnabled: true, sillyChance: 3,
  huntEnabled: true, huntChance: 25,
  sabotageEnabled: true, sabotageChance: 20,
  soundEnabled: true,
}

type Tab = 'char' | 'talk' | 'behav' | 'disrupt' | 'sound'

interface Props { settings: SettingsData; onSave: (s: SettingsData) => void; onClose: () => void }

function downscaleImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const maxDim = 256
      let w = img.width, h = img.height
      if (w > h && w > maxDim) { h = (h / w) * maxDim; w = maxDim }
      else if (h > maxDim) { w = (w / h) * maxDim; h = maxDim }
      canvas.width = w; canvas.height = h
      canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = URL.createObjectURL(file)
  })
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)} className={`w-9 h-5 rounded-full transition shrink-0 cursor-pointer ${on ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]' : 'bg-white/20'}`}>
      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition ${on ? 'left-[18px]' : 'left-0.5'}`} />
    </button>
  )
}

function Slider({ value, min, max, step, label, onChange }: { value: number; min: number; max: number; step: number; label: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3 text-xs">
      <span className="text-white/50 w-16 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-emerald-400 h-1" />
      <span className="text-emerald-300 w-10 text-right tabular-nums font-mono text-[11px]">{value}{max <= 100 ? '%' : ''}</span>
    </label>
  )
}

function BehaviorToggle({ label, enabled, chance, onToggle, onChance }: {
  label: string; enabled: boolean; chance: number; onToggle: (v: boolean) => void; onChance: (v: number) => void
}) {
  return (
    <div className="space-y-2 border border-white/10 rounded-lg p-3 bg-white/[0.03] hover:bg-white/[0.06] transition">
      <div className="flex items-center justify-between">
        <span className="text-white/80 text-xs font-medium">{label}</span>
        <Toggle on={enabled} onChange={onToggle} />
      </div>
      <Slider label="Chance" value={chance} min={1} max={100} step={1} onChange={onChance} />
    </div>
  )
}

export default function SettingsPanel({ settings, onSave, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('char')
  const [draft, setDraft] = useState<SettingsData>({ ...settings })
  const [newDialogue, setNewDialogue] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const save = () => { onSave(draft); onClose() }

  const addDialogue = () => {
    const t = newDialogue.trim()
    if (t && !draft.dialogues.includes(t)) { setDraft((d) => ({ ...d, dialogues: [...d.dialogues, t] })); setNewDialogue('') }
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (!file || !file.type.startsWith('image/')) return
    try { const dataUrl = await downscaleImage(file); setDraft((d) => ({ ...d, customCharacterDataUrl: dataUrl, customCharacterUrl: '' })) } catch {}
  }

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    try { const dataUrl = await downscaleImage(file); setDraft((d) => ({ ...d, customCharacterDataUrl: dataUrl, customCharacterUrl: '' })) } catch {}
  }

  const charSrc = draft.customCharacterDataUrl || draft.customCharacterUrl || undefined
  const tabs: { key: Tab; label: string }[] = [
    { key: 'char', label: 'Char' }, { key: 'talk', label: 'Talk' }, { key: 'behav', label: 'Behavior' }, { key: 'disrupt', label: 'Disrupt' }, { key: 'sound', label: 'Sound' },
  ]

  return (
    <div className="absolute inset-0 bg-black/90 backdrop-blur-xl z-50 flex flex-col text-white" style={{ borderRadius: '16px', overflow: 'hidden' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10" style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(0,0,0,0))' }}>
        <div className="flex items-center gap-2">
          <span className="text-emerald-400 text-lg">◆</span>
          <span className="text-sm font-bold tracking-widest uppercase">Configure</span>
        </div>
        <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 hover:rotate-90 transition-all duration-300 cursor-pointer text-white/60 hover:text-white">✕</button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 px-4 py-2.5 border-b border-white/5">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-3.5 py-1.5 text-xs rounded-full transition-all duration-200 cursor-pointer font-medium ${
              tab === t.key ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/30' : 'text-white/40 hover:text-white/80 hover:bg-white/5'
            }`}>{t.label}</button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 text-xs">
        {tab === 'char' && (
          <>
            <div onDragOver={(e) => { e.preventDefault(); setDragOver(true) }} onDragLeave={() => setDragOver(false)} onDrop={handleDrop} onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all duration-200 ${
                dragOver ? 'border-emerald-400 bg-emerald-400/10 scale-[1.02]' : 'border-white/15 hover:border-white/30'
              }`}
            >
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFilePick} className="hidden" />
              {charSrc ? (
                <img src={charSrc} alt="Preview" className="w-24 h-24 object-contain mx-auto rounded-lg" />
              ) : (
                <div className="text-white/30">
                  <div className="text-3xl mb-2">📁</div>
                  <div className="font-medium">Drop image or click</div>
                  <div className="text-[10px] mt-1 opacity-60">Auto‑scales to fit</div>
                </div>
              )}
            </div>
            <label className="block space-y-1.5">
              <span className="text-white/40 text-[11px] uppercase tracking-wider font-medium">Or paste URL</span>
              <input type="text" value={draft.customCharacterUrl}
                onChange={(e) => setDraft((d) => ({ ...d, customCharacterUrl: e.target.value, customCharacterDataUrl: '' }))}
                placeholder="https://example.com/char.png"
                className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 outline-none focus:border-emerald-400/50 focus:bg-white/[0.14] transition-all text-white placeholder-white/20"
              />
            </label>
            <button onClick={() => setDraft((d) => ({ ...d, customCharacterDataUrl: '', customCharacterUrl: '' }))}
              className="w-full py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition-all text-white/50 hover:text-white/80 cursor-pointer text-xs font-medium">Reset to default</button>
          </>
        )}

        {tab === 'talk' && (
          <>
            <div className="flex items-center justify-between py-1">
              <span className="text-white/70 text-xs font-medium">Random talking</span>
              <Toggle on={draft.randomTalkEnabled} onChange={(v) => setDraft((d) => ({ ...d, randomTalkEnabled: v }))} />
            </div>
            <Slider label="Chance" value={draft.talkChance} min={5} max={100} step={5} onChange={(v) => setDraft((d) => ({ ...d, talkChance: v }))} />
            <Slider label="Interval" value={draft.talkIntervalSec} min={5} max={120} step={5} onChange={(v) => setDraft((d) => ({ ...d, talkIntervalSec: v }))} />
            <div className="space-y-2 pt-1">
              <div className="flex gap-2">
                <input type="text" value={newDialogue} onChange={(e) => setNewDialogue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addDialogue()}
                  placeholder="Add phrase..." className="flex-1 bg-white/10 border border-white/15 rounded-xl px-3 py-2 outline-none focus:border-emerald-400/50 transition text-white placeholder-white/20" />
                <button onClick={addDialogue} className="px-3 py-2 rounded-xl bg-white/10 hover:bg-emerald-500/30 transition cursor-pointer font-bold text-emerald-400">+</button>
              </div>
              <div className="space-y-1 max-h-[120px] overflow-y-auto">
                {draft.dialogues.map((d, i) => (
                  <div key={i} className="flex items-center justify-between bg-white/5 rounded-xl px-3 py-2 group hover:bg-white/[0.08] transition">
                    <span className="truncate flex-1 mr-2 text-[11px]">{d}</span>
                    <button onClick={() => setDraft((d) => ({ ...d, dialogues: d.dialogues.filter((_, idx) => idx !== i) }))} className="text-white/20 hover:text-red-400 transition cursor-pointer shrink-0">✕</button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'behav' && (
          <>
            <Slider label="Walk speed" value={draft.walkSpeed} min={0.5} max={5} step={0.5} onChange={(v) => setDraft((d) => ({ ...d, walkSpeed: v }))} />
            <BehaviorToggle label="Jump" enabled={draft.jumpEnabled} chance={draft.jumpChance} onToggle={(v) => setDraft((d) => ({ ...d, jumpEnabled: v }))} onChance={(v) => setDraft((d) => ({ ...d, jumpChance: v }))} />
            <BehaviorToggle label="Flip" enabled={draft.flipEnabled} chance={draft.flipChance} onToggle={(v) => setDraft((d) => ({ ...d, flipEnabled: v }))} onChance={(v) => setDraft((d) => ({ ...d, flipChance: v }))} />
            <BehaviorToggle label="Silly" enabled={draft.sillyEnabled} chance={draft.sillyChance} onToggle={(v) => setDraft((d) => ({ ...d, sillyEnabled: v }))} onChance={(v) => setDraft((d) => ({ ...d, sillyChance: v }))} />
          </>
        )}

        {tab === 'disrupt' && (
          <>
            <BehaviorToggle label="Cursor Hunt" enabled={draft.huntEnabled} chance={draft.huntChance} onToggle={(v) => setDraft((d) => ({ ...d, huntEnabled: v }))} onChance={(v) => setDraft((d) => ({ ...d, huntChance: v }))} />
            <BehaviorToggle label="Window Sabotage" enabled={draft.sabotageEnabled} chance={draft.sabotageChance} onToggle={(v) => setDraft((d) => ({ ...d, sabotageEnabled: v }))} onChance={(v) => setDraft((d) => ({ ...d, sabotageChance: v }))} />
            <div className="text-white/20 text-[10px] leading-relaxed pt-2 italic">
              Requires Accessibility permission (System Settings → Privacy → Accessibility)
            </div>
          </>
        )}

        {tab === 'sound' && (
          <>
            <div className="flex items-center justify-between py-1">
              <span className="text-white/70 text-xs font-medium">Sound effects</span>
              <Toggle on={draft.soundEnabled} onChange={(v) => setDraft((d) => ({ ...d, soundEnabled: v }))} />
            </div>
            <div className="space-y-1.5 pt-2">
              {[['🤸','Jump','Boing'],['💬','Talk','Gibberish'],['🔄','Flip','Whoosh'],['🎪','Silly','Slide whistle']].map(([icon, name, desc]) => (
                <div key={name} className="flex items-center gap-3 bg-white/[0.04] rounded-xl px-3 py-2.5 border border-white/5">
                  <span className="text-base">{icon}</span>
                  <div><div className="text-white/70 text-[11px] font-medium">{name}</div><div className="text-white/20 text-[10px]">{desc}</div></div>
                </div>
              ))}
            </div>
            <div className="text-white/20 text-[10px] leading-relaxed pt-1">Web Audio API — no downloads.</div>
          </>
        )}
      </div>

      <div className="flex gap-2 px-4 py-3 border-t border-white/10 bg-black/40">
        <button onClick={onClose} className="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 transition-all text-sm cursor-pointer text-white/60 font-medium">Cancel</button>
        <button onClick={save} className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition-all cursor-pointer shadow-lg shadow-emerald-500/20">Save</button>
      </div>
    </div>
  )
}
