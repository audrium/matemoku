/** Moku in 3D: loads the Blender fox, animates its joints, handles controls, camera and trail rules. */
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { BackSide, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { toon } from './materials'
import { ARCH_GAP, archSlot, stopDistance, type World } from './world'

export type Mood = 'normal' | 'happy' | 'sad'

/** Mutable state shared between the React HUD and the per-frame game loop. */
export interface Game {
  /** input disabled: question panel or overlay open */
  frozen: boolean
  /** obstacle being worked on (= obstacles solved) */
  current: number
  bridgeBuilt: boolean
  /** answers on the ground (stones or arches) for the current obstacle; 0 = none */
  padsCount: number
  /** stones/arches that do nothing when touched (wrong picks) */
  wrongPads: number[]
  collected: Set<number>
  /** collect obstacle: items picked up so far; `canCarry` = the collect question is open */
  carried: Set<number>
  canCarry: boolean
  /** seconds of knock-back left after stepping on a wrong stone */
  knock: number
  mood: Mood
  /** seconds left of a jump of joy */
  hop: number
  pos: Vector3
  s: number
}

export interface GameEvents {
  /** reached a popup or boss obstacle */
  onPopup: (index: number) => void
  /** entered/left the area before a stones/arches obstacle (shows the question card) */
  onPadZone: (inside: boolean) => void
  /** stepped on a stone or ran through an arch */
  onPad: (choice: number) => void
  /** reached the basket of a collect obstacle */
  onArrive: (index: number) => void
  onItem: (index: number) => void
  onStar: (index: number) => void
}

export const newGame = (): Game => ({
  frozen: true,
  current: 0,
  bridgeBuilt: false,
  padsCount: 0,
  wrongPads: [],
  collected: new Set(),
  carried: new Set(),
  canCarry: false,
  knock: 0,
  mood: 'normal',
  hop: 0,
  pos: new Vector3(),
  s: 0,
})

const RUN = 7.5
const TURN = 2.6
const SCALE = 0.5
const OUTLINED = /^(torso|skull|cheek|snout|earFur|armFur|legFur|foot|paw|tailFur|tailTip)/

const ARCH_HALF = 1.0 // how far off an arch centre the fox may be and still fit through

const damp = (cur: number, target: number, k: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-k * dt))
const angleDamp = (cur: number, target: number, k: number, dt: number) => {
  const d = Math.atan2(Math.sin(target - cur), Math.cos(target - cur))
  return cur + d * (1 - Math.exp(-k * dt))
}

export function Player({ world, game, events }: { world: World; game: MutableRefObject<Game>; events: GameEvents }) {
  const gltf = useLoader(GLTFLoader, `${import.meta.env.BASE_URL}models/fox.glb`)
  const root = useRef<Group>(null)
  const { camera, gl } = useThree()

  // toon materials + inked outlines so the 3D fox matches the 2D renders
  const { fox, nodes } = useMemo(() => {
    const fox = gltf.scene
    const cache = new Map<string, MeshBasicMaterial | ReturnType<typeof toon>>()
    const ink = new MeshBasicMaterial({ color: '#3a2216', side: BackSide })
    const meshes: Mesh[] = []
    fox.traverse((o) => o instanceof Mesh && meshes.push(o))
    for (const m of meshes) {
      const src = m.material as MeshStandardMaterial
      if (!cache.has(src.name)) cache.set(src.name, src.name === 'shine' ? new MeshBasicMaterial({ color: '#ffffff' }) : toon(src.color))
      m.material = cache.get(src.name)!
      m.castShadow = true
      if (OUTLINED.test(m.name)) {
        const hull = new Mesh(m.geometry, ink)
        hull.scale.setScalar(1.07)
        m.add(hull)
      }
    }
    const nodes: Record<string, Object3D | undefined> = {}
    for (const n of ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'tail', 'earL', 'earR', 'eyeL', 'eyeR', 'happyEyeL', 'happyEyeR', 'smile', 'mouthOpen', 'tongue', 'mouthO', 'frown', 'browL', 'browR'])
      nodes[n] = fox.getObjectByName(n)
    return { fox, nodes }
  }, [gltf])

  // input
  const keys = useRef(new Set<string>())
  const mouseDown = useRef(false)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        keys.current.add(e.key.toLowerCase())
        e.preventDefault()
      }
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    const el = gl.domElement
    const pd = (e: PointerEvent) => e.button === 0 && (mouseDown.current = true)
    const pu = () => (mouseDown.current = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    el.addEventListener('pointerdown', pd)
    window.addEventListener('pointerup', pu)
    el.addEventListener('pointerleave', pu)
    const blur = () => {
      keys.current.clear()
      mouseDown.current = false
    }
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      el.removeEventListener('pointerdown', pd)
      window.removeEventListener('pointerup', pu)
      el.removeEventListener('pointerleave', pu)
      window.removeEventListener('blur', blur)
    }
  }, [gl])

  const st = useRef({ heading: 0, speed: 0, phase: 0, lastPopup: -1, inPads: false, lastPad: -1, arrived: false, y: 0, init: false })
  const tmp = useMemo(() => ({ ray: new Raycaster(), plane: new Plane(new Vector3(0, 1, 0), 0), hit: new Vector3(), v2: new Vector2(), camTarget: new Vector3(), look: new Vector3() }), [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const g = game.current
    const s = st.current
    const pos = g.pos
    if (!s.init) {
      const { p, dir } = world.at(4)
      pos.copy(p)
      s.heading = Math.atan2(dir.x, dir.z)
      s.y = world.heightAt(p.x, p.z)
      s.init = true
      camera.position.set(p.x - dir.x * 9, s.y + 5, p.z - dir.z * 9)
    }

    // --- input -> heading/speed
    let forward = 0
    let turn = 0
    const k = keys.current
    if (!g.frozen && g.knock <= 0) {
      if (k.has('arrowup') || k.has('w')) forward = 1
      if (k.has('arrowdown') || k.has('s')) forward = -0.5
      if (k.has('arrowleft') || k.has('a')) turn += 1
      if (k.has('arrowright') || k.has('d')) turn -= 1
      if (mouseDown.current) {
        // run towards the point under the cursor
        tmp.plane.constant = -pos.y
        tmp.ray.setFromCamera(tmp.v2.set(state.pointer.x, state.pointer.y), camera)
        if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.hit)) {
          const dx = tmp.hit.x - pos.x
          const dz = tmp.hit.z - pos.z
          if (dx * dx + dz * dz > 1.5) {
            s.heading = angleDamp(s.heading, Math.atan2(dx, dz), 6, dt)
            forward = 1
          }
        }
      }
    }
    s.heading += turn * TURN * dt
    // while a question panel is open, turn to face the obstacle (keeps the boss in view)
    const ob = world.obstacles[g.current]
    if (g.frozen && ob && (ob.mode === 'popup' || ob.mode === 'boss') && ob.pos.distanceTo(pos) < 16)
      s.heading = angleDamp(s.heading, Math.atan2(ob.pos.x - pos.x, ob.pos.z - pos.z), 3, dt)
    s.speed = damp(s.speed, forward * RUN, forward ? 6 : 10, dt)

    const o = world.obstacles[g.current]
    if (g.knock > 0 && o) {
      g.knock -= dt
      pos.addScaledVector(o.dir, -11 * dt)
      s.speed = 0
    } else {
      pos.x += Math.sin(s.heading) * s.speed * dt
      pos.z += Math.cos(s.heading) * s.speed * dt
    }

    // --- keep to the trail corridor
    let t = world.trailAt(pos.x, pos.z)
    const corridor = world.corridorAt(pos.x, pos.z)
    if (t.d > corridor) {
      const p = world.at(t.s).p
      const away = new Vector3(pos.x - p.x, 0, pos.z - p.z).normalize()
      pos.x = p.x + away.x * corridor
      pos.z = p.z + away.z * corridor
    }
    // --- obstacles block until solved; trail ends
    // fork: the wall stops the fox except inside an open archway, where it may step into the arch
    let arch = -1
    if (o?.mode === 'fork' && g.padsCount) {
      const n = g.padsCount
      const off = world.archOffset(o, pos.x, pos.z)
      const i = Math.round(off / ARCH_GAP + (n - 1) / 2)
      if (i >= 0 && i < n && Math.abs(off - archSlot(i, n)) < ARCH_HALF && !g.wrongPads.includes(i)) arch = i
    }
    if (o) {
      const lim = o.s - stopDistance(o) + (arch >= 0 ? 0.8 : 0)
      if (t.s > lim) pos.addScaledVector(o.dir, -(t.s - lim))
    }
    t = world.trailAt(pos.x, pos.z)
    if (t.s < 1 || t.s > world.length - 3) {
      const { p } = world.at(Math.min(Math.max(t.s, 1), world.length - 3))
      pos.x = p.x
      pos.z = p.z
    }
    g.s = t.s

    // --- events
    if (o && !g.frozen) {
      const stop = o.s - stopDistance(o)
      if ((o.mode === 'popup' || o.mode === 'boss') && t.s > stop - 1.5 && s.lastPopup !== o.index) {
        s.lastPopup = o.index
        events.onPopup(o.index)
      }
      if (o.mode === 'pads' || o.mode === 'fork' || o.mode === 'collect') {
        const inside = t.s > o.s - (o.mode === 'collect' ? 38 : 26)
        if (inside !== s.inPads) {
          s.inPads = inside
          events.onPadZone(inside)
        }
      }
      if (o.mode === 'pads' || o.mode === 'fork') {
        let on = -1
        if (o.mode === 'fork') {
          if (arch >= 0 && world.archAlong(o, pos.x, pos.z) > -0.3) on = arch
        } else
          world.padPositions(o, g.padsCount).forEach((p, i) => {
            if ((p.x - pos.x) ** 2 + (p.z - pos.z) ** 2 < 1.25) on = i
          })
        if (on >= 0 && on !== s.lastPad && !g.wrongPads.includes(on) && g.knock <= 0) events.onPad(on)
        s.lastPad = on
      }
      if (o.mode === 'collect') {
        if (g.canCarry && g.knock <= 0)
          world.itemPositions(o).forEach((p, i) => {
            if (!g.carried.has(i) && (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2 < 1.6) {
              g.carried.add(i)
              events.onItem(i)
            }
          })
        // arriving at the basket counts once; walk back a few metres to try again
        const near = t.s > stop - 0.8
        if (near && !s.arrived && g.knock <= 0) events.onArrive(o.index)
        if (near) s.arrived = true
        else if (t.s < stop - 3) s.arrived = false
      }
    }
    if (!o && s.inPads) {
      s.inPads = false
      events.onPadZone(false)
    }
    world.stars.forEach((p, i) => {
      if (!g.collected.has(i) && (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2 < 4) {
        g.collected.add(i)
        events.onStar(i)
      }
    })

    // --- ground + hop
    const ground = world.groundAt(pos.x, pos.z, g.bridgeBuilt)
    s.y = damp(s.y, ground, 18, dt)
    g.hop = Math.max(0, g.hop - dt)
    const hop = g.hop > 0 ? Math.sin((1 - g.hop / 0.6) * Math.PI) * 1.2 : 0
    pos.y = s.y

    // --- animate the fox
    const r = root.current
    if (r) {
      r.position.set(pos.x, s.y + hop, pos.z)
      r.rotation.y = s.heading + (g.hop > 0 ? (1 - g.hop / 0.6) * Math.PI * 2 : 0)
      const run = Math.min(1, Math.abs(s.speed) / RUN)
      s.phase += dt * (4 + 10 * run) * Math.sign(s.speed || 1)
      const sw = Math.sin(s.phase)
      const time = state.clock.elapsedTime
      const n = nodes
      if (n.legL) n.legL.rotation.x = sw * 0.9 * run
      if (n.legR) n.legR.rotation.x = -sw * 0.9 * run
      if (n.armL) n.armL.rotation.x = -sw * 0.8 * run
      if (n.armR) n.armR.rotation.x = sw * 0.8 * run
      if (n.body) {
        n.body.position.y = Math.abs(Math.cos(s.phase)) * 0.18 * run + Math.sin(time * 2) * 0.02 * (1 - run)
        n.body.rotation.x = 0.12 * run
      }
      if (n.tail) n.tail.rotation.z = Math.sin(time * (3 + 6 * run)) * (0.15 + 0.15 * run)
      if (n.head) n.head.rotation.x = -0.08 * run + Math.sin(s.phase * 2) * 0.04 * run
      const sad = g.mood === 'sad'
      if (n.earL) n.earL.rotation.z = sad ? 0.9 : 0.26
      if (n.earR) n.earR.rotation.z = sad ? -0.9 : -0.26
      const happy = g.mood === 'happy'
      for (const e of ['eyeL', 'eyeR']) if (n[e]) n[e]!.visible = !happy
      for (const e of ['happyEyeL', 'happyEyeR', 'mouthOpen', 'tongue']) if (n[e]) n[e]!.visible = happy
      if (n.smile) n.smile.visible = g.mood === 'normal'
      if (n.frown) n.frown.visible = sad
      for (const e of ['mouthO', 'browL', 'browR']) if (n[e]) n[e]!.visible = false
    }

    // --- follow camera
    const fx = Math.sin(s.heading)
    const fz = Math.cos(s.heading)
    tmp.camTarget.set(pos.x - fx * 8.5, s.y + 4.2, pos.z - fz * 8.5)
    const camGround = world.heightAt(tmp.camTarget.x, tmp.camTarget.z) + 1.6
    if (tmp.camTarget.y < camGround) tmp.camTarget.y = camGround
    camera.position.x = damp(camera.position.x, tmp.camTarget.x, 3.5, dt)
    camera.position.y = damp(camera.position.y, tmp.camTarget.y, 3.5, dt)
    camera.position.z = damp(camera.position.z, tmp.camTarget.z, 3.5, dt)
    tmp.look.set(pos.x + fx * 3, s.y + 1.4, pos.z + fz * 3)
    camera.lookAt(tmp.look)
  })

  return (
    <group ref={root} scale={SCALE}>
      <primitive object={fox} />
    </group>
  )
}

/** Warm sun whose shadow box follows the fox. */
export function Sun({ game, color }: { game: MutableRefObject<Game>; color: string }) {
  const light = useRef<DirectionalLight>(null)
  const { scene } = useThree()
  useEffect(() => {
    if (light.current) scene.add(light.current.target)
  }, [scene])
  useFrame(() => {
    const l = light.current
    if (!l) return
    const p = game.current.pos
    l.position.set(p.x - 30, p.y + 55, p.z - 25)
    l.target.position.copy(p)
  })
  return (
    <directionalLight
      ref={light}
      color={color}
      intensity={2.3}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-28}
      shadow-camera-right={28}
      shadow-camera-top={28}
      shadow-camera-bottom={-28}
      shadow-camera-near={1}
      shadow-camera-far={140}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
    />
  )
}
