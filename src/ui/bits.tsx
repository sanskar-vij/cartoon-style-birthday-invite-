import type { CSSProperties } from 'react'

/* ------------------------------------------------------------------ */
/* Chunky display type                                                 */
/* ------------------------------------------------------------------ */

const rings = new Map<number, string>()

/** A ring of hard text-shadows: a smooth, round outline that works in every browser. */
function ring(radius: number) {
  let value = rings.get(radius)
  if (!value) {
    const steps = 20
    const parts: string[] = []
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      parts.push(`${(Math.cos(a) * radius).toFixed(3)}em ${(Math.sin(a) * radius).toFixed(3)}em 0 currentColor`)
    }
    value = parts.join(',')
    rings.set(radius, value)
  }
  return value
}

type Tone = 'white' | 'sun' | 'blue' | 'red' | 'wood'

const TONES: Record<Tone, { fill: string; stroke: string; depth: string }> = {
  white: { fill: 'linear-gradient(#ffffff 35%, #d9e9ff)', stroke: '#1b2a8f', depth: '#111a66' },
  sun: { fill: 'linear-gradient(#fff27a 22%, #ffbe17 82%)', stroke: '#1b2a8f', depth: '#111a66' },
  blue: { fill: 'linear-gradient(#5bb6ff 18%, #2a5ff0 85%)', stroke: '#ffffff', depth: '#1c3fb0' },
  red: { fill: 'linear-gradient(#ff7d68 18%, #e62430 85%)', stroke: '#ffffff', depth: '#a3172a' },
  wood: { fill: 'linear-gradient(#fffaf0 35%, #ffe0ab)', stroke: '#6b3d14', depth: '#4a290c' },
}

interface ChunkyProps {
  children: string
  /** Font size in layout units (u). */
  size: number
  tone?: Tone
  /** Outline thickness in em. */
  weight?: number
  className?: string
}

/**
 * Sticker-style lettering: gradient face, thick outline and a hard
 * extruded edge. The outline layer is decorative, so it is hidden from
 * assistive tech and the text is announced once.
 */
export function Chunky({ children, size, tone = 'white', weight = 0.085, className = '' }: ChunkyProps) {
  const t = TONES[tone]
  return (
    <span className={`chunky ${className}`} style={{ '--s': size, '--depth': t.depth } as CSSProperties}>
      <span className="chunky-back" aria-hidden="true" style={{ color: t.stroke, textShadow: ring(weight) }}>
        {children}
      </span>
      <span className="chunky-front" style={{ backgroundImage: t.fill }}>
        {children}
      </span>
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export const ChevronRight = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 5l7 7-7 7" {...line} />
  </svg>
)

export const ChevronLeft = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" {...line} />
  </svg>
)

export const CheckIcon = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4.5 12.5l5 5 10-11" {...line} />
  </svg>
)

export const CrossIcon = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" {...line} />
  </svg>
)

export const SendIcon = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" {...line} strokeWidth={2.6} />
  </svg>
)

export const CopyIcon = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="9" y="9" width="11" height="11" rx="2.5" {...line} strokeWidth={2.6} />
    <path d="M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5" {...line} strokeWidth={2.6} />
  </svg>
)

export const MusicNoteIcon = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 17.5V6l11-2v11.5" {...line} strokeWidth={2.8} />
    <circle cx="6.5" cy="17.5" r="2.7" fill="currentColor" />
    <circle cx="17.5" cy="15.5" r="2.7" fill="currentColor" />
  </svg>
)

export const MusicMutedIcon = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 17.5V6l11-2v9" {...line} strokeWidth={2.6} opacity="0.5" />
    <circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" opacity="0.5" />
    <path d="M4 4l16 16" {...line} strokeWidth={3} />
  </svg>
)

export const SparkleIcon = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3-6.3-2.2 6.3-2.2z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
    />
    <circle cx="19" cy="5" r="1.4" fill="currentColor" />
    <circle cx="5" cy="19" r="1.2" fill="currentColor" />
  </svg>
)

export const HeartIcon = () => (
  <svg className="heart" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z"
      fill="#ff4d6d"
      stroke="#c2183d"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
)

export const CalendarIcon = () => (
  <svg className="sticker" viewBox="0 0 48 48" aria-hidden="true">
    <rect x="5" y="8" width="38" height="35" rx="8" fill="#fff" stroke="#1b2a8f" strokeWidth="3" />
    <path d="M5 20h38v-4a8 8 0 0 0-8-8H13a8 8 0 0 0-8 8z" fill="#ff4d4d" stroke="#1b2a8f" strokeWidth="3" strokeLinejoin="round" />
    <path d="M16 4v9M32 4v9" stroke="#1b2a8f" strokeWidth="4" strokeLinecap="round" />
    <g fill="#ff4d4d">
      <rect x="12" y="25" width="6" height="5" rx="1.6" />
      <rect x="21" y="25" width="6" height="5" rx="1.6" />
      <rect x="30" y="25" width="6" height="5" rx="1.6" />
    </g>
    <g fill="#c6d2f5">
      <rect x="12" y="33" width="6" height="5" rx="1.6" />
      <rect x="21" y="33" width="6" height="5" rx="1.6" />
    </g>
  </svg>
)

export const ClockIcon = () => (
  <svg className="sticker" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="19" fill="#ff4d4d" stroke="#1b2a8f" strokeWidth="3" />
    <circle cx="24" cy="24" r="13" fill="#fff" />
    <path d="M24 15v9l6 4" fill="none" stroke="#1b2a8f" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const PinIcon = () => (
  <svg className="sticker" viewBox="0 0 48 48" aria-hidden="true">
    <ellipse cx="24" cy="43" rx="9" ry="2.6" fill="rgba(27,42,143,0.22)" />
    <path d="M24 42C13 29 9 24 9 18a15 15 0 0 1 30 0c0 6-4 11-15 24z" fill="#ff4d4d" stroke="#1b2a8f" strokeWidth="3" strokeLinejoin="round" />
    <circle cx="24" cy="18" r="5.5" fill="#fff" />
  </svg>
)

/* ------------------------------------------------------------------ */
/* Illustrated mini-map                                                */
/* ------------------------------------------------------------------ */

const COAST = 'M0 60C14 56 22 68 34 70C48 73 52 88 66 92C78 95 84 102 88 110'
const ROADS = ['M-6 42C40 38 70 50 166 28', 'M62 -6C66 28 80 58 120 114', 'M97 57L166 76']

export const MapArt = () => (
  <svg className="map-art" viewBox="0 0 160 108" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="160" height="108" fill="#eaf4d6" />
    <path d={`${COAST}L0 110Z`} fill="#8fd4ff" />
    <path d={COAST} fill="none" stroke="#ffe9a6" strokeWidth="7" strokeLinecap="round" />
    <rect x="96" y="4" width="48" height="26" rx="9" fill="#bfe6a0" />
    <circle cx="24" cy="22" r="14" fill="#bfe6a0" />
    <rect x="126" y="46" width="26" height="18" rx="5" fill="#f6dfc0" />
    <g fill="none" stroke="#d3dae6" strokeWidth="9.5" strokeLinecap="round">
      {ROADS.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
    <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round">
      {ROADS.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
    <ellipse cx="92" cy="60" rx="8" ry="3" fill="rgba(27,42,143,0.25)" />
    <g className="map-pin">
      <path d="M92 58C80 43 76 37 76 30a16 16 0 0 1 32 0c0 7-4 13-16 28z" fill="#ff4d4d" stroke="#b71c1c" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="92" cy="30" r="6" fill="#fff" />
    </g>
  </svg>
)
