/** Landmarks beside the trail, one set per area. Pure decoration (no game rules). */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Group, InstancedMesh, MeshBasicMaterial, Object3D, Vector3 } from 'three'
import { toon } from './materials'
import { Label, M, yaw } from './Props'
import { rng, type World } from './world'

/** point beside the trail: `s` along it, `off` metres to the side (negative = left, positive = towards -x on a +z trail) */
function beside(world: World, s: number, off: number) {
  const { p, dir } = world.at(s)
  const q = p.addScaledVector(new Vector3(-dir.z, 0, dir.x), off)
  return { p: q.setY(world.heightAt(q.x, q.z)), yaw: yaw(dir) }
}

/** a fixed world point on the terrain */
const ground = (world: World, x: number, z: number, rot = 0): At => ({ p: new Vector3(x, world.heightAt(x, z), z), yaw: rot })

export function Landmarks({ world, name }: { world: World; name: string }) {
  const sign = beside(world, 10, 4.5)
  const id = world.area.id
  return (
    <>
      {id === 'valley' && <Valley world={world} />}
      {id === 'winter' && <Winter world={world} />}
      {id === 'seaside' && <Seaside world={world} />}
      {id === 'castle' && <Castle world={world} />}
      <group position={sign.p} rotation={[0, sign.yaw + Math.PI, 0]}>
        <mesh material={M.woodDark} position={[0, 1, 0]}>
          <boxGeometry args={[0.15, 2, 0.15]} />
        </mesh>
        <Label text={`${world.area.icon} ${name}`} y={2.2} scale={0.7} bg="#fbe3c4" />
      </group>
    </>
  )
}

function Valley({ world }: { world: World }) {
  const L = world.length
  return (
    <>
      <Cottage at={beside(world, 16, -17)} />
      <StorkNest at={beside(world, 20, -17)} />
      <Windmill at={beside(world, L * 0.28, 42)} />
      <Shrine at={beside(world, L * 0.62, 5.5)} />
      <BigTree at={beside(world, L * 0.82, -20)} />
      <Fireflies world={world} />
    </>
  )
}

const W = {
  carrot: toon('#ff8a2a'),
  coal: toon('#2b2b33'),
  tent: toon('#d9573f'),
  lamp: new MeshBasicMaterial({ color: '#ffd98a' }),
  stripe: toon('#e2574c'),
  sail: toon('#fffaf0'),
  hull: toon('#2f6db5'),
  umbrellaA: toon('#ff8f6b'),
  umbrellaB: toon('#fff4e0'),
  banner: toon('#c0392b'),
  bannerB: toon('#f1c40f'),
  roof: toon('#a63a2a'),
}

// ---------- winter ----------

function Winter({ world }: { world: World }) {
  const L = world.length
  const lamps = useMemo(() => Array.from({ length: 9 }, (_, i) => beside(world, 30 + i * ((L - 80) / 8), i % 2 ? 6.5 : -6.5)), [world, L])
  // ice-fishing tent on the frozen river, away from the bridge
  const tent = useMemo(() => {
    const b = world.bridge
    const across = new Vector3(-b.dir.z, 0, b.dir.x)
    const p = b.pos.clone().addScaledVector(across, 26)
    return { p: p.setY(-0.95), yaw: 0.4 }
  }, [world])
  return (
    <>
      <Cottage at={beside(world, 16, -17)} roof={M.snow} />
      <Snowman at={beside(world, 22, 7)} />
      <Snowman at={beside(world, L * 0.45, -9)} scale={1.3} />
      <Snowman at={beside(world, L * 0.75, 8.5)} />
      <Sled at={beside(world, 26, -6)} />
      <IceTent at={tent} />
      <BigFir at={beside(world, L * 0.6, 22)} />
      {lamps.map((at, i) => (
        <Lantern key={i} at={at} />
      ))}
    </>
  )
}

function Snowman({ at, scale = 1 }: { at: At; scale?: number }) {
  return (
    <group position={at.p} rotation={[0, at.yaw + Math.PI + 0.4, 0]} scale={scale}>
      {[
        [0.75, 0.6],
        [0.55, 1.6],
        [0.4, 2.35],
      ].map(([r, y]) => (
        <mesh key={y} material={M.snow} position={[0, y, 0]} castShadow>
          <sphereGeometry args={[r, 16, 12]} />
        </mesh>
      ))}
      <mesh material={W.carrot} position={[0, 2.35, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.07, 0.4, 8]} />
      </mesh>
      {[-0.14, 0.14].map((x) => (
        <mesh key={x} material={W.coal} position={[x, 2.48, 0.35]}>
          <sphereGeometry args={[0.05, 6, 4]} />
        </mesh>
      ))}
      {[1.8, 1.5].map((y) => (
        <mesh key={y} material={W.coal} position={[0, y, 0.53]}>
          <sphereGeometry args={[0.06, 6, 4]} />
        </mesh>
      ))}
      <mesh material={W.coal} position={[0, 2.82, 0]}>
        <cylinderGeometry args={[0.28, 0.28, 0.42, 12]} />
      </mesh>
      <mesh material={W.coal} position={[0, 2.62, 0]}>
        <cylinderGeometry args={[0.45, 0.45, 0.05, 14]} />
      </mesh>
      <mesh material={W.stripe} position={[0, 2.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.09, 6, 16]} />
      </mesh>
      {[-1, 1].map((x) => (
        <mesh key={x} material={M.woodDark} position={[x * 0.85, 1.75, 0]} rotation={[0, 0, x * -0.9]}>
          <cylinderGeometry args={[0.03, 0.04, 0.9, 4]} />
        </mesh>
      ))}
    </group>
  )
}

function Sled({ at }: { at: At }) {
  return (
    <group position={at.p} rotation={[0, at.yaw + 1.1, 0]}>
      <mesh material={M.red} position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.8, 0.1, 1.6]} />
      </mesh>
      {[-0.35, 0.35].map((x) => (
        <mesh key={x} material={M.woodDark} position={[x, 0.15, 0]}>
          <boxGeometry args={[0.06, 0.06, 1.9]} />
        </mesh>
      ))}
      {[-0.6, 0, 0.6].flatMap((z) =>
        [-0.35, 0.35].map((x) => (
          <mesh key={`${x}${z}`} material={M.woodDark} position={[x, 0.3, z]}>
            <boxGeometry args={[0.05, 0.3, 0.05]} />
          </mesh>
        )),
      )}
    </group>
  )
}

function IceTent({ at }: { at: At }) {
  return (
    <group position={at.p} rotation={[0, at.yaw, 0]}>
      <mesh material={W.tent} position={[0, 1.1, 0]} castShadow>
        <coneGeometry args={[1.5, 2.2, 6]} />
      </mesh>
      <mesh material={M.dark} position={[0, 0.5, 1.15]}>
        <boxGeometry args={[0.7, 1, 0.05]} />
      </mesh>
      <mesh material={M.water} position={[1.8, 0.03, 0.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.35, 12]} />
      </mesh>
    </group>
  )
}

function BigFir({ at }: { at: At }) {
  return (
    <group position={at.p}>
      <mesh material={M.woodDark} position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.6, 0.9, 3, 8]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} position={[0, 4 + i * 2.6, 0]}>
          <mesh material={M.hedge} castShadow>
            <coneGeometry args={[6 - i * 1.1, 4.5, 10]} />
          </mesh>
          <mesh material={M.snow} position={[0, 0.9, 0]}>
            <coneGeometry args={[(6 - i * 1.1) * 0.62, 2.6, 10]} />
          </mesh>
        </group>
      ))}
      <mesh material={M.gold} position={[0, 17.5, 0]}>
        <octahedronGeometry args={[0.7, 0]} />
      </mesh>
    </group>
  )
}

function Lantern({ at }: { at: At }) {
  return (
    <group position={at.p}>
      <mesh material={M.dark} position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.06, 0.08, 2.4, 6]} />
      </mesh>
      <mesh material={W.lamp} position={[0, 2.55, 0]}>
        <boxGeometry args={[0.32, 0.4, 0.32]} />
      </mesh>
      <mesh material={M.dark} position={[0, 2.85, 0]}>
        <coneGeometry args={[0.3, 0.25, 4]} />
      </mesh>
    </group>
  )
}

// ---------- seaside ----------

function Seaside({ world }: { world: World }) {
  const L = world.length
  return (
    <>
      <Lighthouse at={ground(world, -60, L * 0.42)} />
      <Boat at={{ p: new Vector3(-125, -1, L * 0.3), yaw: 0.6 }} />
      <Boat at={{ p: new Vector3(-150, -1, L * 0.7), yaw: -0.8 }} scale={1.4} />
      <Umbrella at={beside(world, 30, 12)} />
      <Umbrella at={beside(world, L * 0.55, 13)} color={W.hull} />
      <Windbreak at={beside(world, 34, 14)} />
      <DuneFence world={world} />
      <Gulls world={world} />
    </>
  )
}

function Lighthouse({ at }: { at: At }) {
  const beam = useRef<Group>(null)
  useFrame((_, dt) => beam.current && (beam.current.rotation.y += dt * 0.8))
  return (
    <group position={at.p}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} material={i % 2 ? M.white : W.stripe} position={[0, 1.6 + i * 3.2, 0]} castShadow>
          <cylinderGeometry args={[2.2 - (i + 1) * 0.22, 2.2 - i * 0.22, 3.2, 14]} />
        </mesh>
      ))}
      <mesh material={M.dark} position={[0, 16.3, 0]}>
        <cylinderGeometry args={[1.6, 1.6, 0.3, 14]} />
      </mesh>
      <mesh material={W.lamp} position={[0, 17.3, 0]}>
        <cylinderGeometry args={[0.9, 0.9, 1.7, 12]} />
      </mesh>
      <mesh material={W.stripe} position={[0, 18.8, 0]}>
        <coneGeometry args={[1.3, 1.4, 12]} />
      </mesh>
      <group ref={beam} position={[0, 17.3, 0]}>
        <mesh position={[0, 0, 5]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[1.2, 9, 12, 1, true]} />
          <meshBasicMaterial color="#fff3c4" transparent opacity={0.25} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}

function Boat({ at, scale = 1 }: { at: At; scale?: number }) {
  const ref = useRef<Group>(null)
  useFrame((s) => {
    if (!ref.current) return
    const t = s.clock.elapsedTime + at.p.z
    ref.current.position.y = at.p.y + Math.sin(t * 1.1) * 0.15
    ref.current.rotation.z = Math.sin(t * 0.9) * 0.06
  })
  return (
    <group ref={ref} position={at.p} rotation={[0, at.yaw, 0]} scale={scale}>
      <mesh material={W.hull} position={[0, 0.2, 0]} scale={[1, 0.5, 2.6]} castShadow>
        <sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
      </mesh>
      <mesh material={M.cream} position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 2.6, 1]}>
        <circleGeometry args={[0.98, 14]} />
      </mesh>
      <mesh material={M.woodDark} position={[0, 2.6, 0.2]}>
        <cylinderGeometry args={[0.07, 0.08, 5, 6]} />
      </mesh>
      <mesh material={W.sail} position={[0, 2.8, -0.75]} rotation={[0, Math.PI / 2, 0]}>
        <coneGeometry args={[1.4, 4.2, 3, 1]} />
      </mesh>
    </group>
  )
}

function Umbrella({ at, color = W.umbrellaA }: { at: At; color?: ReturnType<typeof toon> }) {
  return (
    <group position={at.p} rotation={[0.12, at.yaw, 0.08]}>
      <mesh material={M.cream} position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 2.4, 6]} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <mesh key={i} material={i % 2 ? W.umbrellaB : color} position={[0, 2.35, 0]} rotation={[0, (i * Math.PI) / 4, 0]} castShadow>
          <coneGeometry args={[1.6, 0.6, 2, 1, true, 0, Math.PI / 4 + 0.01]} />
        </mesh>
      ))}
      <mesh material={W.umbrellaB} position={[0.9, 0.08, 0.6]} rotation={[-Math.PI / 2, 0, 0.4]}>
        <planeGeometry args={[0.9, 1.8]} />
      </mesh>
    </group>
  )
}

function Windbreak({ at }: { at: At }) {
  return (
    <group position={at.p} rotation={[0, at.yaw + 0.3, 0]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} material={i % 2 ? M.white : W.hull} position={[(i - 2) * 0.8, 0.6, Math.abs(i - 2) * 0.25]} rotation={[0, (i - 2) * 0.25, 0]}>
          <boxGeometry args={[0.8, 1.2, 0.04]} />
        </mesh>
      ))}
    </group>
  )
}

/** weathered wooden dune fences along the beach side */
function DuneFence({ world }: { world: World }) {
  const posts = useMemo(() => {
    const out: At[] = []
    for (let s = 40; s < world.length - 40; s += 2.2) if (Math.floor(s / 40) % 2 === 0) out.push(beside(world, s, 17))
    return out
  }, [world])
  return (
    <>
      {posts.map((at, i) => (
        <mesh key={i} material={M.woodLight} position={[at.p.x, at.p.y + 0.5, at.p.z]} rotation={[0, at.yaw, (i % 3) * 0.08 - 0.08]}>
          <boxGeometry args={[0.12, 1 + (i % 2) * 0.25, 0.12]} />
        </mesh>
      ))}
    </>
  )
}

/** seagulls gliding in slow circles */
function Gulls({ world }: { world: World }) {
  const ref = useRef<Group>(null)
  const birds = useMemo(() => {
    const r = rng(5)
    return Array.from({ length: 7 }, () => ({ c: world.at(r() * world.length).p.add(new Vector3(-20 - r() * 30, 0, 0)), rad: 8 + r() * 14, h: 14 + r() * 10, sp: 0.2 + r() * 0.25, ph: r() * 6 }))
  }, [world])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    ref.current?.children.forEach((g, i) => {
      const b = birds[i]
      const a = t * b.sp + b.ph
      g.position.set(b.c.x + Math.cos(a) * b.rad, b.h + Math.sin(t * 0.7 + i) * 0.6, b.c.z + Math.sin(a) * b.rad)
      g.rotation.y = -a
      const flap = Math.sin(t * 5 + i) * 0.35
      g.children[0].rotation.z = 0.25 + flap
      g.children[1].rotation.z = -0.25 - flap
    })
  })
  return (
    <group ref={ref}>
      {birds.map((_, i) => (
        <group key={i}>
          {[-1, 1].map((x) => (
            <mesh key={x} material={M.white} position={[x * 0.45, 0, 0]}>
              <boxGeometry args={[0.9, 0.04, 0.3]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

// ---------- castle ----------

function Castle({ world }: { world: World }) {
  const L = world.length
  const end = world.at(L)
  // the castle stands behind the end of the trail, facing the fox
  const keep = useMemo(() => ({ p: end.p.clone().addScaledVector(end.dir, 26).setY(world.heightAt(end.p.x + end.dir.x * 26, end.p.z + end.dir.z * 26)), yaw: yaw(end.dir) }), [world, end])
  const banners = useMemo(() => Array.from({ length: 8 }, (_, i) => beside(world, 40 + i * ((L - 100) / 7), i % 2 ? 7 : -7)), [world, L])
  return (
    <>
      <RedCastle at={keep} />
      <Windmill at={beside(world, L * 0.3, -40)} />
      <Shrine at={beside(world, L * 0.15, 5.5)} />
      {banners.map((at, i) => (
        <Banner key={i} at={at} alt={i % 2 === 1} />
      ))}
    </>
  )
}

/** Trakai-style red brick island castle: square walls, round corner towers, a tall keep */
function RedCastle({ at }: { at: At }) {
  const W2 = 13
  return (
    <group position={at.p} rotation={[0, at.yaw, 0]}>
      {[
        [0, -W2],
        [0, W2],
        [-W2, 0],
        [W2, 0],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, i < 2 ? 0 : Math.PI / 2, 0]}>
          <mesh material={M.brick} position={[0, 3, 0]} castShadow receiveShadow>
            <boxGeometry args={[W2 * 2, 6, 1.6]} />
          </mesh>
          {Array.from({ length: 14 }, (_, k) => (
            <mesh key={k} material={M.brick} position={[-W2 + 1 + k * ((W2 * 2 - 2) / 13), 6.35, 0]}>
              <boxGeometry args={[0.8, 0.7, 1.7]} />
            </mesh>
          ))}
        </group>
      ))}
      {[
        [-W2, -W2],
        [W2, -W2],
        [-W2, W2],
        [W2, W2],
      ].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh material={M.brick} position={[0, 4.5, 0]} castShadow>
            <cylinderGeometry args={[2.4, 2.7, 9, 14]} />
          </mesh>
          <mesh material={W.roof} position={[0, 10.6, 0]} castShadow>
            <coneGeometry args={[3, 3.4, 14]} />
          </mesh>
        </group>
      ))}
      {/* gate in the front wall */}
      <mesh material={M.dark} position={[0, 1.9, -W2 - 0.82]}>
        <boxGeometry args={[3, 3.8, 0.05]} />
      </mesh>
      <mesh material={M.brickDark} position={[0, 4.6, -W2 - 0.4]}>
        <boxGeometry args={[4.4, 1.4, 2.4]} />
      </mesh>
      {/* keep */}
      <mesh material={M.brick} position={[0, 8, 3]} castShadow>
        <boxGeometry args={[9, 16, 9]} />
      </mesh>
      <mesh material={W.roof} position={[0, 18.5, 3]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[7, 5, 4]} />
      </mesh>
      {[-2.5, 0, 2.5].map((x) => (
        <mesh key={x} material={M.dark} position={[x, 12, -1.55]}>
          <boxGeometry args={[0.7, 1.6, 0.05]} />
        </mesh>
      ))}
      <Banner at={{ p: new Vector3(0, 21, 3), yaw: 0 }} alt={false} />
    </group>
  )
}

function Banner({ at, alt }: { at: At; alt: boolean }) {
  const flag = useRef<Group>(null)
  useFrame((s) => flag.current && (flag.current.rotation.y = Math.sin(s.clock.elapsedTime * 2 + at.p.x) * 0.25))
  return (
    <group position={at.p}>
      <mesh material={M.woodDark} position={[0, 2, 0]}>
        <cylinderGeometry args={[0.06, 0.08, 4, 6]} />
      </mesh>
      <group ref={flag} position={[0, 3.4, 0]}>
        <mesh material={alt ? W.bannerB : W.banner} position={[0.6, 0, 0]}>
          <boxGeometry args={[1.2, 0.9, 0.04]} />
        </mesh>
      </group>
    </group>
  )
}

// ---------- shared / valley ----------

type At = { p: Vector3; yaw: number }

function Cottage({ at, roof = M.red }: { at: At; roof?: ReturnType<typeof toon> }) {
  return (
    <group position={at.p} rotation={[0, at.yaw + 0.5, 0]}>
      <mesh material={M.cream} position={[0, 1.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[5, 3.2, 4]} />
      </mesh>
      <mesh material={roof} position={[0, 4.1, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 0.6, 1]} castShadow>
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

