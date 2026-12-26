import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  balloonGeometry,
  flowerGeometry,
  grassClumpGeometry,
  palmFrondGeometry,
  parkCanopyGeometry,
  parkTrunkGeometry,
} from './shapes'

const materials = new Map<string, THREE.MeshStandardMaterial>()

/** Soft vinyl-toy material, cached per colour so the whole scene shares a handful of programs. */
export function toy(color: string, roughness = 0.5, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`
  let material = materials.get(key)
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness, metalness })
    materials.set(key, material)
  }
  return material
}

/** Smooth 5-pointed star extruded in 3D for party toppers and floating charms. */
function makeStarGeometry() {
  const shape = new THREE.Shape()
  const outer = 1
  const inner = 0.46
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 8,
  })
  geo.center()
  return geo
}

/** Unit geometries, scaled per mesh. Everything in the scene is built from these. */
export const G = {
  sphere: new THREE.SphereGeometry(1, 28, 18),
  ball: new THREE.SphereGeometry(1, 16, 10),
  cone: new THREE.ConeGeometry(1, 1, 20),
  tuft: grassClumpGeometry(),
  flower: flowerGeometry(),
  balloon: balloonGeometry(),
  palmFrond: palmFrondGeometry(),
  parkTrunk: parkTrunkGeometry(),
  parkCanopy: parkCanopyGeometry(),
  roof: new THREE.ConeGeometry(1, 1, 8),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
  box: new THREE.BoxGeometry(1, 1, 1),
  rbox: new RoundedBoxGeometry(1, 1, 1, 4, 0.09),
  arm: new THREE.CapsuleGeometry(0.105, 0.3, 6, 14),
  ear: new THREE.CapsuleGeometry(0.11, 0.46, 6, 14),
  loop: new THREE.TorusGeometry(0.17, 0.055, 10, 24),
  ring: new THREE.TorusGeometry(1, 0.16, 8, 28),
  disc: new THREE.CircleGeometry(1, 24),
  smile: new THREE.CircleGeometry(1, 20, Math.PI, Math.PI),
  star: makeStarGeometry(),
  pennant: new THREE.ConeGeometry(0.16, 0.34, 3),
}

/** Small deterministic PRNG so scattered scenery is identical on every load. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const textures = new Map<string, THREE.CanvasTexture>()
const hatMaterials = new Map<string, THREE.MeshStandardMaterial>()

/** Cached striped party-hat material shared across critters. */
export function hatMaterial(a: string, b: string): THREE.MeshStandardMaterial {
  const key = `${a}|${b}`
  let material = hatMaterials.get(key)
  if (!material) {
    material = new THREE.MeshStandardMaterial({ map: stripes(a, b), roughness: 0.5 })
    hatMaterials.set(key, material)
  }
  return material
}

/** Fast ancestor visibility check so off-screen stations skip useFrame work. */
export function isVisibleInTree(obj: THREE.Object3D | null): boolean {
  let cur: THREE.Object3D | null = obj
  while (cur) {
    if (!cur.visible) return false
    cur = cur.parent
  }
  return true
}

/** Tileable diagonal stripes; wraps a cone into a classic spiral party hat. */
export function stripes(a: string, b: string): THREE.CanvasTexture {
  const key = `stripes|${a}|${b}`
  let texture = textures.get(key)
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = a
    ctx.fillRect(0, 0, 64, 64)
    ctx.fillStyle = b
    for (let i = -2; i < 4; i++) {
      const x = i * 32
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 16, 0)
      ctx.lineTo(x + 80, 64)
      ctx.lineTo(x + 64, 64)
      ctx.closePath()
      ctx.fill()
    }
    texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(3, 1)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    textures.set(key, texture)
  }
  return texture
}

/** Seamless painterly meadow texture so the ground feels lush and dimensional instead of flat. */
export function grassTexture(): THREE.CanvasTexture {
  const key = 'grass-meadow'
  let texture = textures.get(key)
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#7bd456'
    ctx.fillRect(0, 0, 256, 256)

    const rand = rng(42)
    // Soft organic tonal patches
    for (let i = 0; i < 70; i++) {
      const x = rand() * 256
      const y = rand() * 256
      const r = 14 + rand() * 28
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, i % 2 === 0 ? 'rgba(148, 228, 102, 0.32)' : 'rgba(92, 186, 62, 0.24)')
      g.addColorStop(1, 'rgba(123, 212, 86, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    // Crisp sunlit grass blade flecks wrapped on edges
    for (let i = 0; i < 220; i++) {
      const x = rand() * 256
      const y = rand() * 256
      const w = 1.5 + rand() * 2
      const h = 4 + rand() * 7
      ctx.fillStyle = i % 3 === 0 ? 'rgba(176, 240, 122, 0.38)' : 'rgba(72, 168, 48, 0.28)'
      ctx.fillRect(x, y, w, h)
    }

    texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(60, 36)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    textures.set(key, texture)
  }
  return texture
}

/** Polka-dot pattern texture for the celebratory party rug / gift wrapping accents. */
export function polkaTexture(base: string, dot: string, repeat = 4): THREE.CanvasTexture {
  const key = `polka|${base}|${dot}|${repeat}`
  let texture = textures.get(key)
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 64, 64)
    ctx.fillStyle = dot
    for (const [cx, cy] of [
      [16, 16],
      [48, 48],
    ]) {
      ctx.beginPath()
      ctx.arc(cx, cy, 8, 0, Math.PI * 2)
      ctx.fill()
    }
    texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(repeat, repeat)
    texture.colorSpace = THREE.SRGBColorSpace
    textures.set(key, texture)
  }
  return texture
}

/** Soft radial contact shadow texture for grounded 3D weight at near-zero GPU cost. */
export function shadowDiscTexture(): THREE.CanvasTexture {
  const key = 'contact-shadow'
  let texture = textures.get(key)
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')!
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
    grad.addColorStop(0, 'rgba(18, 46, 22, 0.34)')
    grad.addColorStop(0.55, 'rgba(18, 46, 22, 0.16)')
    grad.addColorStop(1, 'rgba(18, 46, 22, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
    texture = new THREE.CanvasTexture(canvas)
    textures.set(key, texture)
  }
  return texture
}
