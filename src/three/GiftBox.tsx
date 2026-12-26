import { useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Critter, MASCOT } from './Critter'
import { Bow, ContactShadow } from './Props'
import { G, isVisibleInTree, polkaTexture, toy } from './kit'

const W = 2.3
const H = 2.0
const TURN = 0.38

const BODY = new RoundedBoxGeometry(W, H, W, 4, 0.09)
const LID = new RoundedBoxGeometry(W + 0.28, 0.46, W + 0.28, 4, 0.09)
const RIBBON = toy('#FFD43B', 0.25, 0.14)
const INSIDE = toy('#2B1A70', 1)
const MAT_RIM = toy('#FFF6D6', 0.65)
const MAT_DISC = toy('#FF6B9D', 0.72)

const HIDDEN_Y = -0.6
const POPPED_Y = 1.3
const { damp } = THREE.MathUtils

/**
 * The page-one surprise: a giant present. Tap it and the lid flies off
 * while the host springs out of the box.
 */
export function GiftBox({ opened, onOpen }: { opened: boolean; onOpen: () => void }) {
  const box = useRef<THREE.Group>(null!)
  const lid = useRef<THREE.Group>(null!)
  const guest = useRef<THREE.Group>(null!)
  const sim = useRef({ lid: 0, y: HIDDEN_Y, vy: 0 })
  const canvas = useThree((state) => state.gl.domElement)
  const wrapBody = useMemo(
    () => new THREE.MeshStandardMaterial({ map: polkaTexture('#6F4BF2', '#896BFF', 3), roughness: 0.42 }),
    [],
  )
  const wrapLid = useMemo(
    () => new THREE.MeshStandardMaterial({ map: polkaTexture('#7D5CFA', '#997DFF', 3), roughness: 0.4 }),
    [],
  )

  useFrame((state, delta) => {
    const s = sim.current
    if (!isVisibleInTree(box.current)) {
      if (!opened && (s.lid !== 0 || s.y !== HIDDEN_Y)) {
        s.lid = 0
        s.y = HIDDEN_Y
        s.vy = 0
        box.current.rotation.z = 0
        box.current.position.y = 0
        lid.current.position.set(0, H, 0)
        lid.current.rotation.set(0, 0, 0)
        guest.current.position.y = HIDDEN_Y
      }
      return
    }
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime

    s.lid = damp(s.lid, opened ? 1 : 0, opened ? 3.4 : 7, dt)
    const f = s.lid

    // While closed, the box gives an impatient little rattle every few seconds.
    const rattle = opened ? 0 : Math.pow(Math.max(0, Math.sin(t * 2.3)), 12) * (1 - f)
    box.current.rotation.z = Math.sin(t * 36) * 0.03 * rattle
    box.current.position.y = rattle * 0.06

    lid.current.position.set(-0.9 * f, H + f * 12 + rattle * 0.16, -1.6 * f)
    lid.current.rotation.set(-1.1 * f, 0, 1.5 * f + Math.sin(t * 40) * 0.05 * rattle)

    if (opened) {
      // Underdamped spring: overshoots and settles for a jack-in-the-box bounce.
      const target = f > 0.06 ? POPPED_Y : HIDDEN_Y
      s.vy += ((target - s.y) * 150 - s.vy * 11) * dt
      s.y += s.vy * dt
    } else {
      s.y = damp(s.y, HIDDEN_Y, 9, dt)
      s.vy = 0
    }
    guest.current.position.y = s.y
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onOpen()
  }

  return (
    <group
      rotation={[0, TURN, 0]}
      onClick={handleClick}
      onPointerOver={() => (canvas.style.cursor = 'pointer')}
      onPointerOut={() => (canvas.style.cursor = '')}
    >
      {/* Festive circular stage mat + grounded contact shadow */}
      <ContactShadow radius={1.95} opacity={0.85} />
      <mesh geometry={G.cyl} material={MAT_RIM} position={[0, 0.025, 0]} scale={[1.82, 0.05, 1.82]} receiveShadow />
      <mesh geometry={G.cyl} material={MAT_DISC} position={[0, 0.04, 0]} scale={[1.64, 0.04, 1.64]} receiveShadow />
      <group ref={box}>
        <mesh geometry={BODY} material={wrapBody} position={[0, H / 2, 0]} castShadow receiveShadow />
        <mesh geometry={G.box} material={RIBBON} position={[0, H / 2, 0]} scale={[0.46, H - 0.04, W + 0.05]} />
        <mesh geometry={G.box} material={RIBBON} position={[0, H / 2, 0]} scale={[W + 0.05, H - 0.04, 0.46]} />
        {/* Dark inset so the open top reads as hollow */}
        <mesh geometry={G.box} material={INSIDE} position={[0, H - 0.02, 0]} scale={[W - 0.34, 0.06, W - 0.34]} />

        <group ref={guest} position={[0, HIDDEN_Y, 0]} rotation={[0, -TURN, 0]}>
          <Critter {...MASCOT} pose={opened ? 'pop' : 'idle'} scale={0.9} />
        </group>

        <group ref={lid} position={[0, H, 0]}>
          <mesh geometry={LID} material={wrapLid} position={[0, 0.2, 0]} castShadow />
          <mesh geometry={G.box} material={RIBBON} position={[0, 0.2, 0]} scale={[0.46, 0.47, W + 0.33]} />
          <mesh geometry={G.box} material={RIBBON} position={[0, 0.2, 0]} scale={[W + 0.33, 0.47, 0.46]} />
          <Bow position={[0, 0.43, 0]} scale={2.4} material={RIBBON} />
        </group>
      </group>
    </group>
  )
}
