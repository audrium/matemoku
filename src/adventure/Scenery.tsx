/** Static valley scenery: terrain, river, sky, clouds and instanced plants. */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  Matrix4,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  PointsMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { toon } from './materials'
import type { Theme } from './areas'
import { BOUNDS, RIVER_HALF, WATER_Y, noise, rng, smoothstep, type World } from './world'

const col = (hex: string) => new Color(hex)

// ---------- terrain ----------

export function Terrain({ world }: { world: World }) {
  const geo = useMemo(() => {
    const w = BOUNDS.maxX - BOUNDS.minX
    const d = BOUNDS.maxZ - BOUNDS.minZ
    const g = new PlaneGeometry(w, d, Math.round(w / 2.6), Math.round(d / 2.6))
    g.rotateX(-Math.PI / 2)
    g.translate((BOUNDS.minX + BOUNDS.maxX) / 2, 0, (BOUNDS.minZ + BOUNDS.maxZ) / 2)
    const pos = g.attributes.position as BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    const gc = world.area.theme.ground
    const [light, mid, warm, dirt, sand, deep] = [gc.light, gc.mid, gc.warm, gc.path, gc.bank, gc.deep].map(col)
    const c = new Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const t = world.trailAt(x, z)
      const dr = world.riverDist(x, z)
      const y = world.heightAt(x, z, t.d, dr)
      pos.setY(i, y)
      const n = noise(x * 0.03, z * 0.03)
      const n2 = noise(x * 0.11 + 5, z * 0.11)
      c.copy(mid).lerp(light, n).lerp(warm, smoothstep(0.55, 0.9, n2) * 0.6).lerp(deep, smoothstep(0.6, 0.95, 1 - n) * 0.5)
      c.lerp(warm, smoothstep(6, 22, y) * 0.5)
      const edge = 1.7 + n2 * 0.9
      c.lerp(dirt, 1 - smoothstep(edge, edge + 1.2, t.d))
      c.lerp(sand, 1 - smoothstep(RIVER_HALF, RIVER_HALF + 3, dr))
      c.lerp(sand, world.beachAt(x, z))
      colors.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [world])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshLambertMaterial vertexColors />
    </mesh>
  )
}

// ---------- water ----------

const waterShader = {
  uniforms: UniformsUtils.merge([UniformsLib.fog, { time: { value: 0 }, deep: { value: col('#3f9ccf') }, shallow: { value: col('#8fd6e6') }, frozen: { value: 0 }, sea: { value: 0 } }]),
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    #include <fog_pars_vertex>
    void main() {
      vUv = uv;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform float time; uniform vec3 deep; uniform vec3 shallow; uniform float frozen; uniform float sea;
    varying vec2 vUv;
    #include <fog_pars_fragment>
    float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      // river: uv.x along the flow, uv.y across; sea: uv = world xz / 6
      float across = mix(abs(vUv.y - 0.5) * 2.0, 0.0, sea);
      vec3 c = mix(deep, shallow, smoothstep(0.3, 1.0, across));
      if (frozen > 0.5) {
        // ice: still, with soft streaks and a few cracks
        vec2 cell = floor(vUv * vec2(0.6, 3.0));
        vec2 f = fract(vUv * vec2(0.6, 3.0));
        float crack = smoothstep(0.035, 0.0, abs(f.x - 0.5 - (h21(cell) - 0.5) * 0.6 * f.y)) * step(0.55, h21(cell + 7.0));
        c = mix(c, vec3(1.0), 0.15 + 0.12 * sin(vUv.x * 0.7 + vUv.y * 2.0));
        c = mix(c, deep * 0.85, crack * 0.6);
        gl_FragColor = vec4(c, 0.97);
      } else {
        vec2 q = mix(vUv, vUv * 0.5, sea);
        float flow = sin(q.x * 1.3 - time * mix(1.8, 0.6, sea) + sin(q.y * 9.0 + time) * 1.2);
        flow = mix(flow, max(flow, sin(q.y * 1.1 + time * 0.8 + sin(q.x * 0.7) * 1.5)), sea);
        float sparkle = smoothstep(0.93, 1.0, flow) * (1.0 - across * 0.6);
        c += vec3(sparkle * 0.55);
        gl_FragColor = vec4(c, 0.92);
      }
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
}

function waterMaterial(theme: Theme, sea: boolean) {
  const m = new ShaderMaterial({ ...waterShader, uniforms: UniformsUtils.clone(waterShader.uniforms), transparent: true, fog: true })
  m.uniforms.deep.value = col(theme.water.deep)
  m.uniforms.shallow.value = col(theme.water.shallow)
  m.uniforms.frozen.value = theme.water.frozen ? 1 : 0
  m.uniforms.sea.value = sea ? 1 : 0
  return m
}

export function Water({ world }: { world: World }) {
  const mat = useMemo(() => waterMaterial(world.area.theme, false), [world])
  const geo = useMemo(() => {
    const pts = world.river.pts
    const verts: number[] = []
    const uvs: number[] = []
    const idx: number[] = []
    const half = RIVER_HALF + 1.6
    pts.forEach((p, i) => {
      const next = pts[Math.min(i + 1, pts.length - 1)]
      const prev = pts[Math.max(i - 1, 0)]
      const dir = next.clone().sub(prev).setY(0).normalize()
      const side = new Vector3(-dir.z, 0, dir.x)
      const a = p.clone().addScaledVector(side, -half)
      const b = p.clone().addScaledVector(side, half)
      verts.push(a.x, WATER_Y, a.z, b.x, WATER_Y, b.z)
      uvs.push(world.river.cum[i] / 6, 0, world.river.cum[i] / 6, 1)
      if (i > 0) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
    })
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(verts, 3))
    g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [world])
  useFrame((_, dt) => (mat.uniforms.time.value += dt))
  return (
    <>
      <mesh geometry={geo} material={mat} />
      {world.area.theme.sea && <Sea world={world} />}
    </>
  )
}

/** open sea: one big plane at water level (the terrain slopes under it) */
function Sea({ world }: { world: World }) {
  const mat = useMemo(() => waterMaterial(world.area.theme, true), [world])
  const geo = useMemo(() => {
    const g = new PlaneGeometry(1400, 1600, 1, 1)
    g.rotateX(-Math.PI / 2)
    g.translate(-500, WATER_Y - 0.05, 200)
    // uv in world units / 6 like the river
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 6, pos.getZ(i) / 6)
    return g
  }, [])
  useFrame((_, dt) => (mat.uniforms.time.value += dt))
  return <mesh geometry={geo} material={mat} />
}

// ---------- sky + clouds ----------

const skyShader = {
  uniforms: { top: { value: col('#5ea9e3') }, mid: { value: col('#a9daf2') }, horizon: { value: col('#fdf0d5') }, sunDir: { value: new Vector3(0.4, 0.45, 0.8).normalize() } },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunDir;
    varying vec3 vDir;
    void main() {
      float h = vDir.y;
      vec3 c = mix(horizon, mid, smoothstep(-0.02, 0.22, h));
      c = mix(c, top, smoothstep(0.2, 0.75, h));
      float sun = max(dot(normalize(vDir), sunDir), 0.0);
      c += vec3(1.0, 0.9, 0.7) * (pow(sun, 48.0) * 0.6 + pow(sun, 6.0) * 0.12);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
}

export function Sky({ theme }: { theme: Theme }) {
  const ref = useRef<Group>(null)
  const mat = useMemo(() => {
    const m = new ShaderMaterial({ ...skyShader, uniforms: UniformsUtils.clone(skyShader.uniforms), side: BackSide, depthWrite: false, fog: false })
    m.uniforms.top.value = col(theme.sky.top)
    m.uniforms.mid.value = col(theme.sky.mid)
    m.uniforms.horizon.value = col(theme.sky.horizon)
    return m
  }, [theme])
  const clouds = useMemo(() => {
    const r = rng(7)
    return Array.from({ length: 18 }, () => {
      const angle = r() * Math.PI * 2
      const dist = 130 + r() * 150
      const puffs = Array.from({ length: 6 + Math.floor(r() * 6) }, (_, i) => ({
        p: new Vector3((i - 4) * (5 + r() * 4), r() * 7 + (i % 3 === 1 ? 6 : 0), (r() - 0.5) * 10),
        s: 7 + r() * 9,
      }))
      return { pos: new Vector3(Math.cos(angle) * dist, 45 + r() * 45, 200 + Math.sin(angle) * dist), puffs, scale: 1 + r() * 0.8 }
    })
  }, [])
  const cloudMat = useMemo(() => new MeshLambertMaterial({ color: '#ffffff', emissive: '#f3ece6', emissiveIntensity: 0.6, fog: false }), [])
  const puffGeo = useMemo(() => new SphereGeometry(1, 16, 12), [])
  const dome = useRef<Mesh>(null)
  useFrame((state) => {
    dome.current?.position.copy(state.camera.position)
    // clouds stay far away: they follow the camera and drift slowly
    if (ref.current) ref.current.position.set(state.camera.position.x + Math.sin(state.clock.elapsedTime * 0.02) * 40, 0, state.camera.position.z - 200)
  })
  return (
    <>
      <mesh ref={dome} material={mat} renderOrder={-1}>
        <sphereGeometry args={[480, 32, 16]} />
      </mesh>
      <group ref={ref}>
        {clouds.map((c, i) => (
          <group key={i} position={c.pos} scale={c.scale}>
            {c.puffs.map((p, j) => (
              <mesh key={j} geometry={puffGeo} material={cloudMat} position={p.p} scale={[p.s, p.s * 0.72, p.s * 0.8]} />
            ))}
          </group>
        ))}
      </group>
    </>
  )
}

// ---------- plants ----------

function colored(g: BufferGeometry, hex: string, topHex?: string) {
  const g2 = g.index ? g.toNonIndexed() : g
  const pos = g2.attributes.position
  const a = col(hex)
  const b = col(topHex ?? hex)
  g2.computeBoundingBox()
  const { min, max } = g2.boundingBox!
  const arr = new Float32Array(pos.count * 3)
  const c = new Color()
  for (let i = 0; i < pos.count; i++) {
    c.copy(a).lerp(b, (pos.getY(i) - min.y) / (max.y - min.y || 1))
    arr.set([c.r, c.g, c.b], i * 3)
  }
  g2.setAttribute('color', new BufferAttribute(arr, 3))
  g2.deleteAttribute('uv')
  return g2
}

/** Ghibli-style trees: puffy round canopies, slim cypresses and Lithuanian birches. */
function valleyTrees(oak = false) {
  const round = () => {
    const parts = [colored(new CylinderGeometry(0.28, 0.45, 3.2, 7).translate(0, 1.6, 0), '#7a5236')]
    const [lo, hi] = oak ? ['#3f7f35', '#86b84e'] : ['#4f9a3d', '#9ccf5c']
    const blobs: [number, number, number, number][] = [
      [0, 4.4, 0, 2.1], [1.3, 3.8, 0.4, 1.5], [-1.2, 3.9, -0.3, 1.6], [0.3, 3.6, 1.2, 1.4], [-0.2, 5.4, -0.2, 1.4], [0.4, 3.7, -1.2, 1.3],
    ]
    for (const [x, y, z, r] of blobs) parts.push(colored(new IcosahedronGeometry(r, 2).translate(x, y, z), lo, hi))
    return mergeGeometries(parts)!
  }
  const cypress = () =>
    mergeGeometries([
      colored(new CylinderGeometry(0.2, 0.3, 1.6, 6).translate(0, 0.8, 0), '#6b4630'),
      colored(new SphereGeometry(1, 12, 10).scale(1.1, 3.6, 1.1).translate(0, 4.4, 0), '#3e7f39', '#79b552'),
    ])!
  const birch = () => {
    const parts = [colored(new CylinderGeometry(0.16, 0.24, 5, 7).translate(0, 2.5, 0), '#f1ece2')]
    for (const [x, y, z, r] of [[0, 5.6, 0, 1.4], [0.9, 4.8, 0.3, 1.0], [-0.8, 5.0, -0.2, 1.1], [0.1, 6.5, 0.2, 0.9]] as const)
      parts.push(colored(new IcosahedronGeometry(r, 2).translate(x, y, z), '#78b84a', '#c2e070'))
    return mergeGeometries(parts)!
  }
  return [round(), cypress(), birch()]
}

/** snowy firs (each tier green below, snow on top) and a snow-laden birch */
function winterTrees() {
  const fir = (tiers: number, width: number) => {
    const parts = [colored(new CylinderGeometry(0.22, 0.32, 1.6, 6).translate(0, 0.8, 0), '#5e4030')]
    for (let i = 0; i < tiers; i++) {
      const r = width * (1 - i / (tiers + 0.6))
      parts.push(colored(new ConeGeometry(r, 2.4, 9).translate(0, 2.2 + i * 1.35, 0), '#2f6a4f', '#f4f9fc'))
    }
    return mergeGeometries(parts)!
  }
  const birch = () => {
    const parts = [colored(new CylinderGeometry(0.16, 0.24, 5, 7).translate(0, 2.5, 0), '#f1ece2')]
    for (const [x, y, z, r] of [[0, 5.6, 0, 1.3], [0.9, 4.9, 0.3, 0.9], [-0.8, 5.0, -0.2, 1.0]] as const)
      parts.push(colored(new IcosahedronGeometry(r, 1).translate(x, y, z), '#c9d9e6', '#ffffff'))
    return mergeGeometries(parts)!
  }
  return [fir(4, 2.3), fir(5, 1.7), birch()]
}

/** Curonian Spit: tall bent pines with flat crowns, low dune shrubs and a few birches */
function seasideTrees() {
  const pine = () => {
    const parts = [
      colored(new CylinderGeometry(0.2, 0.32, 4, 6).translate(0, 2, 0), '#a65f3a', '#c97b4a'),
      colored(new CylinderGeometry(0.16, 0.2, 3, 6).rotateZ(0.25).translate(-0.37, 5.4, 0), '#c97b4a'),
    ]
    for (const [x, y, z, r] of [[-0.8, 7, 0, 1.6], [0.6, 6.7, 0.5, 1.3], [-1.9, 6.6, -0.4, 1.1], [0, 7.4, -0.8, 1.2]] as const)
      parts.push(colored(new IcosahedronGeometry(r, 1).scale(1.3, 0.55, 1.3).translate(x, y, z), '#2f6b3c', '#5f9a4a'))
    return mergeGeometries(parts)!
  }
  const shrub = () =>
    mergeGeometries(
      ([[0, 0.6, 0, 1.1], [0.9, 0.5, 0.3, 0.8], [-0.8, 0.5, -0.2, 0.8]] as const).map(([x, y, z, r]) =>
        colored(new IcosahedronGeometry(r, 1).scale(1, 0.7, 1).translate(x, y, z), '#5d8a3e', '#9cbc5c'),
      ),
    )!
  return [pine(), shrub(), valleyTrees()[2]]
}

const treeGeometries = (style: Theme['trees']) =>
  style === 'winter' ? winterTrees() : style === 'seaside' ? seasideTrees() : valleyTrees(style === 'castle')

function scatter(world: World, seed: number, count: number, accept: (x: number, z: number, d: number, dr: number, r: () => number) => boolean, area = 1) {
  const r = rng(seed)
  const pts: Vector3[] = []
  const zMin = BOUNDS.minZ * area
  for (let tries = 0; pts.length < count && tries < count * 40; tries++) {
    const x = BOUNDS.minX * area + r() * (BOUNDS.maxX - BOUNDS.minX) * area
    const z = zMin + r() * (BOUNDS.maxZ * area - zMin)
    const t = world.trailAt(x, z)
    const dr = world.riverDist(x, z)
    if (!accept(x, z, t.d, dr, r)) continue
    const y = world.heightAt(x, z, t.d, dr)
    if (y > WATER_Y + 1.2) pts.push(new Vector3(x, y, z))
  }
  return pts
}

const tmp = new Object3D()

export function Trees({ world }: { world: World }) {
  const style = world.area.theme.trees
  const geos = useMemo(() => treeGeometries(style), [style])
  const mat = useMemo(() => toon('#ffffff', { vertexColors: true }), [])
  const groups = useMemo(() => {
    const all = scatter(world, 11, 420, (x, z, d, dr, r) => d > 9 && dr > RIVER_HALF + 5 && (noise(x * 0.025, z * 0.025) > 0.5 || r() < 0.12) && (d < 70 || r() < 0.5))
    const out: Vector3[][] = [[], [], []]
    all.forEach((p, i) => out[noise(p.x * 0.05 + 3, p.z * 0.05) > 0.62 ? 2 : i % 5 === 0 ? 1 : 0].push(p))
    return out
  }, [world])
  return (
    <>
      {groups.map((pts, k) => (
        <TreeSet key={k} geo={geos[k]} mat={mat} pts={pts} seed={k} sat={style === 'winter' ? 0.06 : 0.25} />
      ))}
    </>
  )
}

function TreeSet({ geo, mat, pts, seed, sat }: { geo: BufferGeometry; mat: MeshLambertMaterial | ReturnType<typeof toon>; pts: Vector3[]; seed: number; sat: number }) {
  const ref = useRef<InstancedMesh>(null)
  const r = useMemo(() => rng(100 + seed), [seed])
  const meshRef = (m: InstancedMesh | null) => {
    ref.current = m
    if (!m || m.userData.done) return
    m.userData.done = true
    pts.forEach((p, i) => {
      const s = 0.8 + r() * 0.7
      tmp.position.set(p.x, p.y - 0.3, p.z)
      tmp.rotation.set((r() - 0.5) * 0.08, r() * Math.PI * 2, (r() - 0.5) * 0.08)
      tmp.scale.set(s, s * (0.9 + r() * 0.25), s)
      tmp.updateMatrix()
      m.setMatrixAt(i, tmp.matrix)
      m.setColorAt(i, new Color().setHSL(0.25 + (r() - 0.5) * 0.06, sat, 0.85 + r() * 0.15))
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }
  return <instancedMesh ref={meshRef} args={[geo, mat, pts.length]} castShadow receiveShadow />
}

export function Rocks({ world }: { world: World }) {
  const snowy = world.area.theme.snow
  const geo = useMemo(() => {
    const g = new IcosahedronGeometry(1, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = new Vector3().fromBufferAttribute(p, i)
      v.multiplyScalar(0.8 + noise(v.x * 2 + 9, v.z * 2 + v.y) * 0.45)
      p.setXYZ(i, v.x, v.y * 0.7, v.z)
    }
    g.computeVertexNormals()
    return snowy ? colored(g, '#8f949a', '#ffffff') : colored(g, '#8f948a', '#b9bdae')
  }, [snowy])
  const mat = useMemo(() => toon('#ffffff', { vertexColors: true }), [])
  const pts = useMemo(() => scatter(world, 23, 90, (_x, _z, d, dr) => d > 4.5 && d < 70 && dr > RIVER_HALF + 1), [world])
  const r = useMemo(() => rng(5), [])
  const meshRef = (m: InstancedMesh | null) => {
    if (!m || m.userData.done) return
    m.userData.done = true
    pts.forEach((p, i) => {
      const s = 0.4 + r() * r() * 2.4
      tmp.position.set(p.x, p.y - s * 0.25, p.z)
      tmp.rotation.set(r(), r() * 6, r())
      tmp.scale.set(s, s, s)
      tmp.updateMatrix()
      m.setMatrixAt(i, tmp.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }
  return <instancedMesh ref={meshRef} args={[geo, mat, pts.length]} castShadow receiveShadow />
}

export function Flowers({ world }: { world: World }) {
  return world.area.theme.flowers ? <FlowerSet world={world} colors={world.area.theme.flowers} /> : null
}

function FlowerSet({ world, colors }: { world: World; colors: string[] }) {
  const geo = useMemo(() => new IcosahedronGeometry(0.13, 0), [])
  const mat = useMemo(() => new MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.15 }), [])
  const pts = useMemo(() => scatter(world, 31, 3200, (x, z, d, dr, r) => d > 2.3 && d < 42 && dr > RIVER_HALF + 1 && noise(x * 0.08 + 1, z * 0.08) > 0.55 - (r() < 0.1 ? 1 : 0), 0.8), [world])
  const palette = useMemo(() => colors.map(col), [colors])
  const r = useMemo(() => rng(8), [])
  const meshRef = (m: InstancedMesh | null) => {
    if (!m || m.userData.done) return
    m.userData.done = true
    pts.forEach((p, i) => {
      tmp.position.set(p.x, p.y + 0.3 + r() * 0.15, p.z)
      tmp.rotation.set(r(), r(), r())
      tmp.scale.setScalar(0.7 + r() * 0.6)
      tmp.updateMatrix()
      m.setMatrixAt(i, tmp.matrix)
      m.setColorAt(i, palette[Math.floor(noise(p.x * 0.2, p.z * 0.2) * palette.length) % palette.length])
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }
  return <instancedMesh ref={meshRef} args={[geo, mat, pts.length]} />
}

// ---------- grass with wind ----------

const grassShader = {
  uniforms: UniformsUtils.merge([UniformsLib.fog, { time: { value: 0 }, base: { value: col('#3f7f2c') }, tip: { value: col('#b9dd6a') } }]),
  vertexShader: /* glsl */ `
    uniform float time;
    varying float vH;
    varying vec3 vTint;
    #include <fog_pars_vertex>
    void main() {
      vH = position.y;
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #else
        vTint = vec3(1.0);
      #endif
      vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float w = sin(time * 1.7 + root.x * 0.12 + root.z * 0.09) * 0.5 + sin(time * 2.9 + root.z * 0.31) * 0.15;
      float bend = vH * vH;
      world.x += w * bend * 0.35;
      world.z += w * bend * 0.2;
      vec4 mvPosition = viewMatrix * world;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 base; uniform vec3 tip;
    varying float vH;
    varying vec3 vTint;
    #include <fog_pars_fragment>
    void main() {
      vec3 c = mix(base, tip, smoothstep(0.0, 1.0, vH)) * vTint;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
}

export function Grass({ world }: { world: World }) {
  return world.area.theme.grass ? <GrassSet world={world} look={world.area.theme.grass} /> : null
}

function GrassSet({ world, look }: { world: World; look: NonNullable<Theme['grass']> }) {
  const mat = useMemo(() => {
    const m = new ShaderMaterial({ ...grassShader, uniforms: UniformsUtils.clone(grassShader.uniforms), side: DoubleSide, fog: true })
    m.uniforms.base.value = col(look.base)
    m.uniforms.tip.value = col(look.tip)
    return m
  }, [look])
  const geo = useMemo(() => {
    const g = new BufferGeometry()
    const w = 0.07
    g.setAttribute('position', new Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, 0.45, 0, w * 0.6, 0.45, 0, 0, 1, 0], 3))
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
    return g
  }, [])
  const pts = useMemo(
    () => scatter(world, 41, Math.round(60000 * look.density), (_x, _z, d, dr, r) => d > 1.5 && dr > RIVER_HALF + 0.5 && r() < (d < 14 ? 1 : d < 30 ? 0.45 : 0.08), 0.75),
    [world, look],
  )
  const r = useMemo(() => rng(9), [])
  const meshRef = (m: InstancedMesh | null) => {
    if (!m || m.userData.done) return
    m.userData.done = true
    const q = new Quaternion()
    const e = new Euler()
    const mtx = new Matrix4()
    const c = new Color()
    pts.forEach((p, i) => {
      const s = 0.9 + r() * 0.6
      q.setFromEuler(e.set((r() - 0.5) * 0.3, r() * Math.PI, (r() - 0.5) * 0.3))
      // blades 0.3-0.75 m: knee-high for the fox
      mtx.compose(new Vector3(p.x, p.y - 0.05, p.z), q, new Vector3(s, 0.3 + r() * r() * 0.45, s))
      m.setMatrixAt(i, mtx)
      m.setColorAt(i, c.setHSL(0.22 + (r() - 0.5) * 0.06, 0.35, 0.5 + r() * 0.25).multiplyScalar(1.6))
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }
  useFrame((_, dt) => (mat.uniforms.time.value += dt))
  return <instancedMesh ref={meshRef} args={[geo, mat, pts.length]} frustumCulled={false} />
}


// ---------- falling snow ----------

/** snowflakes around the camera; each flake wraps inside a box centred on the camera so it never runs out */
export function Snow() {
  const COUNT = 2500
  const BOX = 50
  const { geo, seed } = useMemo(() => {
    const r = rng(17)
    const seed = Float32Array.from({ length: COUNT * 3 }, () => r() * BOX)
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(COUNT * 3), 3))
    return { geo: g, seed }
  }, [])
  const mat = useMemo(() => {
    // soft round dot instead of the default square point
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const ctx = c.getContext('2d')!
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, '#ffffffff')
    grad.addColorStop(0.5, '#ffffffcc')
    grad.addColorStop(1, '#ffffff00')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 32, 32)
    return new PointsMaterial({ map: new CanvasTexture(c), size: 0.18, transparent: true, opacity: 0.9, depthWrite: false })
  }, [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const cam = state.camera.position
    const arr = (geo.attributes.position as BufferAttribute).array as Float32Array
    const wrap = (v: number, c: number) => c + ((((v - c) % BOX) + BOX * 1.5) % BOX) - BOX / 2
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3
      arr[k] = wrap(seed[k] + Math.sin(t * 0.5 + i) * 0.8 + t * 0.4, cam.x)
      arr[k + 1] = wrap(seed[k + 1] - t * (1.1 + (i % 7) * 0.1), cam.y)
      arr[k + 2] = wrap(seed[k + 2], cam.z)
      // a flake right in front of the lens would be a big blurry disc: push it up and out of the way
      const dx = arr[k] - cam.x
      const dy = arr[k + 1] - cam.y
      const dz = arr[k + 2] - cam.z
      if (dx * dx + dy * dy + dz * dz < 9) arr[k + 1] += 6
    }
    geo.attributes.position.needsUpdate = true
  })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}
