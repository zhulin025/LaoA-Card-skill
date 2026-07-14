import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import './App.css'

const CARD_WIDTH = 2.25
const CARD_HEIGHT = 3
const CARD_DEPTH = 0.065
const ASSET_ROOT = '/assets/card'

const vertexShader = `
  uniform sampler2D uHeightMap;
  uniform float uDisplacement;
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vTangent;
  varying vec3 vBitangent;
  varying vec3 vSurfaceNormal;
  varying vec3 vViewDirTangent;

  void main() {
    vUv = uv;
    float height = texture2D(uHeightMap, uv).r;
    vec3 displaced = position;
    displaced.z += (height - 0.5) * uDisplacement;
    vec4 world = modelMatrix * vec4(displaced, 1.0);
    vWorldPosition = world.xyz;
    vTangent = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
    vBitangent = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
    vSurfaceNormal = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
    vec3 viewWorld = normalize(cameraPosition - world.xyz);
    vViewDirTangent = vec3(
      dot(viewWorld, vTangent),
      dot(viewWorld, vBitangent),
      dot(viewWorld, vSurfaceNormal)
    );
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const fragmentShader = `
  precision highp float;
  uniform sampler2D uAlbedoMap;
  uniform sampler2D uHeightMap;
  uniform sampler2D uNormalMap;
  uniform sampler2D uRoughnessMap;
  uniform sampler2D uFoilMap;
  uniform vec3 uLightWorld;
  uniform float uParallaxScale;
  uniform float uNormalStrength;
  uniform float uFoilStrength;
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vTangent;
  varying vec3 vBitangent;
  varying vec3 vSurfaceNormal;
  varying vec3 vViewDirTangent;

  vec2 parallaxUv(vec2 uv, vec3 viewDir) {
    float grazing = 1.0 - clamp(abs(viewDir.z), 0.0, 1.0);
    float layers = mix(9.0, 15.0, grazing);
    float layerDepth = 1.0 / layers;
    vec2 ray = (viewDir.xy / max(abs(viewDir.z), 0.18)) * uParallaxScale;
    vec2 stepUv = ray / layers;
    vec2 currentUv = uv;
    float currentLayer = 0.0;
    float sampled = 1.0 - texture2D(uHeightMap, currentUv).r;
    for (int i = 0; i < 16; i++) {
      if (float(i) >= layers || currentLayer >= sampled) break;
      currentUv -= stepUv;
      sampled = 1.0 - texture2D(uHeightMap, currentUv).r;
      currentLayer += layerDepth;
    }
    return clamp(currentUv, 0.002, 0.998);
  }

  vec3 holo(float phase) {
    return 0.52 + 0.48 * cos(6.283185 * (phase + vec3(0.0, 0.33, 0.67)));
  }

  void main() {
    vec3 viewTangent = normalize(vViewDirTangent);
    vec2 uv = parallaxUv(vUv, viewTangent);
    vec3 albedo = pow(texture2D(uAlbedoMap, uv).rgb, vec3(2.2));
    vec3 tangentNormal = texture2D(uNormalMap, uv).xyz * 2.0 - 1.0;
    tangentNormal.xy *= uNormalStrength;
    tangentNormal = normalize(tangentNormal);
    float roughness = texture2D(uRoughnessMap, uv).r;
    float foil = texture2D(uFoilMap, uv).r;

    vec3 N = normalize(
      vTangent * tangentNormal.x +
      vBitangent * tangentNormal.y +
      vSurfaceNormal * tangentNormal.z
    );
    vec3 L = normalize(uLightWorld - vWorldPosition);
    vec3 V = normalize(cameraPosition - vWorldPosition);
    vec3 H = normalize(L + V);
    float diffuse = max(dot(N, L), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    float shininess = mix(110.0, 16.0, roughness);
    float specular = pow(max(dot(N, H), 0.0), shininess) * mix(0.55, 0.08, roughness);
    float phase = dot(reflect(-V, N), vec3(0.42, 0.56, 0.72)) + uv.x * 0.24 - uv.y * 0.18;
    vec3 foilColor = holo(phase);

    vec3 color = albedo * (0.78 + diffuse * 0.24);
    color += vec3(1.0, 0.84, 0.62) * specular;
    color += foilColor * foil * uFoilStrength * (0.08 + fresnel * 0.42 + specular * 0.55);
    color += vec3(1.0, 0.86, 0.68) * fresnel * 0.025;
    color = pow(min(color, vec3(1.4)), vec3(1.0 / 2.2));
    gl_FragColor = vec4(color, 1.0);
  }
`

type MaterialSet = {
  albedo: THREE.Texture
  height: THREE.Texture
  normal: THREE.Texture
  roughness: THREE.Texture
  foil: THREE.Texture
}

function loadSet(loader: THREE.TextureLoader, side: 'front' | 'back'): MaterialSet {
  const albedo = loader.load(`${ASSET_ROOT}/${side}-albedo.webp`)
  albedo.colorSpace = THREE.SRGBColorSpace
  const set = {
    albedo,
    height: loader.load(`${ASSET_ROOT}/${side}-height.png`),
    normal: loader.load(`${ASSET_ROOT}/${side}-normal.png`),
    roughness: loader.load(`${ASSET_ROOT}/${side}-roughness.png`),
    foil: loader.load(`${ASSET_ROOT}/${side}-foil.png`),
  }
  Object.values(set).forEach((texture) => {
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.anisotropy = 8
  })
  return set
}

function createMaterial(set: MaterialSet) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.FrontSide,
    uniforms: {
      uAlbedoMap: { value: set.albedo },
      uHeightMap: { value: set.height },
      uNormalMap: { value: set.normal },
      uRoughnessMap: { value: set.roughness },
      uFoilMap: { value: set.foil },
      uLightWorld: { value: new THREE.Vector3(0, 0, 3) },
      uParallaxScale: { value: 0.013 },
      uDisplacement: { value: 0.022 },
      uNormalStrength: { value: 0.42 },
      uFoilStrength: { value: 0.72 },
    },
  })
}

function CardStage({ flipped, onFlip }: { flipped: boolean; onFlip: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef({ flipped, onFlip })

  useEffect(() => {
    stateRef.current = { flipped, onFlip }
  }, [flipped, onFlip])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 100)
    camera.position.set(0, 0, 5.2)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)

    const loader = new THREE.TextureLoader()
    const frontSet = loadSet(loader, 'front')
    const backSet = loadSet(loader, 'back')
    const frontMaterial = createMaterial(frontSet)
    const backMaterial = createMaterial(backSet)
    const group = new THREE.Group()
    scene.add(group)

    const plane = new THREE.PlaneGeometry(CARD_WIDTH, CARD_HEIGHT, 96, 128)
    const front = new THREE.Mesh(plane, frontMaterial)
    front.position.z = CARD_DEPTH * 0.5 + 0.002
    group.add(front)
    const back = new THREE.Mesh(plane, backMaterial)
    back.position.z = -CARD_DEPTH * 0.5 - 0.002
    back.rotation.y = Math.PI
    group.add(back)

    const edge = new THREE.Mesh(
      new RoundedBoxGeometry(CARD_WIDTH, CARD_HEIGHT, CARD_DEPTH, 4, 0.055),
      new THREE.MeshPhysicalMaterial({
        color: '#322b23',
        roughness: 0.58,
        metalness: 0.08,
        clearcoat: 0.18,
        clearcoatRoughness: 0.5,
      }),
    )
    group.add(edge)

    const pointer = new THREE.Vector2()
    const smoothPointer = new THREE.Vector2()
    const targetTilt = new THREE.Vector2()
    let rotationY = 0
    let rotationVelocity = 0
    let targetDistance = 5.2
    let dragging = false
    let downX = 0
    let lastX = 0
    let dragDistance = 0
    let frame = 0
    let lastTime = performance.now()

    const resize = () => {
      const rect = mount.getBoundingClientRect()
      renderer.setSize(rect.width, rect.height, false)
      camera.aspect = rect.width / Math.max(rect.height, 1)
      camera.fov = rect.width / Math.max(rect.height, 1) < 0.7 ? 44 : 37
      camera.updateProjectionMatrix()
    }

    const updatePointer = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -(((event.clientY - rect.top) / rect.height) * 2 - 1),
      )
      targetTilt.set(pointer.y * 0.055, pointer.x * 0.075)
      if (dragging) {
        const delta = event.clientX - lastX
        dragDistance += Math.abs(delta)
        rotationY += delta * 0.009
        lastX = event.clientX
      }
    }

    const pointerDown = (event: PointerEvent) => {
      dragging = true
      downX = event.clientX
      lastX = event.clientX
      dragDistance = 0
      renderer.domElement.setPointerCapture(event.pointerId)
    }

    const pointerUp = (event: PointerEvent) => {
      dragging = false
      renderer.domElement.releasePointerCapture(event.pointerId)
      if (dragDistance < 7 || Math.abs(event.clientX - downX) > 70) {
        stateRef.current.onFlip()
      }
    }

    const pointerLeave = () => {
      if (!dragging) {
        pointer.set(0, 0)
        targetTilt.set(0, 0)
      }
    }

    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      targetDistance = THREE.MathUtils.clamp(targetDistance * Math.exp(event.deltaY * 0.0008), 3.7, 7.4)
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const animate = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04)
      lastTime = now
      smoothPointer.lerp(pointer, 1 - Math.exp(-dt * 8))
      const targetFlip = stateRef.current.flipped ? Math.PI : 0
      if (!dragging) {
        const delta = targetFlip - rotationY
        rotationVelocity += delta * (reducedMotion ? 38 : 22) * dt
        rotationVelocity *= Math.exp(-dt * (reducedMotion ? 15 : 8))
        rotationY += rotationVelocity * dt
      }
      group.rotation.x += (targetTilt.x - group.rotation.x) * (1 - Math.exp(-dt * 7))
      group.rotation.y = rotationY + targetTilt.y
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetDistance, 9, dt)

      const localLight = new THREE.Vector3(smoothPointer.x * 1.8, smoothPointer.y * 2.1, 3.0)
      const worldLight = group.localToWorld(localLight.clone())
      frontMaterial.uniforms.uLightWorld.value.copy(worldLight)
      backMaterial.uniforms.uLightWorld.value.copy(worldLight)
      renderer.render(scene, camera)
      frame = requestAnimationFrame(animate)
    }

    renderer.domElement.addEventListener('pointermove', updatePointer)
    renderer.domElement.addEventListener('pointerdown', pointerDown)
    renderer.domElement.addEventListener('pointerup', pointerUp)
    renderer.domElement.addEventListener('pointerleave', pointerLeave)
    renderer.domElement.addEventListener('wheel', wheel, { passive: false })
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    resize()
    frame = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointermove', updatePointer)
      renderer.domElement.removeEventListener('pointerdown', pointerDown)
      renderer.domElement.removeEventListener('pointerup', pointerUp)
      renderer.domElement.removeEventListener('pointerleave', pointerLeave)
      renderer.domElement.removeEventListener('wheel', wheel)
      renderer.dispose()
      plane.dispose()
      edge.geometry.dispose()
      frontMaterial.dispose()
      backMaterial.dispose()
      ;(edge.material as THREE.Material).dispose()
      Object.values(frontSet).forEach((texture) => texture.dispose())
      Object.values(backSet).forEach((texture) => texture.dispose())
      mount.removeChild(renderer.domElement)
    }
  }, [])

  return <div ref={mountRef} className="card-stage" aria-label="可交互连续浮雕卡片" />
}

function App() {
  const [flipped, setFlipped] = useState(false)
  return (
    <main className="app">
      <p className="label">LaoA · continuous relief</p>
      <CardStage flipped={flipped} onFlip={() => setFlipped((value) => !value)} />
      <p className="hint">移动查看材质 · 拖拽或点击翻面 · 滚轮缩放</p>
    </main>
  )
}

export default App
