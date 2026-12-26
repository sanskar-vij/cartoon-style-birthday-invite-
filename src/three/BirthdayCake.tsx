import { useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { G, hatMaterial, isVisibleInTree, toy } from './kit'

const PLATE = toy('#FFFFFF', 0.25)
const PLATE_RIM = toy('#FFD23F', 0.28, 0.2)
const SPONGE_A = toy('#FFE0A3', 0.68)
const SPONGE_B = toy('#FFC785', 0.68)
const FROSTING = new THREE.MeshStandardMaterial({ color: '#FFF6FA', roughness: 0.34 })
const GLAZE = new THREE.MeshStandardMaterial({ color: '#FF6B9D', roughness: 0.22 })
const WICK = toy('#2B1E1A', 0.9)
const FLAME_OUTER = new THREE.MeshBasicMaterial({ color: '#FF9F1C', transparent: true, opacity: 0.92 })
const FLAME_CORE = new THREE.MeshBasicMaterial({ color: '#FFF6A3' })
const HALO = new THREE.MeshBasicMaterial({ color: '#FFD166', transparent: true, opacity: 0.28, depthWrite: false })

const SPRINKLE_COLORS = ['#FF4D6D', '#FFD23F', '#3DDC97', '#4D96FF', '#B26BFF']
const CANDLE_ANGLES = [0, 1, 2, 3, 4].map((i) => (i / 5) * Math.PI * 2 + 0.25)
const PIPING = Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2)
const TOP_PIPING = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2)

interface BirthdayCakeProps {
  position?: [number, number, number]
  scale?: number
  onToggleCandles?: (lit: boolean, worldPos: THREE.Vector3) => void
}

/**
 * Interactive 2-tier 3D birthday cake with 5 flickering candles.
 * Tapping the cake blows out (or relights!) the candles with a bouncy squash & sparkle.
 */
export function BirthdayCake({ position = [0, 0, 0], scale = 1, onToggleCandles }: BirthdayCakeProps) {
  const root = useRef<THREE.Group>(null!)
  const flames = useRef<(THREE.Group | null)[]>([])
  const puffs = useRef<THREE.Group>(null!)
  const bounce = useRef(0)
  const smoke = useRef(0)
  const worldPos = useRef(new THREE.Vector3())
  const [lit, setLit] = useState(true)
  const canvas = useThree((state) => state.gl.domElement)
  const candleMat = hatMaterial('#4D96FF', '#FFFFFF')

  useFrame(({ clock }, delta) => {
    if (!isVisibleInTree(root.current)) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime

    if (bounce.current > 0) {
      bounce.current = Math.max(0, bounce.current - dt * 2.8)
      const s = Math.sin(bounce.current * Math.PI)
      root.current.scale.set(
        scale * (1 + s * 0.14),
        scale * (1 - s * 0.11),
        scale * (1 + s * 0.14),
      )
      root.current.position.y = position[1] + s * 0.12
    } else {
      root.current.scale.setScalar(scale)
      root.current.position.y = position[1]
    }

    // Candle flame flicker
    for (let i = 0; i < flames.current.length; i++) {
      const f = flames.current[i]
      if (!f) continue
      f.visible = lit
      if (lit) {
        const w = Math.sin(t * 14 + i * 2.1) * 0.14 + Math.cos(t * 21 + i) * 0.08
        f.scale.set(1 + w * 0.35, 1.15 + w * 0.7, 1 + w * 0.35)
        f.rotation.z = Math.sin(t * 11 + i * 1.7) * 0.14
      }
    }

    // Gentle smoke puffs rising briefly right after blowing out candles
    if (smoke.current > 0) {
      smoke.current = Math.max(0, smoke.current - dt * 1.2)
      const p = 1 - smoke.current
      puffs.current.visible = true
      puffs.current.position.y = 1.28 + p * 0.55
      puffs.current.scale.setScalar(0.5 + p * 0.8)
      puffs.current.rotation.y = p * 2.2
    } else {
      puffs.current.visible = false
    }
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    const nextLit = !lit
    setLit(nextLit)
    bounce.current = 1
    if (!nextLit) smoke.current = 1
    root.current.getWorldPosition(worldPos.current)
    onToggleCandles?.(nextLit, worldPos.current)
  }

  return (
    <group
      ref={root}
      position={position}
      scale={scale}
      onClick={handleClick}
      onPointerOver={() => (canvas.style.cursor = 'pointer')}
      onPointerOut={() => (canvas.style.cursor = '')}
    >
      {/* Cake stand */}
      <mesh geometry={G.cyl} material={PLATE} position={[0, 0.06, 0]} scale={[0.92, 0.1, 0.92]} castShadow receiveShadow />
      <mesh geometry={G.ring} material={PLATE_RIM} position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.86} />

      {/* Bottom tier */}
      <mesh geometry={G.cyl} material={SPONGE_A} position={[0, 0.36, 0]} scale={[0.74, 0.5, 0.74]} castShadow receiveShadow />
      <mesh geometry={G.cyl} material={FROSTING} position={[0, 0.58, 0]} scale={[0.77, 0.14, 0.77]} castShadow />
      {PIPING.map((a, i) => (
        <mesh
          key={i}
          geometry={G.ball}
          material={i % 2 === 0 ? FROSTING : GLAZE}
          position={[Math.cos(a) * 0.74, 0.14, Math.sin(a) * 0.74]}
          scale={0.095}
        />
      ))}

      {/* Top tier */}
      <mesh geometry={G.cyl} material={SPONGE_B} position={[0, 0.8, 0]} scale={[0.5, 0.42, 0.5]} castShadow />
      <mesh geometry={G.cyl} material={GLAZE} position={[0, 0.98, 0]} scale={[0.53, 0.12, 0.53]} castShadow />
      {TOP_PIPING.map((a, i) => (
        <group key={i}>
          <mesh
            geometry={G.ball}
            material={FROSTING}
            position={[Math.cos(a) * 0.5, 0.63, Math.sin(a) * 0.5]}
            scale={0.075}
          />
          {/* Frosting drips */}
          <mesh
            geometry={G.arm}
            material={GLAZE}
            position={[Math.cos(a) * 0.51, 0.89 - (i % 2) * 0.04, Math.sin(a) * 0.51]}
            scale={[0.38, 0.35 + (i % 3) * 0.12, 0.38]}
          />
        </group>
      ))}

      {/* Sprinkles on top */}
      {CANDLE_ANGLES.map((a, i) => (
        <mesh
          key={i}
          geometry={G.ball}
          material={toy(SPRINKLE_COLORS[i], 0.35)}
          position={[Math.cos(a + 0.3) * 0.38, 1.045, Math.sin(a + 0.3) * 0.38]}
          rotation={[0, a, 0]}
          scale={[0.045, 0.024, 0.024]}
        />
      ))}

      {/* 5 Birthday Candles */}
      {CANDLE_ANGLES.map((a, i) => {
        const cx = Math.cos(a) * 0.25
        const cz = Math.sin(a) * 0.25
        return (
          <group key={i} position={[cx, 1.04, cz]}>
            <mesh geometry={G.cyl} material={candleMat} position={[0, 0.15, 0]} scale={[0.042, 0.3, 0.042]} castShadow />
            <mesh geometry={G.cyl} material={WICK} position={[0, 0.32, 0]} scale={[0.008, 0.05, 0.008]} />
            <group
              ref={(g) => {
                flames.current[i] = g
              }}
              position={[0, 0.39, 0]}
            >
              <mesh geometry={G.sphere} material={HALO} scale={0.14} />
              <mesh geometry={G.sphere} material={FLAME_OUTER} scale={[0.042, 0.08, 0.042]} />
              <mesh geometry={G.sphere} material={FLAME_CORE} position={[0, -0.015, 0]} scale={[0.022, 0.045, 0.022]} />
            </group>
          </group>
        )
      })}

      {/* Blow-out puff cloud */}
      <group ref={puffs} visible={false} position={[0, 1.32, 0]}>
        {CANDLE_ANGLES.map((a, i) => (
          <mesh
            key={i}
            geometry={G.ball}
            material={PLATE}
            position={[Math.cos(a) * 0.25, (i % 2) * 0.06, Math.sin(a) * 0.25]}
            scale={0.07}
          />
        ))}
      </group>
    </group>
  )
}
