import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { G, isVisibleInTree, rng, shadowDiscTexture, toy } from './kit'
import { palmTrunkGeometry } from './shapes'

type Vec3 = [number, number, number]

const STRING = toy('#F6F2E8', 0.9)
const GOLD_STAR = new THREE.MeshStandardMaterial({
  color: '#FFD43B',
  metalness: 0.72,
  roughness: 0.22,
  emissive: '#9E5800',
  emissiveIntensity: 0.24,
})

/* ------------------------------------------------------------------ */
/* Contact Shadow                                                      */
/* ------------------------------------------------------------------ */

const shadowMaterials = new Map<number, THREE.MeshBasicMaterial>()

function contactShadowMat(opacity: number) {
  let mat = shadowMaterials.get(opacity)
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      map: shadowDiscTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
    })
    shadowMaterials.set(opacity, mat)
  }
  return mat
}

export function ContactShadow({
  position = [0, 0.015, 0],
  radius = 0.85,
  opacity = 0.9,
}: {
  position?: Vec3
  radius?: number
  opacity?: number
}) {
  const material = contactShadowMat(opacity)
  return (
    <mesh
      geometry={G.disc}
      material={material}
      position={position}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={radius}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Balloons (interactive bounce + glossy latex)                        */
/* ------------------------------------------------------------------ */

interface BalloonProps {
  /** Where the string is tied down. */
  position: Vec3
  color: string
  size?: number
  length?: number
  /** Resting tilt in radians (positive leans left). */
  lean?: number
  phase?: number
  onTap?: (worldPos: THREE.Vector3) => void
}

export function Balloon({ position, color, size = 0.5, length = 2.4, lean = 0, phase = 0, onTap }: BalloonProps) {
  const ref = useRef<THREE.Group>(null!)
  const bulb = useRef<THREE.Group>(null!)
  const boing = useRef(0)
  const worldPos = useRef(new THREE.Vector3())
  const latex = toy(color, 0.1)
  const canvas = useThree((state) => state.gl.domElement)

  useFrame(({ clock }, delta) => {
    if (!isVisibleInTree(ref.current)) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime + phase

    boing.current = Math.max(0, boing.current - dt * 2.1)
    const b = boing.current
    const wobble = b > 0 ? Math.sin(b * Math.PI * 3) * b * 0.35 : 0
    const squash = b > 0 ? Math.sin(b * Math.PI * 2) * b * 0.18 : 0

    ref.current.rotation.z = lean + Math.sin(t * 0.9) * 0.07 + wobble
    ref.current.rotation.x = Math.cos(t * 0.7) * 0.05 + wobble * 0.4
    bulb.current.scale.set(1 + squash, 1 - squash * 0.8, 1 + squash)
  })

  const handleClick = onTap
    ? (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation()
        boing.current = 1
        bulb.current.getWorldPosition(worldPos.current)
        onTap(worldPos.current)
      }
    : undefined

  return (
    <group position={position}>
      <group
        ref={ref}
        onClick={handleClick}
        onPointerOver={onTap ? () => (canvas.style.cursor = 'pointer') : undefined}
        onPointerOut={onTap ? () => (canvas.style.cursor = '') : undefined}
      >
        <mesh geometry={G.cyl} material={STRING} position={[0, length / 2, 0]} scale={[0.013, length, 0.013]} />
        <group ref={bulb} position={[0, length + size * 1.02, 0]}>
          <mesh geometry={G.balloon} material={latex} scale={size} castShadow />
        </group>
      </group>
    </group>
  )
}

/** A loose balloon drifting up through the background, forever. */
export function Riser({ x, z, color, speed = 0.05, phase = 0 }: { x: number; z: number; color: string; speed?: number; phase?: number }) {
  const ref = useRef<THREE.Group>(null!)

  useFrame(({ clock }) => {
    if (!isVisibleInTree(ref.current)) return
    const t = clock.elapsedTime * speed + phase
    ref.current.position.y = (t % 1) * 18 - 3
    ref.current.position.x = x + Math.sin(t * 9) * 0.45
  })

  return (
    <group ref={ref} position={[x, 0, z]}>
      <Balloon position={[0, 0, 0]} color={color} size={0.5} length={1.3} phase={phase * 7} />
    </group>
  )
}

const FOIL = new THREE.MeshStandardMaterial({
  color: '#FFC533',
  metalness: 0.92,
  roughness: 0.18,
  emissive: '#7A4300',
  emissiveIntensity: 0.38,
})

// A puffy tube "5", like a foil number balloon: bar, stem and an open bowl.
const FIVE = {
  bar: new THREE.CapsuleGeometry(0.2, 0.62, 8, 18),
  stem: new THREE.CapsuleGeometry(0.2, 0.7225, 8, 18),
  bowl: new THREE.TorusGeometry(0.497, 0.2, 18, 44, 4.887),
}

export function NumberBalloon({
  position,
  length = 2.4,
  phase = 0,
  onTap,
}: {
  position: Vec3
  length?: number
  phase?: number
  onTap?: (worldPos: THREE.Vector3) => void
}) {
  const ref = useRef<THREE.Group>(null!)
  const spin = useRef(0)
  const worldPos = useRef(new THREE.Vector3())
  const canvas = useThree((state) => state.gl.domElement)

  useFrame(({ clock }, delta) => {
    if (!isVisibleInTree(ref.current)) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime + phase
    spin.current = Math.max(0, spin.current - dt * 1.4)
    const s = spin.current
    ref.current.rotation.z = Math.sin(t * 0.8) * 0.06 + Math.sin(s * Math.PI * 2) * s * 0.22
    ref.current.rotation.y = Math.sin(t * 0.55) * 0.32 + (1 - Math.cos(s * Math.PI * 2)) * Math.PI
  })

  const handleClick = onTap
    ? (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation()
        spin.current = 1
        ref.current.getWorldPosition(worldPos.current)
        worldPos.current.y += length + 0.66
        onTap(worldPos.current)
      }
    : undefined

  return (
    <group position={position}>
      <group
        ref={ref}
        onClick={handleClick}
        onPointerOver={onTap ? () => (canvas.style.cursor = 'pointer') : undefined}
        onPointerOut={onTap ? () => (canvas.style.cursor = '') : undefined}
      >
        <mesh geometry={G.cyl} material={STRING} position={[0, length / 2, 0]} scale={[0.013, length, 0.013]} />
        <group position={[0, length + 0.66, 0]} scale={0.68}>
          <mesh geometry={FIVE.bar} material={FOIL} position={[0.05, 0.82, 0]} rotation={[0, 0, Math.PI / 2]} castShadow />
          <mesh geometry={FIVE.stem} material={FOIL} position={[-0.29, 0.46, 0]} rotation={[0, 0, -0.083]} castShadow />
          <mesh geometry={FIVE.bowl} material={FOIL} position={[0, -0.28, 0]} rotation={[0, 0, -2.618]} castShadow />
          <mesh geometry={G.sphere} material={FOIL} position={[-0.43, -0.5285, 0]} scale={0.2} />
        </group>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Floating 3D Stars                                                   */
/* ------------------------------------------------------------------ */

export function FloatingStar({
  position,
  scale = 0.28,
  phase = 0,
  onTap,
}: {
  position: Vec3
  scale?: number
  phase?: number
  onTap?: (worldPos: THREE.Vector3) => void
}) {
  const ref = useRef<THREE.Mesh>(null!)
  const pop = useRef(0)
  const worldPos = useRef(new THREE.Vector3())
  const canvas = useThree((state) => state.gl.domElement)

  useFrame(({ clock }, delta) => {
    if (!isVisibleInTree(ref.current)) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime + phase
    pop.current = Math.max(0, pop.current - dt * 2.2)
    const p = Math.sin(pop.current * Math.PI)
    ref.current.position.y = position[1] + Math.sin(t * 2.1) * 0.14 + p * 0.28
    ref.current.rotation.y = t * 1.1 + pop.current * Math.PI * 2
    ref.current.rotation.z = Math.sin(t * 1.6) * 0.15
    ref.current.scale.setScalar(scale * (1 + p * 0.35))
  })

  const handleClick = onTap
    ? (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation()
        pop.current = 1
        ref.current.getWorldPosition(worldPos.current)
        onTap(worldPos.current)
      }
    : undefined

  return (
    <mesh
      ref={ref}
      geometry={G.star}
      material={GOLD_STAR}
      position={position}
      scale={scale}
      castShadow
      onClick={handleClick}
      onPointerOver={onTap ? () => (canvas.style.cursor = 'pointer') : undefined}
      onPointerOut={onTap ? () => (canvas.style.cursor = '') : undefined}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Presents (interactive hop + lid peek)                               */
/* ------------------------------------------------------------------ */

export function Bow({ position, scale = 1, material }: { position: Vec3; scale?: number; material: THREE.Material }) {
  return (
    <group position={position} scale={scale}>
      <mesh geometry={G.loop} material={material} position={[-0.16, 0.1, 0]} rotation={[0, 0, 0.5]} scale={[1, 0.7, 1.5]} castShadow />
      <mesh geometry={G.loop} material={material} position={[0.16, 0.1, 0]} rotation={[0, 0, -0.5]} scale={[1, 0.7, 1.5]} castShadow />
      <mesh geometry={G.ball} material={material} position={[0, 0.06, 0]} scale={[0.08, 0.07, 0.09]} />
      {/* Ribbon tails resting on the lid */}
      <mesh geometry={G.box} material={material} position={[-0.1, 0.012, 0.16]} rotation={[0, -0.5, 0]} scale={[0.1, 0.022, 0.3]} />
      <mesh geometry={G.box} material={material} position={[0.1, 0.012, 0.16]} rotation={[0, 0.5, 0]} scale={[0.1, 0.022, 0.3]} />
    </group>
  )
}

interface GiftProps {
  position: Vec3
  size: Vec3
  color: string
  ribbon: string
  rotation?: number
  onTap?: (worldPos: THREE.Vector3) => void
}

export function Gift({ position, size, color, ribbon, rotation = 0, onTap }: GiftProps) {
  const [w, h, d] = size
  const paper = toy(color, 0.42)
  const band = toy(ribbon, 0.25, 0.12)
  const root = useRef<THREE.Group>(null!)
  const lid = useRef<THREE.Group>(null!)
  const hop = useRef(0)
  const worldPos = useRef(new THREE.Vector3())
  const canvas = useThree((state) => state.gl.domElement)

  useFrame((_, delta) => {
    if (!isVisibleInTree(root.current)) return
    if (hop.current <= 0) return
    const dt = Math.min(delta, 0.05)
    hop.current = Math.max(0, hop.current - dt * 2.6)
    const p = Math.sin(hop.current * Math.PI)
    root.current.position.y = p * 0.32
    root.current.scale.set(1 + p * 0.1, 1 - p * 0.08, 1 + p * 0.1)
    lid.current.position.y = p * 0.22
    lid.current.rotation.z = Math.sin(hop.current * Math.PI * 2) * 0.18
  })

  const handleClick = onTap
    ? (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation()
        hop.current = 1
        root.current.getWorldPosition(worldPos.current)
        worldPos.current.y += h
        onTap(worldPos.current)
      }
    : undefined

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <ContactShadow radius={Math.max(w, d) * 0.78} opacity={0.8} />
      <group
        ref={root}
        onClick={handleClick}
        onPointerOver={onTap ? () => (canvas.style.cursor = 'pointer') : undefined}
        onPointerOut={onTap ? () => (canvas.style.cursor = '') : undefined}
      >
        <mesh geometry={G.rbox} material={paper} position={[0, h * 0.45, 0]} scale={[w, h * 0.9, d]} castShadow receiveShadow />
        <mesh geometry={G.box} material={band} position={[0, h * 0.46, 0]} scale={[w * 0.2, h * 0.92, d * 1.03]} />
        <mesh geometry={G.box} material={band} position={[0, h * 0.46, 0]} scale={[w * 1.03, h * 0.92, d * 0.2]} />
        <group ref={lid}>
          <mesh geometry={G.rbox} material={paper} position={[0, h * 0.9, 0]} scale={[w * 1.08, h * 0.24, d * 1.08]} castShadow />
          <mesh geometry={G.box} material={band} position={[0, h * 0.9, 0]} scale={[w * 0.22, h * 0.26, d * 1.11]} />
          <mesh geometry={G.box} material={band} position={[0, h * 0.9, 0]} scale={[w * 1.11, h * 0.26, d * 0.22]} />
          <Bow position={[0, h * 1.02, 0]} scale={Math.min(w, d) * 0.95} material={band} />
        </group>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Party Bunting & Stepping Path                                       */
/* ------------------------------------------------------------------ */

const POLE_WOOD = toy('#C9894C', 0.8)
const FLAG_COLORS = ['#FF4D6D', '#FFD23F', '#3DDC97', '#4D96FF', '#B26BFF', '#FF8A3D']

/** Festive pennant banner strung between two wooden poles in a catenary curve. */
export function Bunting({
  from,
  to,
  sag = 0.45,
  flags = 9,
  poleHeight = 3.1,
  phase = 0,
}: {
  from: [number, number]
  to: [number, number]
  sag?: number
  flags?: number
  poleHeight?: number
  phase?: number
}) {
  const garland = useRef<THREE.Group>(null!)
  const items = useMemo(() => {
    const out: { pos: Vec3; yaw: number; color: string }[] = []
    const dx = to[0] - from[0]
    const dz = to[1] - from[1]
    const yaw = Math.atan2(-dz, dx)
    for (let i = 0; i < flags; i++) {
      const t = (i + 0.5) / flags
      const x = from[0] + dx * t
      const z = from[1] + dz * t
      const drop = 4 * t * (1 - t) * sag
      out.push({ pos: [x, poleHeight - 0.14 - drop, z], yaw, color: FLAG_COLORS[i % FLAG_COLORS.length] })
    }
    return out
  }, [from, to, sag, flags, poleHeight])

  useFrame(({ clock }) => {
    if (!isVisibleInTree(garland.current)) return
    garland.current.rotation.x = Math.sin(clock.elapsedTime * 1.8 + phase) * 0.05
  })

  return (
    <group>
      {[from, to].map(([px, pz], idx) => (
        <group key={idx} position={[px, 0, pz]}>
          <ContactShadow radius={0.28} opacity={0.65} />
          <mesh geometry={G.cyl} material={POLE_WOOD} position={[0, poleHeight / 2, 0]} scale={[0.07, poleHeight, 0.07]} castShadow />
          <mesh geometry={G.ball} material={GOLD_STAR} position={[0, poleHeight + 0.04, 0]} scale={0.11} />
        </group>
      ))}
      <group ref={garland}>
        {items.map((item, i) => (
          <mesh
            key={i}
            geometry={G.pennant}
            material={toy(item.color, 0.45)}
            position={item.pos}
            rotation={[Math.PI, item.yaw, 0]}
            castShadow
          />
        ))}
      </group>
    </group>
  )
}

const STONE_COUNT = 38
const STONE_MAT = toy('#FFFFFF', 0.85)

/** Winding cobblestone pathway uniting all four stations in 1 single draw call. */
export function SteppingPath() {
  const stones = useRef<THREE.InstancedMesh>(null!)

  useLayoutEffect(() => {
    const rand = rng(73)
    const o = new THREE.Object3D()
    const color = new THREE.Color()
    const palette = ['#F4DFB6', '#EAD0A2', '#F8E7C6', '#E5C590']

    for (let i = 0; i < STONE_COUNT; i++) {
      const t = i / (STONE_COUNT - 1)
      const x = -2 + t * 43
      const z = Math.sin(t * Math.PI * 3.1) * 1.05 + 0.35 + (rand() - 0.5) * 0.32
      const sx = 0.42 + rand() * 0.24
      const sz = 0.34 + rand() * 0.2
      o.position.set(x, 0.025, z)
      o.rotation.set(0, rand() * Math.PI * 2, 0)
      o.scale.set(sx, 0.055, sz)
      o.updateMatrix()
      stones.current.setMatrixAt(i, o.matrix)
      stones.current.setColorAt(i, color.set(palette[i % palette.length]))
    }

    stones.current.instanceMatrix.needsUpdate = true
    if (stones.current.instanceColor) stones.current.instanceColor.needsUpdate = true
    stones.current.computeBoundingSphere()
  }, [])

  return <instancedMesh ref={stones} args={[G.ball, STONE_MAT, STONE_COUNT]} receiveShadow />
}

/* ------------------------------------------------------------------ */
/* Scenery                                                             */
/* ------------------------------------------------------------------ */

const CLOUD = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 1,
  emissive: '#BBD9FF',
  emissiveIntensity: 0.4,
})

const PUFFS: [number, number, number, number][] = [
  [-1.12, -0.06, 0.05, 0.56],
  [-0.55, 0.18, 0.14, 0.78],
  [0.08, 0.36, -0.04, 0.9],
  [0.72, 0.16, 0.08, 0.72],
  [1.18, -0.08, -0.02, 0.5],
  [-0.18, -0.14, 0.28, 0.66],
  [0.42, -0.12, 0.24, 0.62],
]

export function Cloud({ position, scale = 1, phase = 0 }: { position: Vec3; scale?: number; phase?: number }) {
  const ref = useRef<THREE.Group>(null!)
  const x = position[0]

  useFrame(({ clock }) => {
    if (!isVisibleInTree(ref.current)) return
    ref.current.position.x = x + Math.sin(clock.elapsedTime * 0.08 + phase) * 1.6
  })

  return (
    <group ref={ref} position={position} scale={scale}>
      {PUFFS.map(([px, py, pz, r], i) => (
        <mesh key={i} geometry={G.ball} material={CLOUD} position={[px, py, pz]} scale={[r, r * 0.78, r]} />
      ))}
    </group>
  )
}

const PALM_BARK = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })
const PALM_LEAF = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.58,
  side: THREE.DoubleSide,
})
const TREE_TRUNK = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
const TREE_LEAF = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })
const COCONUT = toy('#6E3F1E', 0.72)
const BLOSSOM = toy('#FF7AB6', 0.45)

// Outer sweeping ring (6 fronds) + inner upright crown ring (4 fronds)
const OUTER_FRONDS = Array.from({ length: 6 }, (_, i) => ({
  yaw: (i / 6) * Math.PI * 2 + 0.2,
  pitch: 0.16 + (i % 2) * 0.08,
  scale: 0.98 + (i % 2) * 0.08,
}))
const INNER_FRONDS = Array.from({ length: 4 }, (_, i) => ({
  yaw: (i / 4) * Math.PI * 2 + 0.58,
  pitch: -0.26 + (i % 2) * 0.07,
  scale: 0.76,
}))

export function Palm({
  position,
  scale = 1,
  lean = 0.6,
  turn = 0,
  phase = 0,
  castShadow = true,
  onTap,
}: {
  position: Vec3
  scale?: number
  lean?: number
  turn?: number
  phase?: number
  castShadow?: boolean
  onTap?: (worldPos: THREE.Vector3) => void
}) {
  const crown = useRef<THREE.Group>(null!)
  const shake = useRef(0)
  const worldPos = useRef(new THREE.Vector3())
  const trunkGeo = useMemo(() => palmTrunkGeometry(lean), [lean])
  const canvas = useThree((state) => state.gl.domElement)

  useFrame(({ clock }, delta) => {
    if (!isVisibleInTree(crown.current)) return
    const dt = Math.min(delta, 0.05)
    shake.current = Math.max(0, shake.current - dt * 2.2)
    const t = clock.elapsedTime + phase
    const w = Math.sin(shake.current * Math.PI * 4) * shake.current
    crown.current.rotation.z = Math.sin(t * 0.85) * 0.055 + w * 0.22
    crown.current.rotation.x = Math.cos(t * 0.65) * 0.035 + w * 0.08
  })

  return (
    <group
      position={position}
      rotation={[0, turn, 0]}
      scale={scale}
      onClick={(e) => {
        e.stopPropagation()
        shake.current = 1
        crown.current.getWorldPosition(worldPos.current)
        onTap?.(worldPos.current)
      }}
      onPointerOver={onTap ? () => (canvas.style.cursor = 'pointer') : undefined}
      onPointerOut={onTap ? () => (canvas.style.cursor = '') : undefined}
    >
      <ContactShadow radius={0.68} opacity={0.68} />
      <mesh geometry={trunkGeo} material={PALM_BARK} castShadow={castShadow} receiveShadow />

      <group ref={crown} position={[lean, 3.48, 0]}>
        {OUTER_FRONDS.map((f, i) => (
          <group key={`o${i}`} rotation={[0, f.yaw, 0]}>
            <mesh
              geometry={G.palmFrond}
              material={PALM_LEAF}
              rotation={[f.pitch, 0, 0]}
              scale={f.scale}
              castShadow={castShadow}
            />
          </group>
        ))}
        {INNER_FRONDS.map((f, i) => (
          <group key={`i${i}`} rotation={[0, f.yaw, 0]}>
            <mesh
              geometry={G.palmFrond}
              material={PALM_LEAF}
              position={[0, 0.08, 0]}
              rotation={[f.pitch, 0, 0]}
              scale={f.scale}
              castShadow={castShadow}
            />
          </group>
        ))}
        {/* Coconuts clustered under the fronds */}
        <mesh geometry={G.ball} material={COCONUT} position={[0.16, -0.14, 0.12]} scale={[0.13, 0.15, 0.13]} />
        <mesh geometry={G.ball} material={COCONUT} position={[-0.14, -0.16, 0.08]} scale={[0.12, 0.14, 0.12]} />
        <mesh geometry={G.ball} material={COCONUT} position={[0.02, -0.18, -0.15]} scale={[0.12, 0.14, 0.12]} />
      </group>
    </group>
  )
}

const TREE_BLOSSOMS: Vec3[] = [
  [0.72, 2.55, 0.65],
  [-0.78, 2.68, 0.42],
  [0.24, 3.28, 0.56],
  [-0.36, 2.25, -0.62],
  [0.58, 2.85, -0.45],
]

/** Sculpted 3D broadleaf park tree with Y-branching trunk, multi-lobed foliage, and blossoms. */
export function ParkTree({
  position,
  scale = 1,
  turn = 0,
  phase = 0,
  castShadow = true,
  onTap,
}: {
  position: Vec3
  scale?: number
  turn?: number
  phase?: number
  castShadow?: boolean
  onTap?: (worldPos: THREE.Vector3) => void
}) {
  const crown = useRef<THREE.Group>(null!)
  const shake = useRef(0)
  const worldPos = useRef(new THREE.Vector3())
  const canvas = useThree((state) => state.gl.domElement)

  useFrame(({ clock }, delta) => {
    if (!isVisibleInTree(crown.current)) return
    const dt = Math.min(delta, 0.05)
    shake.current = Math.max(0, shake.current - dt * 2.4)
    const t = clock.elapsedTime + phase
    const s = Math.sin(shake.current * Math.PI * 3) * shake.current
    crown.current.rotation.z = Math.sin(t * 0.7) * 0.03 + s * 0.14
    crown.current.scale.set(1 + s * 0.08, 1 - s * 0.06, 1 + s * 0.08)
  })

  return (
    <group
      position={position}
      rotation={[0, turn, 0]}
      scale={scale}
      onClick={(e) => {
        e.stopPropagation()
        shake.current = 1
        crown.current.getWorldPosition(worldPos.current)
        worldPos.current.y += 2.5
        onTap?.(worldPos.current)
      }}
      onPointerOver={onTap ? () => (canvas.style.cursor = 'pointer') : undefined}
      onPointerOut={onTap ? () => (canvas.style.cursor = '') : undefined}
    >
      <ContactShadow radius={1.05} opacity={0.62} />
      <mesh geometry={G.parkTrunk} material={TREE_TRUNK} castShadow={castShadow} receiveShadow />
      <group ref={crown}>
        <mesh geometry={G.parkCanopy} material={TREE_LEAF} castShadow={castShadow} receiveShadow />
        {TREE_BLOSSOMS.map((pos, i) => (
          <mesh key={i} geometry={G.ball} material={i % 2 === 0 ? BLOSSOM : GOLD_STAR} position={pos} scale={0.11} />
        ))}
      </group>
    </group>
  )
}

const PLASTER = toy('#FFF4DD', 0.75)
const COLUMN = toy('#FFFFFF', 0.6)
const GOLD = toy('#FFD23F', 0.4)
const LANTERN = new THREE.MeshBasicMaterial({ color: '#FFE478' })
const ROOF = new THREE.MeshStandardMaterial({ color: '#FF6B5C', roughness: 0.55, flatShading: true })
const SAND = toy('#FFE3A8', 0.92)
const SEA = new THREE.MeshStandardMaterial({ color: '#39B8FF', roughness: 0.15, metalness: 0.12 })
const COLUMNS = 8

/** The venue, framed by Goa coastline, column moldings, steps, and warm glowing lanterns. */
export function Pavilion({ position, scale = 1 }: { position: Vec3; scale?: number }) {
  const flag = useRef<THREE.Mesh>(null!)

  useFrame(({ clock }) => {
    if (!isVisibleInTree(flag.current)) return
    flag.current.rotation.y = Math.sin(clock.elapsedTime * 3.5) * 0.22
  })

  return (
    <group position={position} scale={scale}>
      {/* Coastal beach + lagoon behind the pavilion */}
      <mesh geometry={G.cyl} material={SAND} position={[0, 0.02, -4.5]} scale={[14, 0.08, 6]} receiveShadow />
      <mesh material={SEA} position={[0, 0.015, -16]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[52, 18]} />
      </mesh>
      <ContactShadow radius={3.2} opacity={0.7} />

      {/* Stepped entry plinth */}
      <mesh geometry={G.cyl} material={PLASTER} position={[0, 0.12, 0]} scale={[2.75, 0.24, 2.75]} />
      <mesh geometry={G.cyl} material={COLUMN} position={[0, 0.32, 0]} scale={[2.35, 0.18, 2.35]} />
      <mesh geometry={G.rbox} material={PLASTER} position={[0, 0.1, 2.65]} scale={[1.4, 0.16, 0.55]} />
      <mesh geometry={G.rbox} material={COLUMN} position={[0, 0.24, 2.35]} scale={[1.2, 0.16, 0.5]} />

      {Array.from({ length: COLUMNS }, (_, i) => {
        const a = (i / COLUMNS) * Math.PI * 2
        const cx = Math.cos(a) * 1.92
        const cz = Math.sin(a) * 1.92
        return (
          <group key={i}>
            <mesh geometry={G.cyl} material={COLUMN} position={[cx, 0.45, cz]} scale={[0.16, 0.12, 0.16]} />
            <mesh geometry={G.cyl} material={COLUMN} position={[cx, 1.5, cz]} scale={[0.105, 2.05, 0.105]} />
            <mesh geometry={G.cyl} material={GOLD} position={[cx, 2.52, cz]} scale={[0.16, 0.12, 0.16]} />
            <mesh geometry={G.ball} material={LANTERN} position={[cx * 1.09, 2.45, cz * 1.09]} scale={0.11} />
          </group>
        )
      })}
      <mesh geometry={G.cyl} material={GOLD} position={[0, 2.64, 0]} scale={[2.42, 0.18, 2.42]} />
      <mesh geometry={G.roof} material={ROOF} position={[0, 3.48, 0]} scale={[2.82, 1.55, 2.82]} />
      <mesh geometry={G.ball} material={GOLD} position={[0, 4.32, 0]} scale={0.21} />
      <mesh geometry={G.cyl} material={COLUMN} position={[0, 4.82, 0]} scale={[0.025, 0.9, 0.025]} />
      <mesh ref={flag} geometry={G.box} material={GOLD} position={[0.25, 5.08, 0]} scale={[0.5, 0.28, 0.03]} />
    </group>
  )
}
