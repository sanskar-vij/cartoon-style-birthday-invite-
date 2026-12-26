import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { soundtrack, type AudioState } from './audio/soundtrack'
import { EVENT, replyText } from './config'
import { PAGE_COUNT, stageMetrics, type Motion, type Rsvp } from './layout'
import { World } from './three/World'
import { ChevronLeft, ChevronRight, MusicMutedIcon, MusicNoteIcon, SparkleIcon } from './ui/bits'
import { CelebratePage, DetailsPage, InvitePage, RsvpPage } from './ui/Pages'

const GL = {
  antialias: true,
  powerPreference: 'high-performance' as const,
  toneMapping: THREE.NeutralToneMapping,
}
const CAMERA = { fov: 42, near: 0.5, far: 460, position: [0, 3, 13] as [number, number, number] }
const STORE_KEY = 'party-invite-rsvp'
const LABELS = ['Invitation', 'Celebration', 'Party details', 'RSVP']
const PAGES = Array.from({ length: PAGE_COUNT }, (_, i) => i)

function readRsvp(): Rsvp {
  try {
    const saved = localStorage.getItem(STORE_KEY)
    return saved === 'yes' || saved === 'no' ? saved : null
  } catch {
    return null
  }
}

/** If WebGL is unavailable the invite still works: sky backdrop + all four pages. */
class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function App() {
  const [page, setPage] = useState(0)
  const [opened, setOpened] = useState(false)
  const [rsvp, setRsvp] = useState<Rsvp>(readRsvp)
  const [copied, setCopied] = useState(false)
  const [burstTick, setBurstTick] = useState(0)
  const [ready, setReady] = useState(false)
  const [tabVisible, setTabVisible] = useState(() => (typeof document === 'undefined' ? true : !document.hidden))
  const [audio, setAudio] = useState<AudioState>(() => soundtrack.getSnapshot())
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [isMobile] = useState(() => window.matchMedia('(pointer: coarse)').matches)

  const stage = useRef<HTMLElement>(null)
  const pages = useRef<(HTMLElement | null)[]>([])
  const motion = useRef<Motion>({ page: 0, drag: 0, dragging: false, progress: 0, vel: 0, px: 0, py: 0, sx: 0, sy: 0 })
  // Mirrors of state that event handlers and the frame loop read without re-binding.
  const live = useRef({ page: 0, opened: false, openedAt: 0 })
  const timer = useRef(0)
  const copyTimer = useRef(0)
  const wakeRef = useRef<() => void>(() => {})
  const drag = useRef({ id: -1, x: 0, y: 0, lastX: 0, lastT: 0, vDrag: 0, t: 0, on: false, moved: false })

  /* ---------------- audio lifecycle ---------------- */

  useEffect(() => soundtrack.subscribe(setAudio), [])

  useEffect(() => {
    const syncVisibility = () => {
      const visible = !document.hidden
      setTabVisible(visible)
      soundtrack.setBackgroundHidden(!visible)
    }
    const onHide = () => soundtrack.setBackgroundHidden(true)
    document.addEventListener('visibilitychange', syncVisibility)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility)
      window.removeEventListener('pagehide', onHide)
    }
  }, [])

  /* ---------------- navigation ---------------- */

  const goTo = useCallback((target: number) => {
    const next = Math.max(0, Math.min(PAGE_COUNT - 1, target))
    window.clearTimeout(timer.current)
    if (next !== live.current.page) {
      soundtrack.playSwipeSfx(next > live.current.page)
    }
    live.current.page = next
    motion.current.page = next
    wakeRef.current()
    setPage(next)
  }, [])

  /** Page one: pop the box, let the moment land, then glide to the party. */
  const open = useCallback(() => {
    soundtrack.onFirstGesture()
    const now = performance.now()
    if (live.current.page !== 0) return
    if (live.current.opened) {
      if (now - live.current.openedAt > 700) goTo(1)
      return
    }
    live.current.opened = true
    live.current.openedAt = now
    setOpened(true)
    soundtrack.playPopSfx()
    timer.current = window.setTimeout(() => goTo(1), 1750)
  }, [goTo])

  const next = useCallback(() => {
    soundtrack.onFirstGesture()
    if (live.current.page === 0) open()
    else goTo(live.current.page + 1)
  }, [goTo, open])

  const prev = useCallback(() => {
    soundtrack.onFirstGesture()
    goTo(live.current.page - 1)
  }, [goTo])

  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      window.clearTimeout(copyTimer.current)
      soundtrack.dispose()
    },
    [],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') next()
      else if (event.key === 'ArrowLeft') prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev])

  // Off-screen pages stay out of the tab order and the accessibility tree.
  useEffect(() => {
    pages.current.forEach((el, i) => {
      if (el) el.inert = i !== page
    })
  }, [page])

  /* ---------------- layout units ---------------- */

  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const apply = () => {
      const { u, k } = stageMetrics(el.clientWidth, el.clientHeight)
      el.style.setProperty('--u', `${u.toFixed(3)}px`)
      el.style.setProperty('--k', k.toFixed(3))
    }
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  /* ---------------- frame loop: spring-damped 3D carousel ---------------- */

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let shown = Number.NaN

    const paint = (p: number) => {
      for (let i = 0; i < PAGE_COUNT; i++) {
        const el = pages.current[i]
        if (!el) continue
        const d = p - i
        const away = Math.abs(d)
        if (away >= 1) {
          el.style.visibility = 'hidden'
          el.style.opacity = '0'
          continue
        }
        const t = Math.min(1, away)
        const ease = t * t * (3 - 2 * t)
        el.style.visibility = 'visible'
        el.style.opacity = Math.max(0, 1 - ease * 1.25).toFixed(3)
        el.style.transform =
          away < 0.001
            ? 'none'
            : `translate3d(${(-d * 58).toFixed(2)}%,0,${(-ease * 24).toFixed(1)}px) rotateY(${(-d * 30).toFixed(2)}deg) scale(${(1 - ease * 0.08).toFixed(3)})`
      }
    }

    const tick = (now: number) => {
      raf = 0
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const m = motion.current
      const goal = Math.max(-0.1, Math.min(PAGE_COUNT - 0.9, m.page - m.drag))

      if (m.dragging) {
        const prevProgress = m.progress
        m.progress += (goal - m.progress) * (1 - Math.exp(-28 * dt))
        m.vel = dt > 0 ? (m.progress - prevProgress) / dt : 0
      } else {
        // Critically damped 2nd-order spring: zero initial jerk, seamless swipe inertia.
        const stiffness = reduced ? 240 : 76
        const damping = reduced ? 31 : 17.4
        const acc = (goal - m.progress) * stiffness - m.vel * damping
        m.vel += acc * dt
        m.progress += m.vel * dt
      }

      const settled = !m.dragging && Math.abs(goal - m.progress) < 0.0004 && Math.abs(m.vel) < 0.002
      if (settled) {
        m.progress = goal
        m.vel = 0
        // Once settled past page 0, quietly re-wrap the present for the next visit.
        if (live.current.opened && m.progress > 0.98) {
          live.current.opened = false
          setOpened(false)
        }
      }
      if (m.progress !== shown) {
        shown = m.progress
        paint(shown)
      }
      if (!settled) raf = requestAnimationFrame(tick)
    }

    const wake = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }

    wakeRef.current = wake
    wake()
    return () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }, [reduced])

  /* ---------------- swipe + tactile tilt ---------------- */

  const onPointerDown = (event: ReactPointerEvent) => {
    soundtrack.onFirstGesture()
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const now = performance.now()
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastT: now,
      vDrag: 0,
      t: now,
      on: false,
      moved: false,
    }
  }

  const onPointerMove = (event: ReactPointerEvent) => {
    const el = stage.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (event.pointerType === 'mouse' || drag.current.id === event.pointerId) {
      motion.current.px = ((event.clientX - rect.left) / rect.width) * 2 - 1
      motion.current.py = ((event.clientY - rect.top) / rect.height) * 2 - 1
    }

    const d = drag.current
    if (d.id !== event.pointerId) return
    const dx = event.clientX - d.x
    const dy = event.clientY - d.y
    const now = performance.now()
    const segDt = Math.max(8, now - d.lastT)
    d.vDrag = (event.clientX - d.lastX) / segDt
    d.lastX = event.clientX
    d.lastT = now

    if (!d.on) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return
      d.on = true
      d.moved = true
      motion.current.dragging = true
      try {
        el.setPointerCapture(event.pointerId)
      } catch {
        /* pointer already gone */
      }
    }
    let offset = (dx / el.clientWidth) * 1.15
    // The present has to be opened before the party can start.
    if (live.current.page === 0 && !live.current.opened) offset = Math.max(offset, -0.16)
    motion.current.drag = offset
    wakeRef.current()
  }

  const onPointerEnd = (event: ReactPointerEvent) => {
    if (event.pointerType !== 'mouse') {
      motion.current.px = 0
      motion.current.py = 0
    }
    const d = drag.current
    if (d.id !== event.pointerId) return
    d.id = -1
    if (!d.on) return
    motion.current.drag = 0
    motion.current.dragging = false
    wakeRef.current()
    if (event.type === 'pointercancel') return

    const dx = event.clientX - d.x
    const velocity = dx / Math.max(1, performance.now() - d.t)
    const width = stage.current?.clientWidth ?? 1
    if (dx < -width * 0.16 || (velocity < -0.45 && dx < -22)) next()
    else if (dx > width * 0.16 || (velocity > 0.45 && dx > 22)) prev()
  }

  // A swipe that happens to end on a button must not also press it.
  const onClickCapture = (event: ReactMouseEvent) => {
    if (!drag.current.moved) return
    drag.current.moved = false
    event.stopPropagation()
    event.preventDefault()
  }

  /* ---------------- RSVP ---------------- */

  const answer = useCallback((value: Rsvp) => {
    soundtrack.onFirstGesture()
    if (value) soundtrack.playRsvpSfx(value)
    else soundtrack.playTapSfx()
    setCopied(false)
    setRsvp(value)
    try {
      if (value) localStorage.setItem(STORE_KEY, value)
      else localStorage.removeItem(STORE_KEY)
    } catch {
      /* private mode: the choice simply isn't remembered */
    }
  }, [])

  const copyReply = useCallback(() => {
    if (!rsvp) return
    soundtrack.playTapSfx()
    const text = replyText(rsvp)
    const markCopied = () => {
      setCopied(true)
      window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(false), 2200)
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(() => {})
      return
    }
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
      markCopied()
    } catch {
      /* clipboard blocked */
    }
    document.body.removeChild(ta)
  }, [rsvp])

  const sendReply = useCallback(() => {
    if (!rsvp) return
    soundtrack.playTapSfx()
    const text = replyText(rsvp)
    if (!EVENT.hostWhatsApp && typeof navigator.share === 'function') {
      navigator.share({ text }).catch(() => {})
      return
    }
    window.open(`https://wa.me/${EVENT.hostWhatsApp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
  }, [rsvp])

  const triggerPartyPop = useCallback(() => {
    soundtrack.onFirstGesture()
    soundtrack.playPartyHornSfx()
    setBurstTick((t) => t + 1)
  }, [])

  const handleCritterTap = useCallback(() => {
    soundtrack.onFirstGesture()
    soundtrack.playTapSfx()
  }, [])

  const handlePropTap = useCallback((variant: number) => {
    soundtrack.onFirstGesture()
    soundtrack.playBoingSfx(variant)
  }, [])

  const handleCandleToggle = useCallback((lit: boolean) => {
    soundtrack.onFirstGesture()
    soundtrack.playCandleSfx(lit)
  }, [])

  const hold = (index: number) => (el: HTMLElement | null) => {
    pages.current[index] = el
  }

  return (
    <div className="shell">
      <main
        ref={stage}
        className="stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        <Safe>
          <Canvas
            className={`scene ${ready ? 'is-ready' : ''}`}
            frameloop={tabVisible ? 'always' : 'never'}
            shadows="soft"
            dpr={isMobile ? [1, 1.5] : [1, 2]}
            gl={GL}
            camera={CAMERA}
            onCreated={() => setReady(true)}
            aria-hidden="true"
          >
            <World
              motion={motion}
              opened={opened}
              rsvp={rsvp}
              reduced={reduced}
              isMobile={isMobile}
              burstTick={burstTick}
              onOpen={open}
              onCritterTap={handleCritterTap}
              onPropTap={handlePropTap}
              onCandleToggle={handleCandleToggle}
            />
          </Canvas>
        </Safe>

        <div className="pages">
          <section ref={hold(0)} className="page" data-active={page === 0} aria-label={LABELS[0]}>
            <InvitePage opened={opened} onOpen={open} />
          </section>
          <section ref={hold(1)} className="page" data-active={page === 1} aria-label={LABELS[1]}>
            <CelebratePage />
          </section>
          <section ref={hold(2)} className="page" data-active={page === 2} aria-label={LABELS[2]}>
            <DetailsPage />
          </section>
          <section ref={hold(3)} className="page" data-active={page === 3} aria-label={LABELS[3]}>
            <RsvpPage rsvp={rsvp} copied={copied} onAnswer={answer} onSend={sendReply} onCopy={copyReply} />
          </section>
        </div>

        <button
          type="button"
          className="party-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={triggerPartyPop}
          aria-label="Pop party confetti"
          title="Pop party confetti!"
        >
          <SparkleIcon />
        </button>

        <div className="pill" aria-live="polite">
          <span aria-hidden="true">
            {page + 1}/{PAGE_COUNT}
          </span>
          <span className="sr-only">
            Page {page + 1} of {PAGE_COUNT}: {LABELS[page]}
          </span>
        </div>

        <button
          type="button"
          className={`music-btn ${audio.playing ? 'is-playing' : ''} ${audio.muted ? 'is-muted' : ''}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => soundtrack.toggle()}
          aria-label={audio.playing ? 'Mute birthday song' : 'Play birthday song'}
          aria-pressed={audio.playing}
          title={audio.playing ? 'Mute birthday song' : 'Play birthday song'}
        >
          {audio.muted ? <MusicMutedIcon /> : <MusicNoteIcon />}
          {audio.playing && (
            <span className="eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          )}
        </button>

        <nav className="nav" aria-label="Invitation pages">
          <button
            type="button"
            className="nav-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={prev}
            disabled={page === 0}
            aria-label="Previous page"
          >
            <ChevronLeft />
          </button>
          <div className="dots" aria-hidden="true">
            {PAGES.map((i) => (
              <span key={i} className={`dot ${i === page ? 'is-on' : ''}`} />
            ))}
          </div>
          <button
            type="button"
            className="nav-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={next}
            disabled={page === PAGE_COUNT - 1}
            aria-label={page === 0 && !opened ? 'Open the invitation' : 'Next page'}
          >
            <ChevronRight />
          </button>
        </nav>
      </main>

      <p className="hint">Swipe, tap 3D toys, or use ← → keys</p>
    </div>
  )
}
