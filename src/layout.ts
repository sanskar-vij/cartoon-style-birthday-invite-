/**
 * Shared layout maths for the HTML overlay and the 3D camera.
 *
 * The whole invite is laid out in "u" units: 100u is the width of the design
 * column. CSS reads it as --u, the camera uses it to pin its subject to the
 * same spot on screen, so 2D and 3D stay lined up on any phone shape.
 */
export const PAGE_COUNT = 4

/** Widest stage (width / height) the layout is designed for. Wider stages scale down. */
export const MAX_ASPECT = 0.62

/** tan of half the horizontal field of view (12deg, a long, toy-like lens). */
export const TAN_H = Math.tan((12 * Math.PI) / 180)

export type Rsvp = 'yes' | 'no' | null

export interface Motion {
  /** Page the user has settled on. */
  page: number
  /** Live drag offset in pages (positive = finger moved right). */
  drag: number
  dragging: boolean
  /** Smoothed position along the journey, 0..PAGE_COUNT-1. */
  progress: number
  /** Velocity of progress along the journey, for spring transitions. */
  vel: number
  /** Mouse / touch position over the stage, -1..1, for a touch of parallax. */
  px: number
  py: number
  sx: number
  sy: number
}

export function stageMetrics(width: number, height: number) {
  const u = Math.max(0.5, Math.min(width, MAX_ASPECT * height) / 100)
  const tall = height / u
  // 0 on the shortest supported stage, 1 on tall modern phones.
  const k = Math.max(0, Math.min(1, (tall - 100 / MAX_ASPECT) / 44))
  return { u, k }
}
