import * as THREE from 'three'
import { onPluck } from '../lib/pluck'
import { createDombra } from './dombraModel'

/** Студия жарығы: лакта ұзын жылтыр сызық қалдыратын панельдер. */
function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene()
  room.add(new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: '#0c0a08', side: THREE.BackSide })))
  const panel = (color: string, power: number, size: [number, number], position: [number, number, number]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    )
    mesh.position.set(...position)
    mesh.lookAt(0, 0, 0)
    room.add(mesh)
  }
  panel('#ffdfae', 9, [2.4, 9], [-6, 2, 4])
  panel('#fff2dc', 6, [1.1, 8], [6.5, 1, 3])
  panel('#d6a04a', 5, [7, 2], [0, -7, 1])
  panel('#ffe9c8', 3, [6, 2], [0, 7, 4])
  const generator = new THREE.PMREMGenerator(renderer)
  const texture = generator.fromScene(room, 0.03).texture
  generator.dispose()
  return texture
}

function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,240,205,1)')
  g.addColorStop(0.18, 'rgba(243,200,115,.55)')
  g.addColorStop(1, 'rgba(214,160,80,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createParticles(count: number) {
  const seed = new Float32Array(count * 4)
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random()
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uEnergy: { value: 0 }, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime; uniform float uEnergy; uniform float uScale; varying float vA;
      void main() {
        float r = 0.75 + pow(seed.x, 1.6) * 4.2;
        float a = seed.y * 6.2832 + uTime * (0.10 + 0.12 * seed.z) / (0.5 + r * 0.45);
        float y = mod(seed.w * 8.0 + uTime * (0.03 + 0.06 * seed.z), 8.0) - 4.0;
        vec3 p = vec3(cos(a) * r, y + sin(uTime * 0.4 + seed.x * 20.0) * 0.12, sin(a) * r * 0.8);
        p.xz *= 1.0 + uEnergy * 0.12 * seed.z;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float twinkle = 0.45 + 0.55 * sin(uTime * (0.6 + seed.z * 1.6) + seed.y * 40.0);
        vA = twinkle * smoothstep(4.0, 3.0, abs(y)) * (0.85 + uEnergy * 0.8);
        gl_PointSize = uScale * (2.6 + pow(seed.z, 4.0) * 11.0) * (11.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float s = pow(max(0.0, 1.0 - d), 2.2);
        gl_FragColor = vec4(vec3(1.0, 0.80, 0.45), s * vA);
      }`,
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  return { points, material }
}

export interface SceneOptions {
  still: boolean
  onReady: () => void
  onStrum: () => void
}

/** Сахнаны іске қосады, тазалау функциясын қайтарады. WebGL болмаса қате лақтырады. */
export function mountDombra(canvas: HTMLCanvasElement, { still, onReady, onStrum }: SceneOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const environment = studioEnvironment(renderer)
  scene.environment = environment
  scene.environmentIntensity = 0.85
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 60)

  const key = new THREE.DirectionalLight('#ffe2b8', 2.6)
  key.position.set(-3.2, 3.5, 5)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 4.4, bottom: -3.2, near: 1, far: 14 })
  key.shadow.bias = -0.0006
  key.shadow.radius = 4
  const rimLight = new THREE.DirectionalLight('#e8b765', 3.2)
  rimLight.position.set(4, 1, -3.5)
  scene.add(key, rimLight)

  const dombra = createDombra()
  const pulseLight = new THREE.PointLight('#ffc261', 0, 2.2, 1.8)
  const pulseGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), color: '#ff9a2e', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
  )
  dombra.group.add(pulseLight, pulseGlow)
  const rig = new THREE.Group()
  rig.add(dombra.group)
  const particles = createParticles(innerWidth < 768 ? 220 : 420)
  scene.add(rig, particles.points)

  let compact = false
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    const dpr = Math.min(devicePixelRatio, 1.75)
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h, false)
    compact = w < 768
    camera.aspect = w / h
    camera.position.set(0, 0, compact ? 16.8 : 15.6)
    camera.updateProjectionMatrix()
    particles.material.uniforms.uScale.value = dpr * (h / 850)
    if (still) render(0)
  }

  const pointer = new THREE.Vector2()
  const aim = new THREE.Vector2()
  let energy = 0
  let pulse = still ? 0.55 : -0.4
  let time = 0

  function render(delta: number) {
    time += delta
    energy *= Math.exp(-delta * 2.4)
    // Жарық ішек бойымен өрлейді, соңында аз тыныстайды.
    if (!still) {
      pulse += delta * 0.34
      if (pulse > 1.75) pulse = -0.08
    }
    aim.lerp(pointer, 1 - Math.exp(-delta * 3))
    const scroll = still ? 0 : Math.min(scrollY / Math.max(innerHeight, 1), 1)

    dombra.group.rotation.set(
      0.03 - aim.y * 0.08 + scroll * 0.12,
      (still ? -0.35 : Math.sin(time * 0.32) * 0.42 - 0.16) + aim.x * 0.4 + scroll * 1.1,
      0,
    )
    rig.rotation.z = (compact ? -0.3 : -0.13) + scroll * 0.1
    rig.position.set(0, (compact ? -0.12 : -0.5) + scroll * 1.5 + Math.sin(time * 0.6) * 0.03, 0)
    rig.scale.setScalar(compact ? 0.88 : 1)

    for (const { uniforms } of dombra.strings) {
      uniforms.uTime.value = time
      uniforms.uEnergy.value = energy
      uniforms.uPulse.value = pulse
    }
    const visible = pulse > 0 && pulse < 1 ? Math.sin(pulse * Math.PI) ** 0.4 : 0
    const point = dombra.stringPoint(pulse)
    pulseGlow.position.set(point.x, point.y, point.z + 0.03)
    pulseGlow.scale.setScalar(0.34 + energy * 0.2)
    pulseGlow.material.opacity = visible * 0.6
    pulseLight.position.set(point.x, point.y, point.z + 0.28)
    pulseLight.intensity = visible * 1.7 + energy * 1.2

    particles.material.uniforms.uTime.value = time + 20
    particles.material.uniforms.uEnergy.value = energy
    particles.points.rotation.y = aim.x * 0.12
    renderer.render(scene, camera)
  }

  const raycaster = new THREE.Raycaster()
  const hits = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2)
    raycaster.setFromCamera(ndc, camera)
    return raycaster.intersectObject(dombra.group, true).length > 0
  }
  const move = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2)
  }
  const hover = (event: PointerEvent) => {
    canvas.style.cursor = hits(event) ? 'pointer' : ''
  }
  const click = (event: MouseEvent) => {
    if (hits(event as PointerEvent)) onStrum()
  }

  let frame = 0
  let last = 0
  let running = false
  const tick = (now: number) => {
    render(Math.min((now - last) / 1000, 0.05))
    last = now
    frame = requestAnimationFrame(tick)
  }
  const viewport = new IntersectionObserver(([entry]) => {
    if (still || entry.isIntersecting === running) return
    running = entry.isIntersecting
    cancelAnimationFrame(frame)
    if (running) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  })

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  viewport.observe(canvas)
  const offPluck = onPluck((strength) => {
    if (still) return
    energy = Math.min(1, energy + strength)
    if (strength >= 1) pulse = 0
  })
  if (!still) addEventListener('pointermove', move, { passive: true })
  canvas.addEventListener('pointermove', hover)
  canvas.addEventListener('click', click)

  resize()
  render(0)
  onReady()

  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    viewport.disconnect()
    offPluck()
    removeEventListener('pointermove', move)
    canvas.removeEventListener('pointermove', hover)
    canvas.removeEventListener('click', click)
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return
      object.geometry.dispose()
      for (const material of [object.material].flat()) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose()
        material.dispose()
      }
    })
    environment.dispose()
    renderer.dispose()
  }
}
