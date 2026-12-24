/** Things on the trail: obstacles, answer stones, archways, items to collect, stars. */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject, type ReactElement } from 'react'
import { Color, ExtrudeGeometry, Group, InstancedMesh, Mesh, Object3D, Shape, SpriteMaterial, Vector3 } from 'three'
import type { AreaId } from './areas'
import { Boss, type BossFx } from './Boss'
import { labelTexture, toon } from './materials'
import { ARCH_BACK, DECK_Y, archSlot, yaw, type Obstacle, type World } from './world'

export const M = {
  wood: toon('#9a6a43'),
  woodDark: toon('#6e4a2f'),
  woodLight: toon('#c99a66'),
  stone: toon('#a7a99d'),
  stoneDark: toon('#7d8079'),
  hedge: toon('#4f9a3d'),
  hedgeLight: toon('#78b84a'),
  pink: toon('#ff9fc0'),
  red: toon('#d9573f'),
  cream: toon('#fbf1dd'),
  white: toon('#ffffff'),
  snow: toon('#f4f8fc'),
  ice: toon('#a9dcf2', { transparent: true, opacity: 0.85, emissive: new Color('#5fb4e0'), emissiveIntensity: 0.25 }),
  iceSolid: toon('#bfe6f6', { emissive: new Color('#7cc6ea'), emissiveIntensity: 0.2 }),
  iron: toon('#4a4e57'),
  brick: toon('#b5533c'),
  brickDark: toon('#8e3d2c'),
  crab: toon('#e8573c'),
  crabLight: toon('#ff9a6a'),
  gold: toon('#ffc531', { emissive: new Color('#ffb000'), emissiveIntensity: 0.35 }),
  dark: toon('#3a2216'),
  beak: toon('#ff7a3d'),
  water: toon('#6cc3e0'),
  rope: toon('#d9c08c'),
  glow: toon('#8fe3ff', { transparent: true, opacity: 0.45, emissive: new Color('#5fd0ff'), emissiveIntensity: 0.8 }),
}

export { yaw }
export const damp = (cur: number, target: number, k: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-k * dt))

export function Label({ text, y, scale = 1, bg = '#fff8ec', color }: { text: string; y: number; scale?: number; bg?: string; color?: string }) {
  const { tex, aspect } = useMemo(() => labelTexture(text, { bg, color }), [text, bg, color])
  const mat = useMemo(() => new SpriteMaterial({ map: tex, depthWrite: false }), [tex])
  return <sprite material={mat} position={[0, y, 0]} scale={[aspect * 0.9 * scale, 0.9 * scale, 1]} />
}

// ---------- obstacles ----------

/** answers shown on the ground: stones (pads, order) or archways (fork) */
export interface GroundChoices {
  choices: string[]
  /** wrong picks: stones sink, arches close */
  wrong: number[]
}

interface ObstacleProps {
  world: World
  /** index of the obstacle the player is working on (= obstacles solved so far) */
  current: number
  ground: GroundChoices | null
  /** collect obstacle: indexes of picked-up items (mutable, read every frame) */
  carried: MutableRefObject<Set<number>>
  boss: BossFx
}

export function Obstacles({ world, current, ground, carried, boss }: ObstacleProps) {
  const o = world.obstacles[current]
  return (
    <>
      {world.obstacles.map((ob) => (
        <ObstacleView key={ob.index} o={ob} world={world} solved={ob.index < current} active={ob.index === current} boss={boss} ground={ob.index === current ? ground : null} />
      ))}
      {o && ground && o.mode === 'pads' && <Pads world={world} o={o} {...ground} />}
      {o && o.mode === 'collect' && <Items world={world} o={o} carried={carried} />}
    </>
  )
}

interface ViewProps {
  o: Obstacle
  world: World
  solved: boolean
  active: boolean
  boss: BossFx
  ground: GroundChoices | null
}

function ObstacleView({ o, world, solved, active, boss, ground }: ViewProps) {
  const area = world.area.id
  const y = o.kind === 'bridge' ? 0 : world.heightAt(o.pos.x, o.pos.z)
  const t = useRef(solved ? 1 : 0) // 0 = closed, 1 = fully open
  const parts = useRef<Record<string, Object3D | null>>({})
  const set = (k: string) => (el: Object3D | null) => void (parts.current[k] = el)
  useFrame((state, dt) => {
    t.current = damp(t.current, solved ? 1 : 0, 2.2, dt)
    const k = t.current
    const p = parts.current
    const time = state.clock.elapsedTime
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
    // drawbridge: two leaves hinged at the banks swing down and meet over the moat
    // (Rx(a) lifts a point at local +z for a < 0: the near leaf reaches +z, the far leaf -z)
    if (p.drawNear) p.drawNear.rotation.x = -(1 - k) * 1.35
    if (p.drawFar) p.drawFar.rotation.x = (1 - k) * 1.35
    if (p.melt) {
      p.melt.scale.set(1 + k * 0.2, Math.max(0.001, 1 - k), 1 + k * 0.2)
      p.melt.visible = k < 0.98
    }
    if (p.crab) {
      // scuttles sideways off the trail, snapping its claws while it waits
      p.crab.position.x = k * 12
      p.crab.rotation.y = k * 0.6
      p.crab.position.y = Math.abs(Math.sin(time * (k > 0.02 && k < 0.98 ? 14 : 3))) * 0.15
    }
    if (p.clawL) p.clawL.rotation.z = 0.3 + Math.sin(time * 5) * 0.25 * (1 - k)
    if (p.clawR) p.clawR.rotation.z = -0.3 - Math.sin(time * 5 + 1) * 0.25 * (1 - k)
    if (p.grid) p.grid.position.y = k * 4.2
    if (p.sink) {
      p.sink.position.y = -k * 6
      p.sink.visible = k < 0.98
    }
    if (p.barrier) {
      p.barrier.visible = k < 0.95
      p.barrier.scale.y = 1 - k
      ;(p.barrier as Mesh).position.y = 1.4 + Math.sin(time * 2) * 0.05
    }
    if (p.basket) {
      p.basket.position.x = k * 3.2
      p.basket.position.y = Math.sin(Math.min(k, 1) * Math.PI) * 1.2
    }
    if (p.lid) p.lid.rotation.x = -k * 1.9
    if (p.ask) {
      p.ask.visible = active && !solved
      p.ask.position.y = 4.6 + Math.sin(time * 2.5) * 0.25
    }
  })

  let body: ReactElement | null = null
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
          {world.area.theme.snow ? (
            <mesh material={M.snow} position={[0, 1.3, 0]} scale={[1, 0.35, 1]}>
              <cylinderGeometry args={[0.7, 0.75, 17.6, 12]} />
            </mesh>
          ) : (
            <mesh material={M.hedgeLight} position={[-3, 1.4, 0.1]}>
              <icosahedronGeometry args={[0.45, 1]} />
            </mesh>
          )}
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
    case 'drift': {
      const snow = o.kind === 'drift'
      body = (
        <>
          {(['hedgeL', 'hedgeR'] as const).map((k, side) => (
            <group key={k} ref={set(k)}>
              {Array.from({ length: 6 }, (_, i) => {
                const x = (side ? 1 : -1) * (0.8 + i * 1.6)
                return (
                  <group key={i} position={[x, (snow ? 0.6 : 1.1) + (i % 2) * 0.3, (i % 3) * 0.3]}>
                    <mesh material={snow ? (i % 2 ? M.snow : M.white) : i % 2 ? M.hedge : M.hedgeLight} scale={snow ? [1.5, 1, 1.3] : [1.2, 1.25, 1]} castShadow>
                      <icosahedronGeometry args={[1, snow ? 2 : 1]} />
                    </mesh>
                    {!snow &&
                      [0, 1, 2].map((f) => (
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
    }
    case 'icewall':
      body = (
        <group ref={set('melt')}>
          {Array.from({ length: 9 }, (_, i) => {
            const x = (i - 4) * 2.1
            const h = 2.6 + ((i * 7) % 3) * 0.6
            return (
              <mesh key={i} material={i % 2 ? M.ice : M.iceSolid} position={[x, h / 2, (i % 2) * 0.3]} rotation={[0, (i % 3) * 0.2, ((i % 3) - 1) * 0.06]} castShadow>
                <boxGeometry args={[2.1, h, 1.2]} />
              </mesh>
            )
          })}
          {[-2.4, 1.8].map((x, i) => (
            <mesh key={x} material={M.snow} position={[x, 3.3 + i * 0.3, 0.1]} scale={[1.6, 0.4, 0.9]}>
              <sphereGeometry args={[1, 12, 8]} />
            </mesh>
          ))}
        </group>
      )
      break
    case 'crab':
      body = <Crab set={set} />
      break
    case 'portcullis':
      body = (
        <>
          {[-2.6, 2.6].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh material={M.brick} position={[0, 2.6, 0]} castShadow>
                <boxGeometry args={[1.4, 5.2, 1.6]} />
              </mesh>
              <Crenels w={1.4} y={5.2} />
            </group>
          ))}
          <mesh material={M.brickDark} position={[0, 4.8, 0]} castShadow>
            <boxGeometry args={[3.8, 0.8, 1.4]} />
          </mesh>
          <group ref={set('grid')}>
            {[-1.35, -0.8, -0.27, 0.27, 0.8, 1.35].map((x) => (
              <mesh key={x} material={M.iron} position={[x, 2.2, 0]}>
                <boxGeometry args={[0.12, 4.4, 0.12]} />
              </mesh>
            ))}
            {[0.6, 1.6, 2.6, 3.6].map((h) => (
              <mesh key={h} material={M.iron} position={[0, h, 0]}>
                <boxGeometry args={[3, 0.12, 0.12]} />
              </mesh>
            ))}
          </group>
          {[-1, 1].map((side) => (
            <mesh key={side} material={M.brick} position={[side * 6.8, 1.4, 0]} castShadow>
              <boxGeometry args={[7.2, 2.8, 1]} />
            </mesh>
          ))}
        </>
      )
      break
    case 'bridge':
      body = area === 'castle' ? <Drawbridge set={set} /> : <PlankBridge set={set} area={area} />
      break
    case 'fork':
      body = <ForkWall world={world} set={set} ground={active && !solved ? ground : null} />
      break
    case 'order':
      body = (
        <>
          {[-7, -4.6, 4.6, 7].map((x, i) => (
            <mesh key={x} material={M.stoneDark} position={[x, 1.3, 0]} rotation={[0, 0, (i - 1.5) * 0.06]} castShadow>
              <boxGeometry args={[1, 2.6 + (i % 2) * 0.5, 0.8]} />
            </mesh>
          ))}
          <mesh ref={set('barrier')} material={M.glow} position={[0, 1.4, 0]}>
            <boxGeometry args={[8.4, 2.8, 0.1]} />
          </mesh>
        </>
      )
      break
    case 'collect':
      body = <Basket set={set} />
      break
    case 'boss':
      body = (
        <>
          <Boss id={world.area.boss} fx={boss} defeated={solved} />
          <group position={[0, 0, 10]}>
            <Chest set={set} solved={solved} />
          </group>
        </>
      )
      break
  }
  return (
    <group position={[o.pos.x, y, o.pos.z]} rotation={[0, yaw(o.dir), 0]}>
      {body}
      {(o.mode === 'popup' || o.mode === 'collect') && (
        <group ref={set('ask')}>
          <Label text={o.mode === 'collect' ? world.area.item : '?'} y={0} scale={1.4} bg="#ffc531" />
        </group>
      )}
    </group>
  )
}

type SetRef = (k: string) => (el: Object3D | null) => void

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

/** battlements on top of a wall/tower of width `w` */
function Crenels({ w, y, depth = 1.6 }: { w: number; y: number; depth?: number }) {
  const n = Math.max(2, Math.round(w / 0.7))
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} material={M.brick} position={[-w / 2 + (w / (n - 1)) * i * 0.9 + w * 0.05, y + 0.25, 0]}>
          <boxGeometry args={[0.35, 0.5, depth]} />
        </mesh>
      ))}
    </>
  )
}

function PlankBridge({ set, area }: { set: SetRef; area: AreaId }) {
  const ice = area === 'winter'
  const pier = area === 'seaside'
  const plank = ice ? [M.iceSolid, M.ice] : [M.wood, M.woodLight]
  const post = ice ? M.iceSolid : M.woodDark
  return (
    <>
      {[-7.5, 7.5].flatMap((z) =>
        [-1.7, 1.7].map((x) => (
          <mesh key={`${z}${x}`} material={post} position={[x, pier ? DECK_Y - 0.4 : DECK_Y + 0.6, z]} castShadow>
            <cylinderGeometry args={[0.15, 0.18, pier ? 4 : 2.4, 6]} />
          </mesh>
        )),
      )}
      <group ref={set('planks')}>
        {Array.from({ length: 21 }, (_, i) => (
          <group key={i} position={[0, DECK_Y - 0.08, -7.5 + i * 0.75]}>
            <mesh material={plank[i % 2]} castShadow receiveShadow>
              <boxGeometry args={[3.4, 0.16, 0.66]} />
            </mesh>
            {pier && i % 4 === 2 && (
              <mesh material={M.woodDark} position={[0, -1.6, 0]}>
                <boxGeometry args={[3.2, 0.2, 0.2]} />
              </mesh>
            )}
            {i % 4 === 0 &&
              [-1.7, 1.7].map((x) => (
                <mesh key={x} material={post} position={[x, pier ? -0.6 : 0.55, 0]}>
                  <boxGeometry args={[0.12, pier ? 3.4 : 1.1, 0.12]} />
                </mesh>
              ))}
            {[-1.7, 1.7].map((x) => (
              <mesh key={`r${x}`} material={pier ? M.rope : ice ? M.snow : M.woodLight} position={[x, 1.05, 0]}>
                <boxGeometry args={[pier ? 0.06 : 0.1, pier ? 0.06 : 0.1, 0.76]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </>
  )
}

function Drawbridge({ set }: { set: SetRef }) {
  return (
    <>
      {/* gatehouse on the far bank */}
      {[-2.9, 2.9].map((x) => (
        <group key={x} position={[x, 0, 9]}>
          <mesh material={M.brick} position={[0, 3.5, 0]} castShadow>
            <cylinderGeometry args={[1.3, 1.5, 7, 10]} />
          </mesh>
          <mesh material={M.red} position={[0, 8, 0]} castShadow>
            <coneGeometry args={[1.7, 2.4, 10]} />
          </mesh>
        </group>
      ))}
      <mesh material={M.brickDark} position={[0, 5.4, 9]} castShadow>
        <boxGeometry args={[4.6, 1.6, 1.6]} />
      </mesh>
      {([['drawNear', -7.6, 1], ['drawFar', 7.6, -1]] as const).map(([k, z, dir]) => (
        <group key={k} ref={set(k)} position={[0, DECK_Y, z]}>
          {Array.from({ length: 10 }, (_, i) => (
            <mesh key={i} material={i % 2 ? M.wood : M.woodLight} position={[0, -0.1, dir * (0.76 * i + 0.38)]} castShadow receiveShadow>
              <boxGeometry args={[3.4, 0.2, 0.74]} />
            </mesh>
          ))}
          {[-1.6, 1.6].map((x) => (
            <mesh key={x} material={M.woodDark} position={[x, 0.02, dir * 3.8]}>
              <boxGeometry args={[0.18, 0.12, 7.6]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* chains from the far leaf up to the gatehouse */}
      {[-1.6, 1.6].map((x) => (
        <mesh key={`c${x}`} material={M.iron} position={[x, 2.9, 5.6]} rotation={[0.9, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 6.5, 4]} />
        </mesh>
      ))}
    </>
  )
}

function Crab({ set }: { set: SetRef }) {
  return (
    <group ref={set('crab')} scale={1.6}>
      <mesh material={M.crab} position={[0, 0.9, 0]} scale={[1.5, 0.75, 1.1]} castShadow>
        <sphereGeometry args={[1, 18, 12]} />
      </mesh>
      {[-0.45, 0.45].map((x) => (
        <group key={x} position={[x, 1.5, -0.55]}>
          <mesh material={M.crab} position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.6, 6]} />
          </mesh>
          <mesh material={M.white} position={[0, 0.6, 0]}>
            <sphereGeometry args={[0.22, 12, 10]} />
          </mesh>
          <mesh material={M.dark} position={[0, 0.62, -0.17]}>
            <sphereGeometry args={[0.1, 10, 8]} />
          </mesh>
        </group>
      ))}
      <mesh material={M.dark} position={[0, 0.85, -1.05]} rotation={[0.3, 0, 0]} scale={[0.35, 0.12, 0.1]}>
        <sphereGeometry args={[1, 10, 6]} />
      </mesh>
      {([['clawL', -1], ['clawR', 1]] as const).map(([k, side]) => (
        <group key={k} ref={set(k)} position={[side * 1.4, 1, -0.6]}>
          <mesh material={M.crab} position={[side * 0.3, 0.2, -0.2]} rotation={[0, 0, side * -0.6]}>
            <cylinderGeometry args={[0.12, 0.14, 0.8, 6]} />
          </mesh>
          <mesh material={M.crabLight} position={[side * 0.55, 0.65, -0.35]} scale={[0.45, 0.55, 0.35]} castShadow>
            <sphereGeometry args={[1, 12, 10]} />
          </mesh>
          <mesh material={M.crab} position={[side * 0.75, 1.0, -0.35]} rotation={[0, 0, side * -0.5]} scale={[0.14, 0.4, 0.2]}>
            <sphereGeometry args={[1, 8, 6]} />
          </mesh>
        </group>
      ))}
      {[-1, 1].flatMap((side) =>
        [0, 1, 2].map((i) => (
          <mesh key={`${side}${i}`} material={M.crab} position={[side * 1.35, 0.45, -0.2 + i * 0.45]} rotation={[0, 0, side * 0.9]}>
            <cylinderGeometry args={[0.07, 0.05, 1.1, 5]} />
          </mesh>
        )),
      )}
      {[-1, 1].map((side) => (
        <mesh key={`b${side}`} material={M.pink} position={[side * 0.75, 1.05, -0.95]} scale={[0.2, 0.12, 0.05]}>
          <sphereGeometry args={[1, 8, 6]} />
        </mesh>
      ))}
    </group>
  )
}

/** fork: a wall with one archway per answer; solved walls sink into the ground */
function ForkWall({ world, set, ground }: { world: World; set: SetRef; ground: GroundChoices | null }) {
  const area = world.area.id
  const mat = area === 'winter' ? [M.iceSolid, M.ice] : area === 'seaside' ? [M.woodDark, M.wood] : area === 'castle' ? [M.stone, M.stoneDark] : [M.hedge, M.hedgeLight]
  // openings match world.archPositions; the logic's +side is local -x in this rotated group (see archSlot)
  const n = ground?.choices.length ?? 3
  const xs = Array.from({ length: n }, (_, i) => -archSlot(i, n))
  const gaps = 1.25 // half width of an opening
  const wallH = 2.8
  // wall pieces fill everything between the openings, out to the corridor edge
  const sorted = [...xs].sort((a, b) => a - b)
  const edges = [-10, ...sorted.flatMap((x) => [x - gaps, x + gaps]), 10]
  const pieces = Array.from({ length: n + 1 }, (_, i) => [edges[2 * i], edges[2 * i + 1]] as const)
  return (
    <group ref={set('sink')} position={[0, 0, -ARCH_BACK]}>
      {pieces.map(([a, b], i) => (
        <mesh key={i} material={mat[i % 2]} position={[(a + b) / 2, wallH / 2, 0]} castShadow>
          <boxGeometry args={[b - a, wallH, 1.2]} />
        </mesh>
      ))}
      {xs.map((x, i) => {
        const wrong = ground?.wrong.includes(i)
        return (
          <group key={i} position={[x, 0, 0]}>
            {/* torus lies in the XY plane: the upper half is the arch over the opening */}
            <mesh material={mat[0]} position={[0, wallH, 0]} castShadow>
              <torusGeometry args={[gaps + 0.3, 0.3, 6, 14, Math.PI]} />
            </mesh>
            {/* the answer hangs inside the arch, below the question card */}
            {ground && <Label text={ground.choices[i]} y={wallH + 0.55} scale={1} bg={wrong ? '#ffd5d3' : '#fff8ec'} />}
            {wrong && (
              <mesh material={M.iron} position={[0, 1.4, 0]}>
                <boxGeometry args={[gaps * 2, 2.8, 0.15]} />
              </mesh>
            )}
          </group>
        )
      })}
    </group>
  )
}

function Basket({ set }: { set: SetRef }) {
  return (
    <>
      <group ref={set('hedgeL')}>
        <Fence from={-9.5} to={-1.6} />
      </group>
      <group ref={set('hedgeR')}>
        <Fence from={1.6} to={9.5} />
      </group>
      <group ref={set('basket')}>
        <mesh material={M.woodDark} position={[0, 0.4, 0]} castShadow>
          <cylinderGeometry args={[0.7, 0.8, 0.8, 10]} />
        </mesh>
        <mesh material={M.woodLight} position={[0, 1.15, 0]} castShadow>
          <cylinderGeometry args={[0.75, 0.55, 0.7, 12, 1, true]} />
        </mesh>
        <mesh material={M.wood} position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.75, 0.06, 6, 16]} />
        </mesh>
        <mesh material={M.wood} position={[0, 1.6, 0]}>
          <torusGeometry args={[0.6, 0.05, 6, 16, Math.PI]} />
        </mesh>
      </group>
    </>
  )
}

function Chest({ set, solved }: { set: SetRef; solved: boolean }) {
  return (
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

function Pads({ world, o, choices, wrong }: { world: World; o: Obstacle } & GroundChoices) {
  const positions = useMemo(() => world.padPositions(o, choices.length), [world, o, choices.length])
  return (
    <>
      {positions.map((p, i) => (
        <Pad
          key={`${o.index}-${i}-${choices[i]}`}
          pos={p}
          y={world.heightAt(p.x, p.z)}
          text={choices[i]}
          state={wrong.includes(i) ? 'wrong' : 'idle'}
        />
      ))}
    </>
  )
}

const padMat = { idle: toon('#f1e4c4'), wrong: toon('#e5484d') }

function Pad({ pos, y, text, state }: { pos: Vector3; y: number; text: string; state: 'idle' | 'wrong' }) {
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
      <Label text={text} y={1.9} scale={1.1} bg={state === 'wrong' ? '#ffd5d3' : '#fff8ec'} />
    </group>
  )
}

// ---------- items to collect ----------

function itemModel(item: string): ReactElement {
  switch (item) {
    case '🍄':
      return (
        <>
          <mesh material={M.cream} position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.1, 0.13, 0.4, 8]} />
          </mesh>
          <mesh material={M.red} position={[0, 0.42, 0]} scale={[1, 0.6, 1]} castShadow>
            <sphereGeometry args={[0.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          {[0, 2.1, 4.2].map((a) => (
            <mesh key={a} material={M.white} position={[Math.cos(a) * 0.17, 0.55, Math.sin(a) * 0.17]}>
              <sphereGeometry args={[0.05, 6, 4]} />
            </mesh>
          ))}
        </>
      )
    case '🎁':
      return (
        <group position={[0, 0.3, 0]}>
          <mesh material={M.red} castShadow>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
          </mesh>
          {[0, Math.PI / 2].map((r) => (
            <mesh key={r} material={M.gold} rotation={[0, r, 0]}>
              <boxGeometry args={[0.52, 0.52, 0.1]} />
            </mesh>
          ))}
          {[-1, 1].map((x) => (
            <mesh key={x} material={M.gold} position={[x * 0.1, 0.3, 0]} rotation={[0, 0, x * 0.6]}>
              <torusGeometry args={[0.09, 0.03, 6, 10]} />
            </mesh>
          ))}
        </group>
      )
    case '🐚':
      return (
        <group position={[0, 0.3, 0]} rotation={[-0.5, 0, 0]}>
          <mesh material={M.pink} scale={[1, 0.35, 1]} castShadow>
            <coneGeometry args={[0.35, 0.6, 9]} />
          </mesh>
          <mesh material={M.cream} position={[0, -0.12, -0.28]} scale={[0.5, 0.25, 0.3]}>
            <sphereGeometry args={[0.3, 8, 6]} />
          </mesh>
        </group>
      )
    default:
      return (
        <mesh material={M.gold} position={[0, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.08, 16]} />
        </mesh>
      )
  }
}

function Items({ world, o, carried }: { world: World; o: Obstacle; carried: MutableRefObject<Set<number>> }) {
  const pts = useMemo(() => world.itemPositions(o), [world, o])
  const refs = useRef<(Group | null)[]>([])
  const pop = useRef(pts.map(() => 1))
  const model = useMemo(() => itemModel(world.area.item), [world])
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    pts.forEach((p, i) => {
      const g = refs.current[i]
      if (!g) return
      const gone = carried.current.has(i)
      pop.current[i] = damp(pop.current[i], gone ? 0 : 1, gone ? 10 : 3, dt)
      const s = pop.current[i]
      g.visible = s > 0.02
      g.scale.setScalar(s * 1.5)
      g.position.y = world.heightAt(p.x, p.z) + Math.sin(t * 2 + i) * 0.1 + (1 - s) * 1.5
      g.rotation.y = t + i
    })
  })
  return (
    <>
      {pts.map((p, i) => (
        <group key={i} ref={(el) => void (refs.current[i] = el)} position={[p.x, world.heightAt(p.x, p.z), p.z]}>
          {model}
        </group>
      ))}
    </>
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
