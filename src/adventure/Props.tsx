/** Things on and around the trail: obstacles, answer stones, collectible stars, landmarks. */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject, type ReactElement } from 'react'
import { Color, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, Shape, SpriteMaterial, Vector3 } from 'three'
import { labelTexture, toon } from './materials'
import { DECK_Y, rng, type Obstacle, type World } from './world'

const M = {
  wood: toon('#9a6a43'),
  woodDark: toon('#6e4a2f'),
  woodLight: toon('#c99a66'),
  stone: toon('#a7a99d'),
  hedge: toon('#4f9a3d'),
  hedgeLight: toon('#78b84a'),
  pink: toon('#ff9fc0'),
  red: toon('#d9573f'),
  cream: toon('#fbf1dd'),
  white: toon('#ffffff'),
  gold: toon('#ffc531', { emissive: new Color('#ffb000'), emissiveIntensity: 0.35 }),
  dark: toon('#3a2216'),
  beak: toon('#ff7a3d'),
  water: toon('#6cc3e0'),
}

const yaw = (dir: Vector3) => Math.atan2(dir.x, dir.z)
const damp = (cur: number, target: number, k: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-k * dt))

function Label({ text, y, scale = 1, bg = '#fff8ec', color }: { text: string; y: number; scale?: number; bg?: string; color?: string }) {
  const { tex, aspect } = useMemo(() => labelTexture(text, { bg, color }), [text, bg, color])
  const mat = useMemo(() => new SpriteMaterial({ map: tex, depthWrite: false }), [tex])
  return <sprite material={mat} position={[0, y, 0]} scale={[aspect * 0.9 * scale, 0.9 * scale, 1]} />
}

// ---------- obstacles ----------

interface ObstacleProps {
  world: World
  /** index of the obstacle the player is working on (= obstacles solved so far) */
  current: number
  /** answer stones for the current pads obstacle */
  pads: { choices: string[]; wrong: number[]; correct: boolean } | null
}

export function Obstacles({ world, current, pads }: ObstacleProps) {
  return (
    <>
      {world.obstacles.map((o) => (
        <ObstacleView key={o.index} o={o} world={world} solved={o.index < current} active={o.index === current} />
      ))}
      {pads && world.obstacles[current]?.mode === 'pads' && <Pads world={world} o={world.obstacles[current]} {...pads} />}
    </>
  )
}

function ObstacleView({ o, world, solved, active }: { o: Obstacle; world: World; solved: boolean; active: boolean }) {
  const y = o.kind === 'bridge' ? 0 : world.heightAt(o.pos.x, o.pos.z)
  const t = useRef(solved ? 1 : 0) // 0 = closed, 1 = fully open
  const parts = useRef<Record<string, Object3D | null>>({})
  const set = (k: string) => (el: Object3D | null) => void (parts.current[k] = el)
  useFrame((state, dt) => {
    t.current = damp(t.current, solved ? 1 : 0, 2.2, dt)
    const k = t.current
    const p = parts.current
    if (p.doorL) p.doorL.rotation.y = -k * 1.9
    if (p.doorR) p.doorR.rotation.y = k * 1.9
    if (p.log) {
      p.log.position.x = k * 11
      p.log.rotation.x = -k * 6
      p.log.scale.setScalar(1 - k * 0.6)
    }
    if (p.rock) {
      p.rock.position.set(k * 9, 1.7 - k * 1.2, 0)
      p.rock.rotation.z = -k * 4
    }
    if (p.hedgeL) p.hedgeL.position.x = -k * 7
    if (p.hedgeR) p.hedgeR.position.x = k * 7
    if (p.planks) p.planks.children.forEach((c, i, all) => c.scale.setScalar(Math.min(1, Math.max(0.001, k * all.length * 1.15 - i * 0.9))))
    if (p.lid) p.lid.rotation.x = -k * 1.9
    if (p.ask) {
      p.ask.visible = active && !solved
      p.ask.position.y = 4.6 + Math.sin(state.clock.elapsedTime * 2.5) * 0.25
    }
  })

  let body: ReactElement
  switch (o.kind) {
    case 'gate':
      body = (
        <>
          {[-2.1, 2.1].map((x) => (
            <mesh key={x} material={M.woodDark} position={[x, 1.6, 0]} castShadow>
              <boxGeometry args={[0.35, 3.2, 0.35]} />
            </mesh>
          ))}
          <mesh material={M.red} position={[0, 3.35, 0]} castShadow>
            <boxGeometry args={[5, 0.35, 0.5]} />
          </mesh>
          {(['doorL', 'doorR'] as const).map((k, i) => (
            <group key={k} ref={set(k)} position={[i ? 1.95 : -1.95, 0, 0]}>
              {[0.3, 0.75, 1.2, 1.65].map((x) => (
                <mesh key={x} material={M.wood} position={[i ? -x : x, 1.3, 0]} castShadow>
                  <boxGeometry args={[0.36, 2.2, 0.14]} />
                </mesh>
              ))}
              <mesh material={M.woodLight} position={[i ? -1 : 1, 1.3, 0.05]} rotation={[0, 0, i ? 0.9 : -0.9]}>
                <boxGeometry args={[0.14, 2.3, 0.12]} />
              </mesh>
            </group>
          ))}
          <Fence from={2.4} to={9.5} />
          <Fence from={-9.5} to={-2.4} />
        </>
      )
      break
    case 'log':
      body = (
        <group ref={set('log')}>
          <mesh material={M.wood} position={[0, 0.7, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.75, 0.8, 18, 12]} />
          </mesh>
          {[-9, 9].map((x) => (
            <mesh key={x} material={M.woodLight} position={[x, 0.7, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.68, 0.68, 0.06, 12]} />
            </mesh>
          ))}
          <mesh material={M.hedgeLight} position={[-3, 1.4, 0.1]}>
            <icosahedronGeometry args={[0.45, 1]} />
          </mesh>
        </group>
      )
      break
    case 'rock':
      body = (
        <>
          <mesh ref={set('rock')} material={M.stone} position={[0, 1.7, 0]} scale={[2.5, 2.1, 2]} castShadow>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
          {[-5, -7.5, 5.5, 8].map((x, i) => (
            <mesh key={x} material={M.stone} position={[x, 0.6, (i % 2) * 0.8]} scale={1 + (i % 2) * 0.5} castShadow>
              <icosahedronGeometry args={[1, 1]} />
            </mesh>
          ))}
        </>
      )
      break
    case 'vines':
      body = (
        <>
          {(['hedgeL', 'hedgeR'] as const).map((k, side) => (
            <group key={k} ref={set(k)}>
              {Array.from({ length: 6 }, (_, i) => {
                const x = (side ? 1 : -1) * (0.8 + i * 1.6)
                return (
                  <group key={i} position={[x, 1.1 + (i % 2) * 0.3, (i % 3) * 0.3]}>
                    <mesh material={i % 2 ? M.hedge : M.hedgeLight} scale={[1.2, 1.25, 1]} castShadow>
                      <icosahedronGeometry args={[1, 1]} />
                    </mesh>
                    {[0, 1, 2].map((f) => (
                      <mesh key={f} material={f === 1 ? M.white : M.pink} position={[Math.sin(i + f * 2) * 0.7, 0.4 + f * 0.25, 0.85]}>
                        <icosahedronGeometry args={[0.16, 0]} />
                      </mesh>
                    ))}
                  </group>
                )
              })}
            </group>
          ))}
        </>
      )
      break
    case 'bridge':
      body = (
        <>
          {[-7.5, 7.5].flatMap((z) =>
            [-1.7, 1.7].map((x) => (
              <mesh key={`${z}${x}`} material={M.woodDark} position={[x, DECK_Y + 0.6, z]} castShadow>
                <cylinderGeometry args={[0.15, 0.18, 2.4, 6]} />
              </mesh>
            )),
          )}
          <group ref={set('planks')}>
            {Array.from({ length: 21 }, (_, i) => (
              <group key={i} position={[0, DECK_Y - 0.08, -7.5 + i * 0.75]}>
                <mesh material={i % 2 ? M.wood : M.woodLight} castShadow receiveShadow>
                  <boxGeometry args={[3.4, 0.16, 0.66]} />
                </mesh>
                {i % 4 === 0 &&
                  [-1.7, 1.7].map((x) => (
                    <mesh key={x} material={M.woodDark} position={[x, 0.55, 0]}>
                      <boxGeometry args={[0.12, 1.1, 0.12]} />
                    </mesh>
                  ))}
                {[-1.7, 1.7].map((x) => (
                  <mesh key={`r${x}`} material={M.woodLight} position={[x, 1.05, 0]}>
                    <boxGeometry args={[0.1, 0.1, 0.76]} />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        </>
      )
      break
    case 'chest':
      body = (
        <>
          <mesh material={M.stone} position={[0, 0.3, 0]} receiveShadow>
            <cylinderGeometry args={[2.2, 2.5, 0.6, 10]} />
          </mesh>
          <group position={[0, 0.6, 0]}>
            <mesh material={M.wood} position={[0, 0.5, 0]} castShadow>
              <boxGeometry args={[1.8, 1, 1.2]} />
            </mesh>
            {[-0.6, 0.6].map((x) => (
              <mesh key={x} material={M.gold} position={[x, 0.5, 0]}>
                <boxGeometry args={[0.18, 1.04, 1.24]} />
              </mesh>
            ))}
            <group ref={set('lid')} position={[0, 1, -0.6]}>
              <mesh material={M.woodLight} position={[0, 0.25, 0.6]} castShadow>
                <boxGeometry args={[1.84, 0.5, 1.24]} />
              </mesh>
              <mesh material={M.gold} position={[0, 0.2, 1.23]}>
                <boxGeometry args={[0.3, 0.35, 0.08]} />
              </mesh>
            </group>
            {solved && <Treasure />}
          </group>
        </>
      )
      break
  }
  return (
    <group position={[o.pos.x, y, o.pos.z]} rotation={[0, yaw(o.dir), 0]}>
      {body}
      {o.mode === 'popup' && (
        <group ref={set('ask')}>
          <Label text="?" y={0} scale={1.4} bg="#ffc531" />
        </group>
      )}
    </group>
  )
}

function Fence({ from, to }: { from: number; to: number }) {
  const posts = Math.round((to - from) / 1.8) + 1
  return (
    <>
      {Array.from({ length: posts }, (_, i) => (
        <mesh key={i} material={M.woodDark} position={[from + ((to - from) * i) / (posts - 1), 0.7, 0]} castShadow>
          <boxGeometry args={[0.2, 1.4, 0.2]} />
        </mesh>
      ))}
      {[0.5, 1.05].map((y) => (
        <mesh key={y} material={M.wood} position={[(from + to) / 2, y, 0]}>
          <boxGeometry args={[to - from, 0.14, 0.1]} />
        </mesh>
      ))}
    </>
  )
}

function Treasure() {
  const ref = useRef<Group>(null)
  useFrame((state) => {
    if (!ref.current) return
    ref.current.rotation.y = state.clock.elapsedTime * 0.8
    ref.current.children.forEach((c, i) => (c.position.y = 1.4 + ((state.clock.elapsedTime * 0.6 + i * 0.13) % 1) * 3))
  })
  return (
    <group ref={ref}>
      <pointLight color="#ffd76a" intensity={30} distance={10} position={[0, 2, 0]} />
      {Array.from({ length: 14 }, (_, i) => (
        <mesh key={i} material={M.gold} position={[Math.cos(i * 2.4) * (0.4 + (i % 3) * 0.3), 1.5, Math.sin(i * 2.4) * (0.4 + (i % 3) * 0.3)]}>
          <octahedronGeometry args={[0.16, 0]} />
        </mesh>
      ))}
    </group>
  )
}

// ---------- answer stones ----------

function Pads({ world, o, choices, wrong, correct }: { world: World; o: Obstacle; choices: string[]; wrong: number[]; correct: boolean }) {
  const positions = useMemo(() => world.padPositions(o, choices.length), [world, o, choices.length])
  return (
    <>
      {positions.map((p, i) => (
        <Pad key={`${o.index}-${i}-${choices[i]}`} pos={p} y={world.heightAt(p.x, p.z)} text={choices[i]} state={wrong.includes(i) ? 'wrong' : correct ? 'done' : 'idle'} />
      ))}
    </>
  )
}

const padMat = { idle: toon('#f1e4c4'), wrong: toon('#e5484d'), done: toon('#58b82d') }

function Pad({ pos, y, text, state }: { pos: Vector3; y: number; text: string; state: 'idle' | 'wrong' | 'done' }) {
  const g = useRef<Group>(null)
  const ring = useRef<Mesh>(null)
  useFrame((st, dt) => {
    if (!g.current) return
    g.current.position.y = damp(g.current.position.y, state === 'wrong' ? y - 1.4 : y, 4, dt)
    if (ring.current) {
      const s = 1 + Math.sin(st.clock.elapsedTime * 4) * 0.06
      ring.current.scale.set(s, 1, s)
      ring.current.visible = state === 'idle'
    }
  })
  return (
    <group ref={g} position={[pos.x, y, pos.z]}>
      <mesh material={padMat[state]} position={[0, 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.05, 1.2, 0.35, 14]} />
      </mesh>
      <mesh ref={ring} position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.12, 1.32, 28]} />
        <meshBasicMaterial color="#ffc531" />
      </mesh>
      <Label text={text} y={1.9} scale={1.1} bg={state === 'wrong' ? '#ffd5d3' : state === 'done' ? '#d8f5c4' : '#fff8ec'} />
    </group>
  )
}

// ---------- collectible stars ----------

const starGeo = (() => {
  const s = new Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.22 : 0.5
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  const g = new ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 })
  g.center()
  return g
})()

export function Stars({ world, collected }: { world: World; collected: MutableRefObject<Set<number>> }) {
  const ref = useRef<InstancedMesh>(null)
  const obj = useMemo(() => new Object3D(), [])
  const pop = useRef<number[]>(world.stars.map(() => 1))
  useFrame((state, dt) => {
    const m = ref.current
    if (!m) return
    const t = state.clock.elapsedTime
    world.stars.forEach((p, i) => {
      const gone = collected.current.has(i)
      pop.current[i] = damp(pop.current[i], gone ? 0 : 1, gone ? 10 : 3, dt)
      const s = pop.current[i]
      obj.position.set(p.x, world.heightAt(p.x, p.z) + 1.1 + Math.sin(t * 2 + i) * 0.15 + (1 - s) * 1.5, p.z)
      obj.rotation.set(0, t * 2 + i, 0)
      obj.scale.setScalar(s < 0.02 ? 0 : s)
      obj.updateMatrix()
      m.setMatrixAt(i, obj.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[starGeo, M.gold, world.stars.length]} frustumCulled={false} castShadow />
}

// ---------- landmarks ----------

/** point beside the trail: `s` along it, `off` metres to the side (negative = left) */
function beside(world: World, s: number, off: number) {
  const { p, dir } = world.at(s)
  const q = p.addScaledVector(new Vector3(-dir.z, 0, dir.x), off)
  return { p: q.setY(world.heightAt(q.x, q.z)), yaw: yaw(dir) }
}

export function Landmarks({ world }: { world: World }) {
  const L = world.length
  const cottage = beside(world, 16, -17)
  const stork = beside(world, 20, -17)
  const mill = beside(world, L * 0.28, 42)
  const shrine = beside(world, L * 0.62, 5.5)
  const bigTree = beside(world, L * 0.82, -20)
  const sign = beside(world, 10, 4.5)
  return (
    <>
      <Cottage at={cottage} />
      <StorkNest at={stork} />
      <Windmill at={mill} />
      <Shrine at={shrine} />
      <BigTree at={bigTree} />
      <group position={sign.p} rotation={[0, sign.yaw + Math.PI, 0]}>
        <mesh material={M.woodDark} position={[0, 1, 0]}>
          <boxGeometry args={[0.15, 2, 0.15]} />
        </mesh>
        <Label text="🦊 Lapių slėnis" y={2.2} scale={0.7} bg="#fbe3c4" />
      </group>
      <Fireflies world={world} />
    </>
  )
}

type At = { p: Vector3; yaw: number }

function Cottage({ at }: { at: At }) {
  return (
    <group position={at.p} rotation={[0, at.yaw + 0.5, 0]}>
      <mesh material={M.cream} position={[0, 1.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[5, 3.2, 4]} />
      </mesh>
      <mesh material={M.red} position={[0, 4.1, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 0.6, 1]} castShadow>
        <coneGeometry args={[4.3, 3, 4]} />
      </mesh>
      <mesh material={M.woodDark} position={[0, 1, 2.01]}>
        <boxGeometry args={[1, 2, 0.08]} />
      </mesh>
      {[-1.6, 1.6].map((x) => (
        <mesh key={x} material={M.water} position={[x, 2, 2.01]}>
          <boxGeometry args={[0.9, 0.9, 0.06]} />
        </mesh>
      ))}
      <mesh material={M.stone} position={[1.4, 4.6, -0.5]} castShadow>
        <boxGeometry args={[0.6, 1.6, 0.6]} />
      </mesh>
    </group>
  )
}

/** Lithuania's national bird nesting on a pole. */
function StorkNest({ at }: { at: At }) {
  const bird = useRef<Group>(null)
  useFrame((s) => bird.current && (bird.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.4) * 0.8))
  return (
    <group position={at.p}>
      <mesh material={M.woodDark} position={[0, 3.5, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.2, 7, 6]} />
      </mesh>
      <mesh material={M.wood} position={[0, 7.1, 0]} castShadow>
        <cylinderGeometry args={[1.1, 0.8, 0.5, 10]} />
      </mesh>
      <group ref={bird} position={[0, 7.4, 0]}>
        <mesh material={M.white} position={[0, 0.5, 0]} scale={[0.45, 0.4, 0.75]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
        </mesh>
        <mesh material={M.dark} position={[0, 0.55, -0.45]} scale={[0.47, 0.25, 0.4]}>
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
        <mesh material={M.white} position={[0, 1.05, 0.5]} rotation={[0.4, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 0.8, 6]} />
        </mesh>
        <mesh material={M.white} position={[0, 1.45, 0.65]}>
          <sphereGeometry args={[0.16, 10, 8]} />
        </mesh>
        <mesh material={M.beak} position={[0, 1.42, 0.98]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.06, 0.6, 6]} />
        </mesh>
      </group>
    </group>
  )
}

function Windmill({ at }: { at: At }) {
  const blades = useRef<Group>(null)
  useFrame((_, dt) => blades.current && (blades.current.rotation.z += dt * 0.6))
  return (
    <group position={at.p} rotation={[0, at.yaw - 2.2, 0]} scale={1.4}>
      <mesh material={M.cream} position={[0, 4, 0]} castShadow>
        <cylinderGeometry args={[1.5, 2.3, 8, 10]} />
      </mesh>
      <mesh material={M.red} position={[0, 9, 0]} castShadow>
        <coneGeometry args={[2.1, 2.4, 10]} />
      </mesh>
      <group ref={blades} position={[0, 7.4, 2]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} material={M.woodLight} rotation={[0, 0, (i * Math.PI) / 2]} position={[Math.cos((i * Math.PI) / 2) * 2.6, Math.sin((i * Math.PI) / 2) * 2.6, 0]}>
            <boxGeometry args={[5, 0.9, 0.1]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Koplytstulpis - a Lithuanian wooden wayside shrine. */
function Shrine({ at }: { at: At }) {
  return (
    <group position={at.p} rotation={[0, at.yaw, 0]}>
      <mesh material={M.wood} position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[0.35, 3, 0.35]} />
      </mesh>
      <mesh material={M.woodLight} position={[0, 3.3, 0]}>
        <boxGeometry args={[0.8, 0.8, 0.6]} />
      </mesh>
      <mesh material={M.woodDark} position={[0, 3.95, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.8, 0.7, 4]} />
      </mesh>
      <mesh material={M.gold} position={[0, 4.55, 0]}>
        <octahedronGeometry args={[0.18, 0]} />
      </mesh>
    </group>
  )
}

function BigTree({ at }: { at: At }) {
  const blobs = useMemo(() => {
    const r = rng(3)
    return Array.from({ length: 12 }, () => ({ p: [(r() - 0.5) * 9, 9 + r() * 6, (r() - 0.5) * 9] as [number, number, number], s: 2.6 + r() * 2 }))
  }, [])
  return (
    <group position={at.p}>
      <mesh material={M.woodDark} position={[0, 4.5, 0]} castShadow>
        <cylinderGeometry args={[1, 1.8, 9, 9]} />
      </mesh>
      {blobs.map((b, i) => (
        <mesh key={i} material={i % 3 ? M.hedge : M.hedgeLight} position={b.p} scale={b.s} castShadow>
          <icosahedronGeometry args={[1, 2]} />
        </mesh>
      ))}
    </group>
  )
}

/** a few drifting light motes near the trail */
function Fireflies({ world }: { world: World }) {
  const ref = useRef<InstancedMesh>(null)
  const pts = useMemo(() => {
    const r = rng(77)
    return Array.from({ length: 70 }, () => {
      const s = r() * world.length
      const { p, dir } = world.at(s)
      return p.addScaledVector(new Vector3(-dir.z, 0, dir.x), (r() - 0.5) * 24)
    })
  }, [world])
  const obj = useMemo(() => new Object3D(), [])
  const mat = useMemo(() => new MeshBasicMaterial({ color: '#fff6c2', transparent: true, opacity: 0.85 }), [])
  useFrame((state) => {
    const m = ref.current
    if (!m) return
    const t = state.clock.elapsedTime
    pts.forEach((p, i) => {
      obj.position.set(p.x + Math.sin(t * 0.5 + i) * 1.2, world.heightAt(p.x, p.z) + 1.2 + Math.sin(t * 0.8 + i * 2) * 0.6, p.z + Math.cos(t * 0.4 + i) * 1.2)
      obj.scale.setScalar(0.6 + Math.sin(t * 3 + i) * 0.4)
      obj.updateMatrix()
      m.setMatrixAt(i, obj.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, mat, pts.length]} frustumCulled={false}>
      <sphereGeometry args={[0.07, 6, 4]} />
    </instancedMesh>
  )
}

