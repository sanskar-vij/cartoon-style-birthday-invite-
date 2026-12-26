import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { MAX_ASPECT, PAGE_COUNT, TAN_H, stageMetrics, type Motion, type Rsvp } from '../layout'
import { BirthdayCake } from './BirthdayCake'
import { Confetti, type ConfettiApi } from './Confetti'
import { BEAR, BUNNY, Critter, MASCOT } from './Critter'
import { GiftBox } from './GiftBox'
import {
  Balloon,
  Bunting,
  Cloud,
  FloatingStar,
  Gift,
  NumberBalloon,
  Palm,
  ParkTree,
  Pavilion,
  Riser,
  SteppingPath,
} from './Props'
import { G, grassTexture, rng, toy } from './kit'

/* ------------------------------------------------------------------ */
/* Camera shots: one per page                                          */
/* ------------------------------------------------------------------ */

interface Shot {
  /** World point the camera orbits and looks at. */
  focus: THREE.Vector3
  /** World width visible across the 100u design column: [short stage, tall stage]. */
  span: [number, number]
  yaw: number
  pitch: number
  /** Where the focus point sits on screen, in u: right of centre / up from the bottom. */
  ax: number
  ay: [number, number]
}

/** Stations sit 13 units apart along X; the camera glides from one to the next. */
const GAP = 13

const SHOTS: Shot[] = [
  { focus: new THREE.Vector3(0, 1.25, 0), span: [5.5, 4.9], yaw: -8, pitch: 9, ax: 0, ay: [66, 74] },
  { focus: new THREE.Vector3(GAP, 1.15, 0), span: [5.8, 5.25], yaw: 7, pitch: 7, ax: 0, ay: [56, 66] },
  { focus: new THREE.Vector3(GAP * 2, 1.05, 0), span: [7.8, 5.7], yaw: -6, pitch: 8, ax: 0, ay: [32.5, 46] },
  { focus: new THREE.Vector3(GAP * 3, 1.05, 0), span: [6.4, 5.8], yaw: -9, pitch: 8, ax: 22, ay: [38, 42] },
]

const { lerp, damp, degToRad, radToDeg, clamp } = THREE.MathUtils

/** Quintic smootherstep (zero velocity & acceleration at both ends of a shot). */
const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/* ------------------------------------------------------------------ */
/* Sky, light, land                                                    */
/* ------------------------------------------------------------------ */

const HORIZON = '#D8F3FF'

function Sky() {
  const ref = useRef<THREE.Mesh>(null!)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color('#2F9BF2') },
          mid: { value: new THREE.Color('#86D3FF') },
          low: { value: new THREE.Color(HORIZON) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 top;
          uniform vec3 mid;
          uniform vec3 low;
          varying vec3 vDir;
          void main() {
            float h = normalize(vDir).y;
            vec3 c = mix(low, mid, smoothstep(-0.02, 0.2, h));
            c = mix(c, top, smoothstep(0.16, 0.7, h));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  )

  // The dome rides along with the camera so the horizon never gets closer.
  useFrame(({ camera }) => ref.current.position.copy(camera.position))

  return <mesh ref={ref} geometry={G.sphere} material={material} scale={300} frustumCulled={false} renderOrder={-10} />
}

/** Studio-style reflections so balloons and foil have something to shine with. No network needed. */
function Reflections() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const texture = pmrem.fromScene(room, 0.04).texture
    room.dispose()
    scene.environment = texture
    scene.environmentIntensity = 0.62
    return () => {
      scene.environment = null
      texture.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])

  return null
}

const HILL_NEAR = toy('#72CB4F', 1)
const HILL_FAR = toy('#8BDA67', 1)

// x, y, z, sx, sy, sz, far?
const HILLS: [number, number, number, number, number, number, number][] = [
  [-12, -5.4, -27, 16, 9, 11, 1],
  [7, -7.4, -36, 21, 12.4, 12, 1],
  [25, -5.2, -29, 15, 8.8, 10, 1],
  [42, -7.6, -37, 22, 13, 12, 1],
  [58, -5.2, -28, 15, 9, 10, 1],
  [-5, -1.75, -9, 5.2, 2.5, 4, 0],
  [6.5, -2.0, -10, 6.2, 2.8, 4.4, 0],
  [19.5, -1.8, -9.5, 5.6, 2.6, 4, 0],
  [32.5, -2.0, -10.5, 6.4, 2.9, 4.4, 0],
  [45.5, -1.8, -9.5, 5.6, 2.6, 4, 0],
]

function Land() {
  const grass = useMemo(() => new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.94 }), [])

  return (
    <>
      <mesh material={grass} position={[20, 0, -70]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[440, 260]} />
      </mesh>
      <SteppingPath />
      {HILLS.map(([x, y, z, sx, sy, sz, far], i) => (
        <mesh key={i} geometry={G.sphere} material={far ? HILL_FAR : HILL_NEAR} position={[x, y, z]} scale={[sx, sy, sz]} receiveShadow />
      ))}
    </>
  )
}

const TUFTS = 170
const FLOWERS = 90
const WHITE = toy('#FFFFFF', 1)
const POLLEN = toy('#FFB800', 0.7)

/** Grass tufts and daisies scattered along the whole route: three draw calls in total. */
function Flora() {
  const tufts = useRef<THREE.InstancedMesh>(null!)
  const petals = useRef<THREE.InstancedMesh>(null!)
  const hearts = useRef<THREE.InstancedMesh>(null!)

  useLayoutEffect(() => {
    const random = rng(11)
    const o = new THREE.Object3D()
    const color = new THREE.Color()

    const greens = ['#5FBE45', '#69C74C', '#63C247', '#57B43F']
    for (let i = 0; i < TUFTS; i++) {
      const s = 0.09 + random() * 0.1
      o.position.set(-7 + random() * 54, 0, -8 + random() * 11.5)
      o.rotation.set(0, random() * 6.28, 0)
      o.scale.set(s * 0.72, s * 1.45, s * 0.72)
      o.updateMatrix()
      tufts.current.setMatrixAt(i, o.matrix)
      tufts.current.setColorAt(i, color.set(greens[i % greens.length]))
    }

    const blooms = ['#FFFFFF', '#FFE45C', '#FF9CC2', '#FFFFFF', '#FFB36B']
    o.rotation.set(0, 0, 0)
    for (let i = 0; i < FLOWERS; i++) {
      const x = -7 + random() * 54
      const z = -6 + random() * 9.2
      const s = 0.065 + random() * 0.045
      o.position.set(x, 0.035, z)
      o.rotation.set(0, random() * 6.28, 0)
      o.scale.setScalar(s)
      o.updateMatrix()
      petals.current.setMatrixAt(i, o.matrix)
      petals.current.setColorAt(i, color.set(blooms[i % blooms.length]))
      o.position.set(x, 0.06, z)
      o.rotation.set(0, 0, 0)
      o.scale.setScalar(s * 0.36)
      o.updateMatrix()
      hearts.current.setMatrixAt(i, o.matrix)
    }

    for (const m of [tufts.current, petals.current, hearts.current]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      m.computeBoundingSphere()
    }
  }, [])

  return (
    <>
      <instancedMesh ref={tufts} args={[G.tuft, WHITE, TUFTS]} receiveShadow />
      <instancedMesh ref={petals} args={[G.flower, WHITE, FLOWERS]} />
      <instancedMesh ref={hearts} args={[G.ball, POLLEN, FLOWERS]} />
    </>
  )
}

// x, y, z, scale
const CLOUDS: [number, number, number, number][] = [
  [-7, 9, -24, 1.7],
  [2.5, 12.5, -32, 2.3],
  [-2.5, 6.6, -30, 1.3],
  [9, 8, -26, 1.5],
  [15, 11.5, -30, 2.0],
  [20, 7, -34, 1.6],
  [24.5, 13, -36, 2.4],
  [29, 8.2, -25, 1.4],
  [35, 11, -30, 2.1],
  [41, 7.2, -27, 1.5],
  [45, 12.5, -34, 2.2],
  [51, 9, -28, 1.7],
]

// x, z, scale, lean, turn
const PALMS: [number, number, number, number, number][] = [
  [-5.0, -5.6, 1.35, 0.65, 0.2],
  [5.1, -7.2, 1.6, -0.75, 1.1],
  [8.6, -4.6, 1.25, 0.55, 2.0],
  [17.6, -6.4, 1.55, -0.65, 0.6],
  [21.3, -5.0, 1.3, 0.6, 2.6],
  [30.6, -6.8, 1.6, -0.65, 1.4],
  [44.0, -6.0, 1.45, -0.6, 2.2],
  [48, -8, 1.65, 0.65, 1.0],
]

// x, z, scale, turn
const PARK_TREES: [number, number, number, number][] = [
  [-3.4, -7.4, 1.1, 0.4],
  [3.5, -5.8, 0.92, 1.7],
  [10.2, -7.8, 1.18, 2.4],
  [16.0, -4.9, 0.85, 0.8],
  [23.5, -7.4, 1.15, 3.1],
  [29.1, -5.3, 0.92, 1.1],
  [33.2, -7.6, 1.12, 2.0],
  [41.8, -5.5, 0.9, 0.3],
]

// x, z, colour, speed, phase
const RISERS: [number, number, string, number, number][] = [
  [3, -5, '#FF7AB6', 0.05, 0.1],
  [9.5, -7, '#FFD23F', 0.042, 0.55],
  [11, -5, '#4D96FF', 0.055, 0.8],
  [15.5, -6, '#FF4D6D', 0.047, 0.3],
  [13.5, -8.5, '#3DDC97', 0.04, 0.65],
  [22, -6, '#B26BFF', 0.05, 0.2],
  [29.5, -6, '#FFD23F', 0.045, 0.9],
  [36, -7, '#FF7AB6', 0.05, 0.45],
  [42.5, -6, '#4D96FF', 0.043, 0.7],
]

/* ------------------------------------------------------------------ */
/* World                                                               */
/* ------------------------------------------------------------------ */

interface WorldProps {
  motion: RefObject<Motion>
  opened: boolean
  rsvp: Rsvp
  reduced: boolean
  isMobile: boolean
  burstTick: number
  onOpen: () => void
  onCritterTap?: () => void
  onPropTap?: (variant: number) => void
  onCandleToggle?: (lit: boolean) => void
}

export function World({
  motion,
  opened,
  rsvp,
  reduced,
  isMobile,
  burstTick,
  onOpen,
  onCritterTap,
  onPropTap,
  onCandleToggle,
}: WorldProps) {
  const sun = useRef<THREE.DirectionalLight>(null!)
  const stations = useRef<(THREE.Group | null)[]>([])
  const clouds = useRef<(THREE.Group | null)[]>([])
  const palms = useRef<(THREE.Group | null)[]>([])
  const parkTrees = useRef<(THREE.Group | null)[]>([])
  const risers = useRef<(THREE.Group | null)[]>([])
  const confetti = useRef<ConfettiApi>(null)
  const focus = useMemo(() => new THREE.Vector3(), [])
  const rain = useRef(0)
  const lastRsvp = useRef(rsvp)
  const lastBurst = useRef(burstTick)

  // Lid pops -> paper fountain out of the box.
  useEffect(() => {
    if (!opened) return
    const id = window.setTimeout(() => confetti.current?.burst(0, 2.6, 0, 145, 1.15), 140)
    return () => window.clearTimeout(id)
  }, [opened])

  // A fresh "I'll be there" earns a celebration (not replayed for a saved answer).
  useEffect(() => {
    if (rsvp === 'yes' && lastRsvp.current !== 'yes') confetti.current?.burst(GAP * 3, 2.2, 0.5, 130, 1)
    lastRsvp.current = rsvp
  }, [rsvp])

  // Party popper button fires a confetti fountain at whichever station is in view.
  useEffect(() => {
    if (burstTick === lastBurst.current) return
    lastBurst.current = burstTick
    const idx = clamp(Math.round(motion.current.page), 0, PAGE_COUNT - 1)
    confetti.current?.burst(GAP * idx, 2.3, 0.4, 115, 1.05)
  }, [burstTick, motion])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const m = motion.current
    const { width, height } = state.size
    const { u, k } = stageMetrics(width, height)

    // Smooth quintic interpolation between camera stations.
    const p = clamp(m.progress, 0, PAGE_COUNT - 1)
    const overshoot = m.progress - p
    const i = Math.min(Math.floor(p), PAGE_COUNT - 2)
    const rawT = p - i
    const t = smootherstep(rawT)
    const a = SHOTS[i]
    const b = SHOTS[i + 1]
    const bulge = reduced ? 0 : Math.sin(Math.PI * t)

    // Gentle idle sway + mouse/touch parallax keep the diorama feeling deep and tactile.
    m.sx = damp(m.sx, m.px, 4, dt)
    m.sy = damp(m.sy, m.py, 4, dt)
    const time = state.clock.elapsedTime
    const swayYaw = reduced ? 0 : Math.sin(time * 0.33) * 1.4 + m.sx * 4.5
    const swayPitch = reduced ? 0 : Math.cos(time * 0.27) * 0.55 - m.sy * 2.2

    focus.lerpVectors(a.focus, b.focus, t)
    const span = lerp(lerp(a.span[0], a.span[1], k), lerp(b.span[0], b.span[1], k), t)
    const distance = (span / (2 * TAN_H)) * (1 + 0.22 * bulge)
    const yaw = degToRad(lerp(a.yaw, b.yaw, t) + overshoot * 28 + swayYaw)
    const pitch = degToRad(lerp(a.pitch, b.pitch, t) + bulge * 4.2 + swayPitch)

    const camera = state.camera as THREE.PerspectiveCamera
    camera.position.set(
      focus.x + distance * Math.sin(yaw) * Math.cos(pitch),
      focus.y + distance * Math.sin(pitch) + bulge * 0.35,
      focus.z + distance * Math.cos(yaw) * Math.cos(pitch),
    )
    camera.lookAt(focus)

    // Fixed horizontal field of view: every phone sees the same width of world.
    camera.fov = radToDeg(2 * Math.atan(TAN_H / Math.min(width / height, MAX_ASPECT)))

    // Lens shift pins the subject to the same spot the HTML layout expects,
    // without tilting the camera (verticals stay vertical).
    const ax = lerp(a.ax, b.ax, t)
    const ay = lerp(lerp(a.ay[0], a.ay[1], k), lerp(b.ay[0], b.ay[1], k), t)
    camera.setViewOffset(width, height, -ax * u, ay * u - height / 2, width, height)

    // The sun (and its shadow box) follows the action.
    sun.current.position.set(focus.x + 4.5, 10, focus.z + 6.5)
    sun.current.target.position.set(focus.x, 0, focus.z)
    sun.current.target.updateMatrixWorld()

    for (let s = 0; s < PAGE_COUNT; s++) {
      const group = stations.current[s]
      if (group) group.visible = Math.abs(m.progress - s) < 1.2
    }

    // Cull distant clouds, palms, and risers outside the active camera frustum.
    for (let c = 0; c < CLOUDS.length; c++) {
      const g = clouds.current[c]
      if (g) g.visible = Math.abs(CLOUDS[c][0] - focus.x) < 26
    }
    for (let pl = 0; pl < PALMS.length; pl++) {
      const g = palms.current[pl]
      if (g) g.visible = Math.abs(PALMS[pl][0] - focus.x) < 22
    }
    for (let pt = 0; pt < PARK_TREES.length; pt++) {
      const g = parkTrees.current[pt]
      if (g) g.visible = Math.abs(PARK_TREES[pt][0] - focus.x) < 22
    }
    for (let r = 0; r < RISERS.length; r++) {
      const g = risers.current[r]
      if (g) g.visible = Math.abs(RISERS[r][0] - focus.x) < 18
    }

    // Confetti drifts down over the celebration page.
    const rainStep = isMobile ? 0.14 : 0.1
    if (!reduced && Math.abs(m.progress - 1) < 0.55) {
      rain.current += dt
      while (rain.current > rainStep) {
        rain.current -= rainStep
        confetti.current?.drop(GAP + (Math.random() - 0.5) * 5.4, 5.2 + Math.random() * 1.4, -2 + Math.random() * 3.4)
      }
    }
  })

  const hold = (index: number) => (group: THREE.Group | null) => {
    stations.current[index] = group
  }

  const handleCritterTap = (worldPos: THREE.Vector3) => {
    confetti.current?.burst(worldPos.x, worldPos.y + 1.4, worldPos.z, 36, 0.7)
    onCritterTap?.()
  }

  const handlePropTap = (variant: number) => (worldPos: THREE.Vector3) => {
    confetti.current?.burst(worldPos.x, worldPos.y + 0.15, worldPos.z, 26, 0.62)
    onPropTap?.(variant)
  }

  const handleCandles = (lit: boolean, worldPos: THREE.Vector3) => {
    confetti.current?.burst(worldPos.x, worldPos.y + 1.2, worldPos.z, lit ? 30 : 65, 0.8)
    onCandleToggle?.(lit)
  }

  return (
    <>
      <Reflections />
      <fog attach="fog" args={[HORIZON, 30, 115]} />
      <Sky />

      <hemisphereLight args={['#E0F4FF', '#8FD46A', 1.15]} />
      <directionalLight
        ref={sun}
        color="#FFF3DC"
        intensity={2.6}
        castShadow
        shadow-mapSize={isMobile ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-6.5, 6.5, 6.5, -6.5, 1, 30]} />
      </directionalLight>

      <Land />
      <Flora />
      {CLOUDS.map(([x, y, z, s], i) => (
        <group
          key={i}
          ref={(g) => {
            clouds.current[i] = g
          }}
        >
          <Cloud position={[x, y, z]} scale={s} phase={i * 1.7} />
        </group>
      ))}
      {PALMS.map(([x, z, s, lean, turn], i) => (
        <group
          key={i}
          ref={(g) => {
            palms.current[i] = g
          }}
        >
          <Palm
            position={[x, 0, z]}
            scale={s}
            lean={lean}
            turn={turn}
            phase={i * 0.9}
            castShadow={!isMobile || Math.abs(z) < 7}
            onTap={handlePropTap(i)}
          />
        </group>
      ))}
      {PARK_TREES.map(([x, z, s, turn], i) => (
        <group
          key={`tree-${i}`}
          ref={(g) => {
            parkTrees.current[i] = g
          }}
        >
          <ParkTree
            position={[x, 0, z]}
            scale={s}
            turn={turn}
            phase={i * 1.1}
            castShadow={!isMobile || Math.abs(z) < 7}
            onTap={handlePropTap(i + 2)}
          />
        </group>
      ))}
      {RISERS.map(([x, z, color, speed, phase], i) => (
        <group
          key={i}
          ref={(g) => {
            risers.current[i] = g
          }}
        >
          <Riser x={x} z={z} color={color} speed={speed} phase={phase} />
        </group>
      ))}

      {/* 1 · The invitation: a present waiting to be opened */}
      <group ref={hold(0)}>
        <GiftBox opened={opened} onOpen={onOpen} />
        <Balloon position={[1.55, 0, -0.9]} color="#FF4D6D" size={0.5} length={2.85} lean={-0.2} phase={0.3} onTap={handlePropTap(0)} />
        <Balloon position={[1.6, 0, -1.0]} color="#FFD23F" size={0.46} length={3.5} lean={-0.02} phase={1.7} onTap={handlePropTap(1)} />
        <Balloon position={[-1.6, 0, -0.9]} color="#3DA5FF" size={0.48} length={3.1} lean={0.14} phase={2.4} onTap={handlePropTap(2)} />
        <FloatingStar position={[-1.55, 2.3, 0.35]} scale={0.22} phase={0.4} onTap={handlePropTap(3)} />
        <FloatingStar position={[1.55, 2.45, 0.25]} scale={0.24} phase={2.0} onTap={handlePropTap(4)} />
      </group>

      {/* 2 · The celebration: host, friends, bunting & interactive birthday cake */}
      <group ref={hold(1)} position={[GAP, 0, 0]}>
        <Bunting from={[-2.6, -1.8]} to={[2.6, -1.8]} poleHeight={3.45} sag={0.48} flags={10} />
        <Critter {...MASCOT} pose="cheer" position={[-0.25, 0, 0.45]} scale={1.08} onTap={handleCritterTap} />
        <Critter {...BUNNY} pose="cheer" phase={1.3} position={[-1.5, 0, -0.35]} rotation={[0, 0.32, 0]} scale={0.82} onTap={handleCritterTap} />
        <Critter {...BEAR} pose="cheer" phase={2.6} position={[1.45, 0, -0.4]} rotation={[0, -0.32, 0]} scale={0.82} onTap={handleCritterTap} />
        <BirthdayCake position={[0.92, 0, 1.15]} scale={0.76} onToggleCandles={handleCandles} />
        <NumberBalloon position={[1.85, 0, -1.15]} length={2.55} onTap={handlePropTap(5)} />
        <Balloon position={[-1.8, 0, -1.25]} color="#FF7AB6" size={0.5} length={2.9} lean={0.12} phase={0.9} onTap={handlePropTap(1)} />
        <Balloon position={[-1.5, 0, -1.55]} color="#4D96FF" size={0.46} length={3.5} lean={0.02} phase={2.2} onTap={handlePropTap(3)} />
        <FloatingStar position={[-0.35, 3.05, 0.1]} scale={0.24} phase={1.1} onTap={handlePropTap(4)} />
      </group>

      {/* 3 · The details: host among interactive presents */}
      <group ref={hold(2)} position={[GAP * 2, 0, 0]}>
        <Bunting from={[-2.8, -1.9]} to={[2.8, -1.9]} poleHeight={3.4} sag={0.45} flags={9} phase={1.4} />
        <Critter {...MASCOT} pose="idle" phase={0.4} onTap={handleCritterTap} />
        <Gift position={[-1.5, 0, -0.3]} size={[0.95, 0.85, 0.95]} color="#FFD23F" ribbon="#FF5B4D" rotation={0.35} onTap={handlePropTap(0)} />
        <Gift position={[1.5, 0, -0.25]} size={[1.05, 1.0, 1.05]} color="#3D8BFF" ribbon="#FF7AB6" rotation={-0.3} onTap={handlePropTap(1)} />
        <Gift position={[-1.05, 0, 0.8]} size={[0.5, 0.42, 0.5]} color="#7B4DFF" ribbon="#FFD93B" rotation={-0.2} onTap={handlePropTap(2)} />
        <Gift position={[1.15, 0, 0.9]} size={[0.55, 0.48, 0.55]} color="#FF7AB6" ribbon="#FFFFFF" rotation={0.5} onTap={handlePropTap(3)} />
        <FloatingStar position={[0, 2.7, 0.2]} scale={0.24} phase={0.8} onTap={handlePropTap(5)} />
      </group>

      {/* 4 · RSVP: host waves by the venue & Goa shoreline */}
      <group ref={hold(3)} position={[GAP * 3, 0, 0]}>
        <Critter
          {...MASCOT}
          pose={rsvp === 'yes' ? 'cheer' : rsvp === 'no' ? 'shy' : 'wave'}
          phase={0.9}
          rotation={[0, -0.32, 0]}
          onTap={handleCritterTap}
        />
        <Gift position={[1.02, 0, -0.55]} size={[0.6, 0.52, 0.6]} color="#7B4DFF" ribbon="#FFD93B" rotation={0.4} onTap={handlePropTap(2)} />
        <Balloon position={[1.1, 0, -0.6]} color="#FFD23F" size={0.42} length={2.5} lean={-0.08} phase={1.1} onTap={handlePropTap(4)} />
        <FloatingStar position={[-0.85, 2.25, 0.2]} scale={0.22} phase={2.1} onTap={handlePropTap(5)} />
        {/* The Palm Pavilion, framed by its palms & Goa coastline */}
        <Pavilion position={[-3.2, 0, -20]} scale={1.15} />
        <Palm position={[-7.0, 0, -20.5]} scale={1.85} lean={-0.45} phase={2.1} castShadow={false} onTap={handlePropTap(1)} />
        <Palm position={[0.6, 0, -19.5]} scale={1.75} lean={0.45} phase={4.3} castShadow={false} onTap={handlePropTap(3)} />
      </group>

      <Confetti ref={confetti} />
    </>
  )
}
