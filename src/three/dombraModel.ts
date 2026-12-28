import * as THREE from 'three'
import { hornPoints } from '../lib/ornament'

/** Домбыраның геометриясы мен материалдары. Бәрі кодпен салынады, сыртқы модель жоқ. */

const BODY_BOTTOM = -2.55
const BODY_HEIGHT = 2.25
export const NUT_Y = 2.95
const BRIDGE_Y = -1.92
const TAIL_Y = BODY_BOTTOM + 0.03
export const STRING_X = [-0.043, 0.043]

/** Шанақтың жарты пішіні: [ені, биіктігі 0..1]. */
const OUTLINE: [number, number][] = [
  [0.02, 0], [0.3, 0.018], [0.53, 0.09], [0.69, 0.21], [0.745, 0.34], [0.7, 0.48],
  [0.585, 0.62], [0.44, 0.745], [0.3, 0.86], [0.195, 0.945], [0.13, 1],
]
const outline = new THREE.CatmullRomCurve3(
  OUTLINE.map(([x, y]) => new THREE.Vector3(x, BODY_BOTTOM + y * BODY_HEIGHT, 0)),
).getSpacedPoints(90)

const random = (() => {
  let seed = 7
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
})()

function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void, color = true) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  if (color) texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, tones: string[], bend: number) {
  for (let i = 0; i < count; i++) {
    const x = random() * w
    const phase = random() * 6
    ctx.strokeStyle = tones[Math.floor(random() * tones.length)]
    ctx.globalAlpha = 0.05 + random() * 0.2
    ctx.lineWidth = 0.6 + random() * 2.4
    ctx.beginPath()
    for (let y = 0; y <= h; y += 32) ctx.lineTo(x + Math.sin(y / 260 + phase) * bend, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

const TEX_W = 1024
const TEX_H = 1440
const HALF = 0.8
const tx = (x: number) => ((x / HALF + 1) / 2) * TEX_W
const ty = (y: number) => (1 - (y - BODY_BOTTOM) / BODY_HEIGHT) * TEX_H

function soundboardTexture() {
  return canvasTexture(TEX_W, TEX_H, (ctx) => {
    ctx.fillStyle = '#b8783a'
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    grain(ctx, TEX_W, TEX_H, 420, ['#e2a75c', '#7d4a1d', '#d89a50', '#5f3513'], 5)

    const glow = ctx.createRadialGradient(tx(0), ty(-1.75), 40, tx(0), ty(-1.6), 640)
    glow.addColorStop(0, 'rgba(255,206,126,.42)')
    glow.addColorStop(1, 'rgba(255,190,100,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, TEX_W, TEX_H)

    const edge = new Path2D()
    outline.forEach((p, i) => (i ? edge.lineTo(tx(p.x), ty(p.y)) : edge.moveTo(tx(p.x), ty(p.y))))
    ;[...outline].reverse().forEach((p) => edge.lineTo(tx(-p.x), ty(p.y)))
    edge.closePath()
    // Жиегіне қарай қараятын лак.
    for (let i = 0; i < 22; i++) {
      ctx.strokeStyle = 'rgba(38,16,4,.085)'
      ctx.lineWidth = 12 + i * 13
      ctx.stroke(edge)
    }
    ctx.strokeStyle = '#e3c07a'
    ctx.lineWidth = 34
    ctx.stroke(edge)
    ctx.strokeStyle = '#1b0c04'
    ctx.lineWidth = 24
    ctx.stroke(edge)

    // Қошқар мүйіз: шанақтың төменгі бөлігіндегі сүйек өрнек.
    const horn = (cx: number, cy: number, height: number, radius: number, rotation: number, width: number) => {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(rotation)
      for (const side of [1, -1] as const) {
        ctx.beginPath()
        hornPoints(height, radius, side).forEach(([x, y]) => ctx.lineTo(x, y))
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.strokeStyle = 'rgba(40,16,4,.8)'
        ctx.lineWidth = width + 5
        ctx.stroke()
        ctx.strokeStyle = '#ecca86'
        ctx.lineWidth = width
        ctx.stroke()
      }
      ctx.restore()
    }
    const holeY = ty(-1.12)
    horn(tx(0), holeY - 105, 60, 46, 0, 8)
    horn(tx(0), holeY + 105, 46, 38, Math.PI, 7)
    horn(tx(0) - 100, holeY, 42, 34, -Math.PI / 2, 6)
    horn(tx(0) + 100, holeY, 42, 34, Math.PI / 2, 6)
    for (const [r, w] of [[84, 4], [72, 9]] as const) {
      ctx.beginPath()
      ctx.arc(tx(0), holeY, r, 0, Math.PI * 2)
      ctx.strokeStyle = '#ecca86'
      ctx.lineWidth = w
      ctx.stroke()
    }
  })
}

function woodTexture(base: string, tones: string[]) {
  const texture = canvasTexture(512, 1024, (ctx) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 512, 1024)
    grain(ctx, 512, 1024, 300, tones, 9)
  })
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

const bumpTexture = () => {
  const texture = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, 512, 512)
    grain(ctx, 512, 512, 260, ['#fff', '#000'], 2)
  }, false)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

type Vertex = { p: [number, number, number]; uv: [number, number] }

function gridGeometry(rows: number, cols: number, at: (row: number, col: number) => Vertex, flip = false) {
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const v = at(r, c)
      position.push(...v.p)
      uv.push(...v.uv)
      if (r < rows && c < cols) {
        const a = r * (cols + 1) + c
        const b = a + cols + 1
        index.push(...(flip ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1]))
      }
    }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

const domeZ = (x: number, w: number) => 0.045 * (1 - (x / w) ** 2) * Math.min(1, w / 0.4)

function soundboardGeometry() {
  const cols = 24
  return gridGeometry(outline.length - 1, cols, (r, c) => {
    const { x: w, y } = outline[r]
    const x = w * ((c / cols) * 2 - 1)
    return { p: [x, y, domeZ(x, w)], uv: [(x / HALF + 1) / 2, (y - BODY_BOTTOM) / BODY_HEIGHT] }
  })
}

/** Арқасы тоғыз қабырғадан құралады, сондықтан қырлы. */
function backGeometry() {
  const staves = 9
  const per = 6
  const cols = staves * per
  return gridGeometry(outline.length - 1, cols, (r, c) => {
    const { x: w, y } = outline[r]
    const theta = (c / cols) * Math.PI
    const half = Math.PI / staves / 2
    const local = (((c % per) / per) * 2 - 1) * half
    const facet = Math.cos(half) / Math.cos(local)
    return {
      p: [w * Math.cos(theta) * (c % cols ? facet : 1), y, -w * 0.62 * Math.sin(theta) * facet],
      uv: [(c / cols) * 3, (y - BODY_BOTTOM) / BODY_HEIGHT],
    }
  })
}

const neckHalf = (y: number) => THREE.MathUtils.lerp(0.135, 0.098, (y + 0.3) / (NUT_Y + 0.3))
const NECK_FRONT = 0.075
const NECK_BOTTOM = -0.62

function neckGeometry() {
  const cols = 28
  return gridGeometry(40, cols, (r, c) => {
    const y = THREE.MathUtils.lerp(NECK_BOTTOM, NUT_Y, r / 40)
    const w = neckHalf(y)
    const theta = (c / cols) * Math.PI
    return { p: [w * Math.cos(theta), y, NECK_FRONT - 0.02 - w * 1.15 * Math.sin(theta) ** 0.8], uv: [c / cols, y / 2.4] }
  })
}

function headGeometry() {
  const s = new THREE.Shape()
  s.moveTo(-0.098, 0)
  s.bezierCurveTo(-0.1, 0.1, -0.175, 0.12, -0.172, 0.26)
  s.lineTo(-0.15, 0.72)
  s.bezierCurveTo(-0.15, 0.86, -0.05, 0.84, 0, 0.98)
  s.bezierCurveTo(0.05, 0.84, 0.15, 0.86, 0.15, 0.72)
  s.lineTo(0.172, 0.26)
  s.bezierCurveTo(0.175, 0.12, 0.1, 0.1, 0.098, 0)
  const geometry = new THREE.ExtrudeGeometry(s, {
    depth: 0.09, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.018, bevelSegments: 4, curveSegments: 20,
  })
  geometry.translate(0, 0, -0.045)
  return geometry
}

function pegGeometry() {
  const profile: [number, number][] = [
    [0.001, 0], [0.026, 0.005], [0.024, 0.12], [0.034, 0.135], [0.03, 0.155], [0.062, 0.2], [0.075, 0.27], [0.058, 0.34], [0.022, 0.372], [0.001, 0.38],
  ]
  return new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40), 28)
}

const stringVertex = /* glsl */ `
  uniform float uTime; uniform float uEnergy; uniform float uPhase;
  varying float vY; varying vec3 vN;
  void main() {
    vY = uv.y; vN = normalize(normalMatrix * normal);
    vec3 p = position;
    p.x += sin(uv.y * 3.14159) * sin(uTime * 74.0 + uPhase) * uEnergy * 0.024;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`
const stringFragment = /* glsl */ `
  uniform float uPulse; uniform float uEnergy;
  varying float vY; varying vec3 vN;
  void main() {
    float d = vY - uPulse;
    float tail = d < 0.0 ? exp(d * 9.0) : exp(-d * 90.0);
    float core = exp(-d * d * 1400.0);
    vec3 base = vec3(0.60, 0.46, 0.25) * (0.45 + 0.75 * max(vN.z, 0.0));
    vec3 lit = vec3(1.0, 0.72, 0.26) * tail * 1.1 + vec3(1.0, 0.82, 0.42) * core;
    gl_FragColor = vec4(base + lit + vec3(0.5, 0.36, 0.14) * uEnergy, 1.0);
    #include <colorspace_fragment>
  }`

export interface Dombra {
  group: THREE.Group
  strings: THREE.ShaderMaterial[]
  /** Ішек бойындағы нүкте, t: 0 — түйме, 1 — бас. */
  stringPoint: (t: number) => THREE.Vector3
}

export function createDombra(): Dombra {
  const group = new THREE.Group()
  const bump = bumpTexture()
  const varnish = (options: THREE.MeshPhysicalMaterialParameters) =>
    new THREE.MeshPhysicalMaterial({
      roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.22, bumpMap: bump, bumpScale: 0.6, ...options,
    })
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, cast = true) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }

  const walnut = varnish({ map: woodTexture('#54290f', ['#8f5426', '#2a1206', '#6e3c18']), side: THREE.DoubleSide })
  const ebony = varnish({ map: woodTexture('#1d110b', ['#3b2417', '#0b0604']), roughness: 0.38 })
  const gold = new THREE.MeshStandardMaterial({ color: '#d9b266', metalness: 1, roughness: 0.28 })
  const bone = new THREE.MeshPhysicalMaterial({ color: '#efe0bd', roughness: 0.35, clearcoat: 0.5 })

  add(soundboardGeometry(), varnish({ map: soundboardTexture() }), false)
  add(backGeometry(), walnut)

  const rim = [...outline, ...[...outline].reverse().map((p) => new THREE.Vector3(-p.x, p.y, 0))]
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 260, 0.014, 8), ebony)

  // Үн ойығы.
  const hole = add(new THREE.CircleGeometry(0.088, 40), new THREE.MeshBasicMaterial({ color: '#050302' }), false)
  hole.position.set(0, -1.12, 0.0465)
  const ring = add(new THREE.TorusGeometry(0.09, 0.008, 10, 48), gold, false)
  ring.position.copy(hole.position)

  // Мойын мен пернетақта.
  add(neckGeometry(), walnut)
  const board = gridGeometry(40, 6, (r, c) => {
    const y = THREE.MathUtils.lerp(NECK_BOTTOM, NUT_Y, r / 40)
    const w = neckHalf(y)
    const u = (c / 6) * 2 - 1
    return { p: [w * u, y, NECK_FRONT + 0.008 * (1 - u * u)], uv: [c / 6, y / 2] }
  })
  add(board, ebony)
  for (const side of [-1, 1]) {
    const lip = gridGeometry(1, 1, (r, c) => {
      const y = r ? NUT_Y : NECK_BOTTOM
      return { p: [side * neckHalf(y), y, NECK_FRONT - c * 0.024], uv: [c, r] }
    }, side < 0)
    add(lip, walnut)
  }

  const scale = NUT_Y - BRIDGE_Y
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]) {
    const y = NUT_Y - scale * (1 - 2 ** (-n / 12))
    const w = neckHalf(y)
    const loop = new THREE.CatmullRomCurve3(
      [[-1.03, -0.5], [-1.01, 0.0], [-0.9, 0.12], [0, 0.17], [0.9, 0.12], [1.01, 0.0], [1.03, -0.5]].map(
        ([x, z]) => new THREE.Vector3(w * x, y, NECK_FRONT + z * 0.1),
      ),
    )
    add(new THREE.TubeGeometry(loop, 24, 0.0085, 8), n === 5 || n === 7 || n === 12 ? gold : bone, false)
  }

  const nut = add(new THREE.BoxGeometry(0.205, 0.035, 0.07), bone)
  nut.position.set(0, NUT_Y, NECK_FRONT + 0.005)

  const head = add(headGeometry(), walnut)
  head.position.set(0, NUT_Y, 0.035)
  head.rotation.x = -0.12
  const trim = new THREE.MeshStandardMaterial({ color: '#d9b266', metalness: 1, roughness: 0.32 })
  for (const side of [1, -1] as const) {
    const points = hornPoints(0.15, 0.047, side).map(([x, y]) => new THREE.Vector3(x, -y, 0.071))
    const horn = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 70, 0.0055, 6), trim)
    horn.position.y = 0.53
    head.add(horn)
    const peg = new THREE.Mesh(pegGeometry(), ebony)
    peg.position.set(side * 0.13, side > 0 ? 0.42 : 0.27, 0)
    peg.rotation.z = -side * Math.PI * 0.5
    peg.castShadow = true
    head.add(peg)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), trim)
    cap.position.set(side * 0.515, peg.position.y, 0)
    head.add(cap)
  }

  // Тиек пен түйме.
  const bridgeShape = new THREE.Shape()
  bridgeShape.moveTo(-0.19, 0)
  bridgeShape.quadraticCurveTo(-0.13, 0.085, -0.075, 0.09)
  bridgeShape.lineTo(0.075, 0.09)
  bridgeShape.quadraticCurveTo(0.13, 0.085, 0.19, 0)
  bridgeShape.quadraticCurveTo(0, 0.035, -0.19, 0)
  const bridgeGeometry = new THREE.ExtrudeGeometry(bridgeShape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3 })
  bridgeGeometry.rotateX(Math.PI / 2)
  const bridge = add(bridgeGeometry, bone)
  bridge.position.set(0, BRIDGE_Y + 0.015, 0.036)
  ;(bridge.material as THREE.Material).side = THREE.DoubleSide
  const button = add(new THREE.SphereGeometry(0.05, 24, 16), ebony)
  button.position.set(0, TAIL_Y - 0.03, 0)

  // Екі ішек.
  const path = (x: number) => {
    const curve = new THREE.CurvePath<THREE.Vector3>()
    const at = (px: number, y: number, z: number) => new THREE.Vector3(px, y, z)
    const nodes = [at(x * 0.3, TAIL_Y, 0.02), at(x, BRIDGE_Y, 0.134), at(x * 0.95, NUT_Y, 0.121), at(x * 1.6, NUT_Y + (x > 0 ? 0.42 : 0.27), 0.085)]
    for (let i = 1; i < nodes.length; i++) curve.add(new THREE.LineCurve3(nodes[i - 1], nodes[i]))
    return curve
  }
  const center = path(0)
  const strings = STRING_X.map((x, i) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: stringVertex,
      fragmentShader: stringFragment,
      uniforms: { uTime: { value: 0 }, uEnergy: { value: 0 }, uPulse: { value: -1 }, uPhase: { value: i * 1.7 } },
    })
    // TubeGeometry-де uv.x ішек бойымен жүреді, сондықтан uv осьтерін ауыстырамыз.
    const geometry = new THREE.TubeGeometry(path(x), 220, 0.0072, 6)
    const uv = geometry.attributes.uv as THREE.BufferAttribute
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k), uv.getX(k))
    const mesh = add(geometry, material)
    mesh.receiveShadow = false
    return material
  })

  return { group, strings, stringPoint: (t) => center.getPointAt(THREE.MathUtils.clamp(t, 0, 1)) }
}
