import { useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { G, hatMaterial, isVisibleInTree, toy } from './kit'
import { ContactShadow } from './Props'

export type Pose = 'idle' | 'cheer' | 'wave' | 'shy' | 'pop'
type Kind = 'dino' | 'bunny' | 'bear'

export interface CritterLook {
  kind: Kind
  body: string
  belly: string
  accent: string
  hat?: [string, string]
  /** Freckle colour for the dino's head. */
  spots?: string
  blush?: string
}

/** The party host: an original coral dino with a mint tummy, teal spikes and sunny freckles. */
export const MASCOT: CritterLook = {
  kind: 'dino',
  body: '#FF5B4D',
  belly: '#CDF5E9',
  accent: '#14B8A6',
  hat: ['#7C4DFF', '#FFD93B'],
  spots: '#FFD23F',
  blush: '#FFBDB2',
}

export const BUNNY: CritterLook = {
  kind: 'bunny',
  body: '#FFF7F0',
  belly: '#FFE3EC',
  accent: '#FF8FB5',
  hat: ['#22C58B', '#FFFFFF'],
}

export const BEAR: CritterLook = {
  kind: 'bear',
  body: '#C98A55',
  belly: '#FFE9CB',
  accent: '#A96B3A',
  hat: ['#2F7BFF', '#FFD93B'],
  blush: '#FF9E8A',
}

interface CritterProps extends CritterLook {
  pose?: Pose
  /** Offsets the animation clock so a group never moves in lockstep. */
  phase?: number
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number
  onTap?: (worldPos: THREE.Vector3) => void
}

const INK = toy('#241B45', 0.2)
const GLINT = new THREE.MeshBasicMaterial({ color: '#ffffff' })
const MOUTH = toy('#7A1B30', 0.8)
const TONGUE = toy('#FF8798', 0.6)
const POM = toy('#FFFFFF', 0.85)

const HAT_FIT: Record<Kind, { position: [number, number, number]; scale: number }> = {
  dino: { position: [0.04, 0.565, 0.12], scale: 1 },
  bunny: { position: [0, 0.55, 0.22], scale: 0.8 },
  bear: { position: [0.02, 0.57, 0.1], scale: 1 },
}

// x, y, z, radius: sit just under the surface of the head so they read as freckles.
const SPOTS: [number, number, number, number][] = [
  [0.488, 0.372, 0.231, 0.075],
  [-0.488, 0.372, 0.231, 0.075],
  [0.677, 0.126, 0.106, 0.05],
  [-0.677, 0.126, 0.106, 0.05],
  [-0.249, 0.513, 0.246, 0.045],
]

const SIDES = [-1, 1] as const
const { damp } = THREE.MathUtils

/**
 * A chubby little toy character, roughly 2.2 units tall, feet at y = 0.
 * One rig covers the dino host and his bunny and bear friends.
 */
export function Critter({
  kind,
  body,
  belly,
  accent,
  hat,
  spots,
  blush = '#FF8AA5',
  pose = 'idle',
  phase = 0,
  position,
  rotation,
  scale = 1,
  onTap,
}: CritterProps) {
  const root = useRef<THREE.Group>(null!)
  const head = useRef<THREE.Group>(null!)
  const armL = useRef<THREE.Group>(null!)
  const armR = useRef<THREE.Group>(null!)
  const eyes = useRef<THREE.Group>(null!)
  const tail = useRef<THREE.Group>(null)
  const shadow = useRef<THREE.Group>(null!)
  const energy = useRef(0)
  const boop = useRef(0)
  const tapWorld = useRef(new THREE.Vector3())
  const canvas = useThree((state) => state.gl.domElement)

  const skin = toy(body, 0.5)
  const tummy = toy(belly, 0.6)
  const trim = toy(accent, 0.45)
  const cheek = toy(blush, 0.85)
  const hatMat = hat ? hatMaterial(hat[0], hat[1]) : null
  const fit = HAT_FIT[kind]

  useFrame((state, delta) => {
    if (!isVisibleInTree(root.current)) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime + phase

    boop.current = Math.max(0, boop.current - dt * 2.4)
    const b = Math.sin(boop.current * Math.PI)

    // Hop + squash only while cheering (or momentarily when tapped); eased so pose changes never snap.
    energy.current = damp(energy.current, pose === 'cheer' ? 1 : 0, 5, dt)
    const e = energy.current
    const hop = Math.abs(Math.sin(t * 4.4))
    const breathe = Math.sin(t * 2.1) * 0.012
    const squash = (0.45 - hop) * 0.1 * e + (b > 0 ? (0.35 - b) * 0.12 : 0)
    const y = hop * 0.32 * e + b * 0.36
    root.current.position.y = y
    root.current.scale.set(1 + squash * 0.6 - breathe, 1 - squash + breathe, 1 + squash * 0.6 - breathe)
    root.current.rotation.z = damp(root.current.rotation.z, pose === 'idle' ? Math.sin(t * 1.2) * 0.04 : 0, 6, dt)
    root.current.rotation.y = b > 0 ? Math.sin(b * Math.PI) * 0.35 : 0
    if (shadow.current) {
      shadow.current.scale.setScalar(Math.max(0.58, 1 - y * 0.55))
    }

    let left = -0.42 + Math.sin(t * 1.7) * 0.06
    let right = 0.42 - Math.sin(t * 1.7 + 0.8) * 0.06
    let tilt = Math.sin(t * 1.1) * 0.06
    let nod = Math.sin(t * 0.9) * 0.03
    if (pose === 'cheer' || pose === 'pop') {
      left = -2.45 + Math.sin(t * 8.8) * 0.2
      right = 2.45 + Math.sin(t * 8.8 + 0.6) * 0.2
      tilt = Math.sin(t * 4.4) * 0.09
      nod = -0.1
    } else if (pose === 'wave') {
      right = 2.3 + Math.sin(t * 7.5) * 0.42
      tilt = 0.12 + Math.sin(t * 1.4) * 0.03
    } else if (pose === 'shy') {
      left = -0.2
      right = 0.2
      tilt = -0.1
      nod = 0.26
    }
    armL.current.rotation.z = damp(armL.current.rotation.z, left, 12, dt)
    armR.current.rotation.z = damp(armR.current.rotation.z, right, 12, dt)
    head.current.rotation.z = damp(head.current.rotation.z, tilt, 8, dt)
    head.current.rotation.x = damp(head.current.rotation.x, nod, 8, dt)

    eyes.current.scale.y = (t * 0.9) % 3.7 < 0.13 ? 0.12 : 1
    if (tail.current) tail.current.rotation.y = Math.sin(t * 3.1) * (0.12 + e * 0.2)
  })

  const handleClick = onTap
    ? (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation()
        boop.current = 1
        root.current.getWorldPosition(tapWorld.current)
        onTap(tapWorld.current)
      }
    : undefined

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onClick={handleClick}
      onPointerOver={onTap ? () => (canvas.style.cursor = 'pointer') : undefined}
      onPointerOut={onTap ? () => (canvas.style.cursor = '') : undefined}
    >
      <group ref={shadow}>
        <ContactShadow radius={0.72} opacity={0.85} />
      </group>
      <group ref={root}>
        {/* Feet */}
        <mesh geometry={G.sphere} material={skin} position={[-0.27, 0.13, 0.12]} scale={[0.23, 0.15, 0.33]} castShadow />
        <mesh geometry={G.sphere} material={skin} position={[0.27, 0.13, 0.12]} scale={[0.23, 0.15, 0.33]} castShadow />

        {/* Tail */}
        {kind === 'dino' ? (
          <group ref={tail} position={[0, 0.42, -0.38]}>
            <mesh
              geometry={G.cone}
              material={skin}
              position={[0, 0.06, -0.36]}
              rotation={[-1.3, 0, 0]}
              scale={[0.24, 0.8, 0.24]}
              castShadow
            />
            <mesh geometry={G.cone} material={trim} position={[0, 0.27, -0.34]} rotation={[-0.5, 0, 0]} scale={[0.09, 0.2, 0.09]} />
          </group>
        ) : (
          <mesh
            geometry={G.ball}
            material={kind === 'bunny' ? tummy : skin}
            position={[0, 0.42, -0.55]}
            scale={kind === 'bunny' ? 0.16 : 0.12}
          />
        )}

        {/* Body + belly patch */}
        <mesh geometry={G.sphere} material={skin} position={[0, 0.7, 0]} scale={[0.6, 0.62, 0.54]} castShadow />
        <mesh geometry={G.sphere} material={tummy} position={[0, 0.64, 0.17]} scale={[0.45, 0.47, 0.42]} />
        {kind === 'dino' && (
          <mesh geometry={G.cone} material={trim} position={[0, 0.878, -0.59]} rotation={[-1.31, 0, 0]} scale={[0.1, 0.22, 0.1]} />
        )}

        {/* Arms pivot at the shoulder */}
        <group ref={armL} position={[-0.5, 0.98, 0.06]} rotation={[0, 0, -0.42]}>
          <mesh geometry={G.arm} material={skin} position={[0, -0.2, 0]} castShadow />
        </group>
        <group ref={armR} position={[0.5, 0.98, 0.06]} rotation={[0, 0, 0.42]}>
          <mesh geometry={G.arm} material={skin} position={[0, -0.2, 0]} castShadow />
        </group>

        <group ref={head} position={[0, 1.56, 0.04]}>
          <mesh geometry={G.sphere} material={skin} scale={[0.72, 0.62, 0.64]} castShadow />

          {kind === 'dino' ? (
            <>
              {/* Snout, nostrils, big open smile */}
              <mesh geometry={G.sphere} material={skin} position={[0, -0.17, 0.4]} scale={[0.46, 0.3, 0.38]} castShadow />
              <mesh geometry={G.ball} material={INK} position={[-0.097, 0.023, 0.68]} scale={0.03} />
              <mesh geometry={G.ball} material={INK} position={[0.097, 0.023, 0.68]} scale={0.03} />
              <group position={[0, -0.272, 0.776]} rotation={[0.593, 0, 0]}>
                <mesh geometry={G.smile} material={MOUTH} scale={[0.16, 0.11, 1]} />
                <mesh geometry={G.disc} material={TONGUE} position={[0, -0.064, 0.004]} scale={[0.075, 0.042, 1]} />
              </group>
              {/* Spikes running over the back of the head */}
              <mesh geometry={G.cone} material={trim} position={[0, 0.634, -0.304]} rotation={[-0.436, 0, 0]} scale={[0.11, 0.26, 0.11]} castShadow />
              <mesh geometry={G.cone} material={trim} position={[0, 0.377, -0.619]} rotation={[-1.012, 0, 0]} scale={[0.12, 0.28, 0.12]} castShadow />
              <mesh geometry={G.cone} material={trim} position={[0, -0.024, -0.71]} rotation={[-1.606, 0, 0]} scale={[0.1, 0.24, 0.1]} />
              {spots &&
                SPOTS.map(([x, y, z, r], i) => (
                  <mesh key={i} geometry={G.ball} material={toy(spots, 0.5)} position={[x, y, z]} scale={r} />
                ))}
            </>
          ) : (
            <>
              {/* Muzzle, nose, little smile */}
              <mesh geometry={G.sphere} material={tummy} position={[0, -0.16, 0.48]} scale={[0.27, 0.2, 0.2]} />
              <mesh geometry={G.ball} material={kind === 'bunny' ? trim : INK} position={[0, -0.075, 0.665]} scale={[0.06, 0.042, 0.04]} />
              <group position={[0, -0.222, 0.683]} rotation={[0.436, 0, 0]}>
                <mesh geometry={G.smile} material={MOUTH} scale={[0.085, 0.06, 1]} />
              </group>
            </>
          )}

          {/* Eyes (group scales on Y to blink) */}
          <group ref={eyes} position={[0, 0.15, 0]}>
            {SIDES.map((side) => (
              <group key={side} position={[side * 0.3, 0, 0.53]}>
                <mesh geometry={G.ball} material={INK} scale={[0.09, 0.105, 0.06]} />
                <mesh geometry={G.ball} material={GLINT} position={[0.028, 0.04, 0.045]} scale={0.03} />
              </group>
            ))}
          </group>

          {/* Rosy cheeks */}
          {SIDES.map((side) => (
            <mesh
              key={side}
              geometry={G.ball}
              material={cheek}
              position={[side * 0.5, -0.08, 0.44]}
              rotation={[0, side * 0.72, 0]}
              scale={[0.085, 0.055, 0.02]}
            />
          ))}

          {kind === 'bunny' &&
            SIDES.map((side) => (
              <group key={side} position={[side * 0.25, 0.8, -0.04]} rotation={[-0.08, 0, -side * 0.2]}>
                <mesh geometry={G.ear} material={skin} castShadow />
                <mesh geometry={G.ear} material={trim} position={[0, -0.01, 0.07]} scale={[0.55, 0.8, 0.4]} />
              </group>
            ))}

          {kind === 'bear' &&
            SIDES.map((side) => (
              <group key={side} position={[side * 0.5, 0.45, -0.02]}>
                <mesh geometry={G.sphere} material={skin} scale={[0.2, 0.2, 0.11]} castShadow />
                <mesh geometry={G.ball} material={tummy} position={[0, 0, 0.07]} scale={[0.115, 0.115, 0.05]} />
              </group>
            ))}

          {hatMat && (
            <group position={fit.position} rotation={[0.18, 0, -0.16]} scale={fit.scale}>
              <mesh geometry={G.cone} material={hatMat} position={[0, 0.25, 0]} scale={[0.21, 0.5, 0.21]} castShadow />
              <mesh geometry={G.ring} material={POM} position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.2} />
              <mesh geometry={G.ball} material={POM} position={[0, 0.52, 0]} scale={0.075} />
            </group>
          )}
        </group>
      </group>
    </group>
  )
}
