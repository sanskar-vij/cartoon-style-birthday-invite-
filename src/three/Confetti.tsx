import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export interface ConfettiApi {
  /** Fire a fountain of paper from a point. */
  burst: (x: number, y: number, z: number, count?: number, power?: number) => void
  /** Release a single piece to flutter down. */
  drop: (x: number, y: number, z: number) => void
}

const COUNT = 280
const COLORS = ['#FF4D6D', '#FFD23F', '#3DDC97', '#4D96FF', '#B26BFF', '#FF8A3D', '#FFFFFF']
const PAPER = new THREE.PlaneGeometry(0.11, 0.17)
const MATERIAL = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#222233', emissiveIntensity: 0.14 })

const GRAVITY = 9.2
const DRAG = 4.2 // terminal fall speed = GRAVITY / DRAG, a lazy paper flutter

/**
 * One instanced mesh, simulated on the CPU: quick upward burst, heavy air
 * drag, then a slow tumbling fall. Pieces settle on the grass and fade out.
 */
export const Confetti = forwardRef<ConfettiApi>(function Confetti(_props, ref) {
  const mesh = useRef<THREE.InstancedMesh>(null!)
  const sim = useMemo(
    () => ({
      p: new Float32Array(COUNT * 3),
      v: new Float32Array(COUNT * 3),
      r: new Float32Array(COUNT * 3),
      w: new Float32Array(COUNT * 3),
      life: new Float32Array(COUNT),
      next: 0,
      hasActive: false,
    }),
    [],
  )
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useLayoutEffect(() => {
    const m = mesh.current
    const color = new THREE.Color()
    dummy.position.set(0, -50, 0)
    dummy.scale.setScalar(0)
    dummy.updateMatrix()
    for (let i = 0; i < COUNT; i++) {
      m.setMatrixAt(i, dummy.matrix)
      m.setColorAt(i, color.set(COLORS[i % COLORS.length]))
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [dummy])

  useImperativeHandle(
    ref,
    () => {
      const spawn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number) => {
        const i = sim.next
        sim.next = (i + 1) % COUNT
        const j = i * 3
        sim.p[j] = x
        sim.p[j + 1] = y
        sim.p[j + 2] = z
        sim.v[j] = vx
        sim.v[j + 1] = vy
        sim.v[j + 2] = vz
        for (let a = 0; a < 3; a++) {
          sim.r[j + a] = Math.random() * Math.PI * 2
          sim.w[j + a] = (Math.random() - 0.5) * 14
        }
        sim.life[i] = life
        sim.hasActive = true
      }
      return {
        burst(x, y, z, count = 110, power = 1) {
          for (let n = 0; n < count; n++) {
            const angle = Math.random() * Math.PI * 2
            const spread = (3 + Math.random() * 7) * power
            spawn(
              x + (Math.random() - 0.5) * 0.6,
              y + Math.random() * 0.3,
              z + (Math.random() - 0.5) * 0.6,
              Math.cos(angle) * spread,
              (11 + Math.random() * 12) * power,
              Math.sin(angle) * spread * 0.7,
              2.8 + Math.random() * 1.4,
            )
          }
        },
        drop(x, y, z) {
          spawn(x, y, z, (Math.random() - 0.5) * 0.8, -0.5, (Math.random() - 0.5) * 0.8, 3.4)
        },
      }
    },
    [sim],
  )

  useFrame((_, delta) => {
    if (!sim.hasActive) return
    const dt = Math.min(delta, 0.05)
    const m = mesh.current
    const { p, v, r, w, life } = sim
    const drag = Math.exp(-DRAG * dt)
    let dirty = false
    let remaining = false

    for (let i = 0; i < COUNT; i++) {
      if (life[i] <= 0) continue
      dirty = true
      const j = i * 3
      life[i] -= dt

      if (life[i] <= 0) {
        dummy.position.set(0, -50, 0)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(0)
      } else {
        remaining = true
        const airborne = p[j + 1] > 0.05
        if (airborne) {
          v[j + 1] -= GRAVITY * dt
          v[j] *= drag
          v[j + 1] *= drag
          v[j + 2] *= drag
          p[j] += (v[j] + Math.sin(life[i] * 6 + i) * 0.5) * dt
          p[j + 1] += v[j + 1] * dt
          p[j + 2] += v[j + 2] * dt
          r[j] += w[j] * dt
          r[j + 1] += w[j + 1] * dt
          r[j + 2] += w[j + 2] * dt
          if (p[j + 1] <= 0.05) {
            // Landed: lie flat on the grass.
            p[j + 1] = 0.04
            r[j] = Math.PI / 2
            r[j + 1] = 0
          }
        }
        dummy.position.set(p[j], p[j + 1], p[j + 2])
        dummy.rotation.set(r[j], r[j + 1], r[j + 2])
        dummy.scale.setScalar(Math.min(1, life[i] * 2.5))
      }
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }

    sim.hasActive = remaining
    if (dirty) m.instanceMatrix.needsUpdate = true
  })

  return <instancedMesh ref={mesh} args={[PAPER, MATERIAL, COUNT]} frustumCulled={false} />
})
