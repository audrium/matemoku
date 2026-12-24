/**
 * The four bosses, built from primitives with toon shading and inked outlines (no model files to load).
 * Funny, not scary: Tinginys (lazy sloth), Nuobodulys (yawning snow yeti), Nežiniukas (muddled octopus),
 * Užmaršius (forgetful little dragon). Animations: idle, hit (squash + dizzy stars), laugh, befriended.
 */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import { BackSide, Group, MeshBasicMaterial, SpriteMaterial, type Material, type Object3D } from 'three'
import type { BossId } from './areas'
import { labelTexture, toon } from './materials'

export interface BossFx {
  name: string
  /** hits still needed */
  hp: number
  /** bumped on every correct answer (hit animation) */
  hit: number
  /** bumped on every wrong answer (laugh animation) */
  laugh: number
}

const ink = new MeshBasicMaterial({ color: '#3a2216', side: BackSide })
const C = {
  white: toon('#ffffff'),
  black: toon('#24160f'),
  shine: new MeshBasicMaterial({ color: '#ffffff' }),
  blush: toon('#ff9fb0'),
  mouth: toon('#7a2b2b'),
  tongue: toon('#ff7f8f'),
  gold: toon('#ffc531'),
  // Tinginys
  slothFur: toon('#a5825e'),
  slothFace: toon('#f0dcb8'),
  slothMask: toon('#6f4f36'),
  leaf: toon('#6fbf4a'),
  claw: toon('#f6eedc'),
  // Nuobodulys
  yeti: toon('#f5f9ff'),
  yetiFace: toon('#9cc3ea'),
  horn: toon('#e9dcc0'),
  scarfA: toon('#e2574c'),
  scarfB: toon('#fff4e0'),
  // Nežiniukas
  octo: toon('#c88be3'),
  octoLight: toon('#e8c2f5'),
  hat: toon('#2f6db5'),
  // Užmaršius
  dragon: toon('#69c06a'),
  dragonDark: toon('#3f9a55'),
  belly: toon('#f6e7a8'),
  wing: toon('#f2a65a'),
}

type V3 = [number, number, number]
type Geo = 'sphere' | 'cyl' | 'cone' | 'torus' | 'box'

/** a mesh with an inked back-face outline */
function Part({ geo = 'sphere', args, mat, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], outline = true, refFn }: { geo?: Geo; args?: number[]; mat: Material; p?: V3; s?: V3 | number; r?: V3; outline?: boolean; refFn?: (el: Object3D | null) => void }) {
  const g = (k: string) => {
    switch (geo) {
      case 'cyl':
        return <cylinderGeometry key={k} args={(args as [number, number, number, number]) ?? [1, 1, 1, 12]} />
      case 'cone':
        return <coneGeometry key={k} args={(args as [number, number, number]) ?? [1, 1, 12]} />
      case 'torus':
        return <torusGeometry key={k} args={(args as [number, number, number, number, number]) ?? [1, 0.2, 8, 20, Math.PI * 2]} />
      case 'box':
        return <boxGeometry key={k} args={(args as [number, number, number]) ?? [1, 1, 1]} />
      default:
        return <sphereGeometry key={k} args={(args as [number, number, number]) ?? [1, 20, 14]} />
    }
  }
  return (
    <group ref={refFn} position={p} scale={s} rotation={r}>
      <mesh material={mat} castShadow>
        {g('m')}
      </mesh>
      {outline && (
        <mesh material={ink} scale={1.06}>
          {g('o')}
        </mesh>
      )}
    </group>
  )
}

type Reg = (k: string) => (el: Object3D | null) => void

/** big cartoon eye: white, pupil looking (dx, dy), shine, optional sleepy lid */
function Eye({ p, r = 0.32, look = [0, 0], lid, reg, k }: { p: V3; r?: number; look?: [number, number]; lid?: Material; reg: Reg; k: string }) {
  return (
    <group position={p} ref={reg(k)}>
      <Part mat={C.white} s={[r, r * 1.1, r * 0.7]} />
      <Part mat={C.black} p={[look[0] * r * 0.35, look[1] * r * 0.35, r * 0.55]} s={[r * 0.55, r * 0.62, r * 0.3]} outline={false} />
      <mesh material={C.shine} position={[look[0] * r * 0.35 + r * 0.18, look[1] * r * 0.35 + r * 0.22, r * 0.72]}>
        <sphereGeometry args={[r * 0.14, 8, 6]} />
      </mesh>
      {lid && <Part mat={lid} p={[0, r * 0.25, 0.02]} s={[r * 1.08, r * 0.9, r * 0.78]} args={[1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} outline={false} />}
    </group>
  )
}

/** smile (closed) and open laughing mouth; the frame loop toggles them */
function Mouth({ p, w = 0.35, reg }: { p: V3; w?: number; reg: Reg }) {
  return (
    <group position={p}>
      <group ref={reg('smile')}>
        <Part geo="torus" args={[w, w * 0.18, 6, 16, Math.PI]} mat={C.mouth} r={[0, 0, Math.PI]} outline={false} />
      </group>
      <group ref={reg('open')} visible={false}>
        <Part mat={C.mouth} s={[w * 1.1, w * 0.85, w * 0.4]} />
        <Part mat={C.tongue} p={[0, -w * 0.4, w * 0.18]} s={[w * 0.6, w * 0.3, w * 0.25]} outline={false} />
      </group>
    </group>
  )
}

const Tinginys = ({ reg }: { reg: Reg }) => (
  <>
    <Part mat={C.slothFur} p={[0, 1.7, 0]} s={[1.65, 1.6, 1.45]} />
    {/* moss and a leaf sprout on the head */}
    <Part mat={C.leaf} p={[0, 3.25, -0.1]} s={[0.5, 0.18, 0.45]} />
    <Part geo="cone" args={[0.25, 0.7, 6]} mat={C.leaf} p={[0.15, 3.6, 0]} r={[0, 0, -0.5]} s={[1, 1, 0.4]} />
    <Part mat={C.slothFace} p={[0, 2.05, 1.05]} s={[1.05, 0.85, 0.6]} />
    {/* droopy sloth eye mask */}
    {[-1, 1].map((x) => (
      <Part key={x} mat={C.slothMask} p={[x * 0.45, 2.2, 1.45]} r={[0, 0, x * -0.5]} s={[0.42, 0.24, 0.2]} outline={false} />
    ))}
    <Eye p={[-0.45, 2.22, 1.55]} r={0.2} lid={C.slothMask} reg={reg} k="eyeL" />
    <Eye p={[0.45, 2.22, 1.55]} r={0.2} lid={C.slothMask} reg={reg} k="eyeR" />
    <Part mat={C.black} p={[0, 1.95, 1.68]} s={[0.17, 0.12, 0.1]} outline={false} />
    <Mouth p={[0, 1.72, 1.6]} w={0.24} reg={reg} />
    {[-1, 1].map((x) => (
      <Part key={`b${x}`} mat={C.blush} p={[x * 0.75, 1.85, 1.38]} s={[0.16, 0.09, 0.05]} outline={false} />
    ))}
    {/* long lazy arms with claws */}
    {(['armL', 'armR'] as const).map((k, i) => {
      const x = i ? 1 : -1
      return (
        <group key={k} ref={reg(k)} position={[x * 1.45, 2.2, 0.3]}>
          <Part geo="cyl" args={[0.28, 0.24, 1.9, 10]} mat={C.slothFur} p={[x * 0.25, -0.85, 0.2]} r={[0.2, 0, x * 0.25]} />
          {[-0.12, 0, 0.12].map((dz) => (
            <Part key={dz} geo="cone" args={[0.06, 0.35, 5]} mat={C.claw} p={[x * 0.5, -1.9, 0.35 + dz * 2]} r={[Math.PI, 0, 0]} outline={false} />
          ))}
        </group>
      )
    })}
    {[-1, 1].map((x) => (
      <Part key={`f${x}`} mat={C.slothFur} p={[x * 0.8, 0.35, 0.7]} s={[0.5, 0.35, 0.65]} />
    ))}
  </>
)

const Nuobodulys = ({ reg }: { reg: Reg }) => (
  <>
    <Part mat={C.yeti} p={[0, 1.8, 0]} s={[1.6, 1.75, 1.45]} />
    {/* fluff tufts */}
    {[0, 1, 2, 3, 4, 5, 6].map((i) => (
      <Part key={i} mat={C.yeti} p={[Math.cos(i * 0.9) * 1.4, 1.0 + (i % 3) * 0.8, Math.sin(i * 0.9) * 1.1 - 0.2]} s={0.55} />
    ))}
    {[-1, 1].map((x) => (
      <Part key={`h${x}`} geo="cone" args={[0.2, 0.75, 8]} mat={C.horn} p={[x * 0.75, 3.55, -0.1]} r={[0, 0, x * -0.35]} />
    ))}
    <Part mat={C.yetiFace} p={[0, 2.25, 1.0]} s={[1.0, 0.85, 0.55]} />
    <Eye p={[-0.38, 2.5, 1.42]} r={0.22} lid={C.yetiFace} reg={reg} k="eyeL" />
    <Eye p={[0.38, 2.5, 1.42]} r={0.22} lid={C.yetiFace} reg={reg} k="eyeR" />
    <Part mat={C.hat} p={[0, 2.2, 1.56]} s={[0.14, 0.11, 0.1]} outline={false} />
    {/* a big yawn: the open mouth shows most of the time, the smile only when happy */}
    <Mouth p={[0, 1.88, 1.48]} w={0.3} reg={reg} />
    {/* striped scarf */}
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
      <Part key={`s${i}`} geo="torus" args={[1.28, 0.2, 6, 4, Math.PI / 4]} mat={i % 2 ? C.scarfB : C.scarfA} p={[0, 1.35, 0.1]} r={[Math.PI / 2, 0, (i * Math.PI) / 4]} outline={false} />
    ))}
    <Part mat={C.scarfA} p={[0.6, 0.85, 1.2]} s={[0.25, 0.55, 0.12]} r={[0, 0, 0.2]} />
    {(['armL', 'armR'] as const).map((k, i) => {
      const x = i ? 1 : -1
      return (
        <group key={k} ref={reg(k)} position={[x * 1.5, 1.9, 0.2]}>
          <Part mat={C.yeti} p={[x * 0.35, -0.5, 0.15]} s={[0.42, 0.75, 0.42]} r={[0, 0, x * 0.4]} />
        </group>
      )
    })}
    {[-1, 1].map((x) => (
      <Part key={`f${x}`} mat={C.yeti} p={[x * 0.7, 0.3, 0.6]} s={[0.5, 0.3, 0.6]} />
    ))}
  </>
)

const Neziniukas = ({ reg }: { reg: Reg }) => (
  <>
    <Part mat={C.octo} p={[0, 2.3, 0]} s={[1.45, 1.6, 1.4]} />
    {[0, 1, 2, 3].map((i) => (
      <Part key={`spot${i}`} mat={C.octoLight} p={[Math.cos(i * 1.7) * 1.1, 2.9 + (i % 2) * 0.4, Math.sin(i * 1.7) * 0.9 - 0.3]} s={[0.22, 0.18, 0.1]} outline={false} />
    ))}
    {/* sailor hat, a bit crooked */}
    <group position={[0.2, 3.85, 0]} rotation={[0, 0, -0.25]}>
      <Part geo="cyl" args={[0.75, 0.85, 0.5, 16]} mat={C.white} />
      <Part geo="cyl" args={[0.86, 0.86, 0.14, 16]} mat={C.hat} p={[0, -0.18, 0]} outline={false} />
    </group>
    {/* confused eyes looking in different directions, one bigger */}
    <Eye p={[-0.5, 2.5, 1.12]} r={0.38} look={[-0.6, 0.5]} reg={reg} k="eyeL" />
    <Eye p={[0.5, 2.45, 1.15]} r={0.3} look={[0.5, -0.4]} reg={reg} k="eyeR" />
    <Mouth p={[0, 1.75, 1.3]} w={0.22} reg={reg} />
    {[-1, 1].map((x) => (
      <Part key={`b${x}`} mat={C.blush} p={[x * 0.95, 2.0, 1.05]} s={[0.17, 0.1, 0.05]} outline={false} />
    ))}
    {/* curly tentacles */}
    {Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3
      return (
        <group key={`t${i}`} ref={i === 1 ? reg('armL') : i === 4 ? reg('armR') : undefined} position={[Math.sin(a) * 1.0, 1.0, Math.cos(a) * 0.9]} rotation={[0, a, 0]}>
          <Part geo="cyl" args={[0.3, 0.2, 1.2, 10]} mat={C.octo} p={[0, -0.3, 0.3]} r={[0.7, 0, 0]} />
          <Part geo="torus" args={[0.3, 0.14, 8, 14, Math.PI * 1.4]} mat={C.octo} p={[0, -0.55, 0.95]} r={[0, Math.PI / 2, 0]} />
        </group>
      )
    })}
    {/* floating question mark */}
    <group ref={reg('q')} position={[1.6, 4.4, 0]}>
      <Part geo="torus" args={[0.32, 0.11, 8, 16, Math.PI * 1.5]} mat={C.gold} r={[0, 0, -Math.PI / 2]} p={[0, 0.25, 0]} />
      <Part geo="cyl" args={[0.11, 0.11, 0.35, 8]} mat={C.gold} p={[0, -0.25, 0]} />
      <Part mat={C.gold} p={[0, -0.7, 0]} s={0.13} />
    </group>
  </>
)

const Uzmarsius = ({ reg }: { reg: Reg }) => (
  <>
    <Part mat={C.dragon} p={[0, 1.4, 0]} s={[1.3, 1.4, 1.2]} />
    <Part mat={C.belly} p={[0, 1.25, 0.75]} s={[0.9, 1.05, 0.55]} outline={false} />
    {/* head */}
    <group position={[0, 3.1, 0.25]}>
      <Part mat={C.dragon} s={[1.05, 0.95, 0.95]} />
      <Part mat={C.dragon} p={[0, -0.25, 0.8]} s={[0.6, 0.42, 0.45]} />
      {[-1, 1].map((x) => (
        <Part key={x} mat={C.dragonDark} p={[x * 0.18, -0.15, 1.22]} s={0.06} outline={false} />
      ))}
      {[-1, 1].map((x) => (
        <Part key={`h${x}`} geo="cone" args={[0.14, 0.5, 8]} mat={C.horn} p={[x * 0.5, 0.85, -0.2]} r={[-0.3, 0, x * -0.3]} />
      ))}
      {/* crooked crown */}
      <group position={[0.15, 0.95, 0]} rotation={[0, 0, 0.3]}>
        <Part geo="cyl" args={[0.42, 0.38, 0.3, 10]} mat={C.gold} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Part key={i} geo="cone" args={[0.1, 0.25, 4]} mat={C.gold} p={[Math.cos((i / 5) * Math.PI * 2) * 0.4, 0.25, Math.sin((i / 5) * Math.PI * 2) * 0.4]} outline={false} />
        ))}
      </group>
      <Eye p={[-0.38, 0.15, 0.72]} r={0.27} look={[0.2, 0.6]} reg={reg} k="eyeL" />
      <Eye p={[0.38, 0.15, 0.72]} r={0.27} look={[0.2, 0.6]} reg={reg} k="eyeR" />
      <Mouth p={[0, -0.42, 1.08]} w={0.24} reg={reg} />
      {[-1, 1].map((x) => (
        <Part key={`b${x}`} mat={C.blush} p={[x * 0.62, -0.15, 0.68]} s={[0.14, 0.08, 0.05]} outline={false} />
      ))}
    </group>
    {/* little wings */}
    {[-1, 1].map((x) => (
      <group key={`w${x}`} ref={reg(x < 0 ? 'wingL' : 'wingR')} position={[x * 0.9, 2.2, -0.7]}>
        <Part geo="cone" args={[0.6, 1.3, 3]} mat={C.wing} p={[x * 0.55, 0.2, 0]} r={[0, 0, x * -1.2]} s={[1, 1, 0.25]} />
      </group>
    ))}
    {(['armL', 'armR'] as const).map((k, i) => {
      const x = i ? 1 : -1
      return (
        <group key={k} ref={reg(k)} position={[x * 1.15, 1.9, 0.4]}>
          <Part mat={C.dragon} p={[x * 0.2, -0.35, 0.15]} s={[0.25, 0.5, 0.25]} r={[0, 0, x * 0.5]} />
          {/* a string tied around a finger: so he does not forget (he did anyway) */}
          {i === 1 && <Part geo="torus" args={[0.12, 0.04, 6, 10]} mat={C.scarfA} p={[x * 0.32, -0.75, 0.25]} r={[Math.PI / 2, 0, 0]} outline={false} />}
        </group>
      )
    })}
    {[-1, 1].map((x) => (
      <Part key={`f${x}`} mat={C.dragon} p={[x * 0.6, 0.25, 0.45]} s={[0.42, 0.28, 0.55]} />
    ))}
    {/* tail with a spade tip */}
    <group ref={reg('tail')} position={[0, 0.6, -1.0]}>
      <Part geo="cone" args={[0.4, 2.2, 10]} mat={C.dragon} p={[0.5, 0, -0.9]} r={[-1.4, 0, -0.5]} />
      <Part geo="cone" args={[0.32, 0.5, 4]} mat={C.dragonDark} p={[1.1, 0.2, -1.9]} r={[-1.4, 0, -0.5]} />
    </group>
  </>
)

const MODELS: Record<BossId, (p: { reg: Reg }) => ReactNode> = { tinginys: Tinginys, nuobodulys: Nuobodulys, neziniukas: Neziniukas, uzmarsius: Uzmarsius }

function NameTag({ text, y }: { text: string; y: number }) {
  const { tex, aspect } = useMemo(() => labelTexture(text, { bg: '#ffe6f0' }), [text])
  const mat = useMemo(() => new SpriteMaterial({ map: tex, depthWrite: false }), [tex])
  return <sprite material={mat} position={[0, y, 0]} scale={[aspect * 0.8, 0.8, 1]} />
}

export function Boss({ id, fx, defeated }: { id: BossId; fx: BossFx; defeated: boolean }) {
  const parts = useRef<Record<string, Object3D | null>>({})
  const reg: Reg = useMemo(() => (k) => (el) => void (parts.current[k] = el), [])
  const root = useRef<Group>(null)
  const body = useRef<Group>(null)
  const dizzy = useRef<Group>(null)
  const anim = useRef({ hit: fx.hit, laugh: fx.laugh, hitT: 0, laughT: 0, gone: defeated ? 1 : 0, blink: 2 })
  const Model = MODELS[id]

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const a = anim.current
    const p = parts.current
    const t = state.clock.elapsedTime
    if (fx.hit !== a.hit) {
      a.hit = fx.hit
      a.hitT = 1.6
    }
    if (fx.laugh !== a.laugh) {
      a.laugh = fx.laugh
      a.laughT = 1.2
    }
    a.hitT = Math.max(0, a.hitT - dt)
    a.laughT = Math.max(0, a.laughT - dt)
    a.gone += ((defeated ? 1 : 0) - a.gone) * (1 - Math.exp(-1.5 * dt))
    a.blink -= dt
    if (a.blink < -0.12) a.blink = 2 + Math.random() * 3

    const b = body.current
    const r = root.current
    if (b && r) {
      // hit: squash and spring back; laugh: quick bounces and wobble; idle: slow breathing
      const hit = a.hitT > 0 ? Math.sin((1.6 - a.hitT) * 14) * Math.exp(-(1.6 - a.hitT) * 3) : 0
      const laugh = a.laughT > 0 ? Math.abs(Math.sin(a.laughT * 18)) * 0.25 * a.laughT : 0
      const breathe = Math.sin(t * 1.6) * 0.03
      b.scale.set(1 + hit * 0.2 + breathe, 1 - hit * 0.25 - breathe, 1 + hit * 0.2 + breathe)
      b.position.y = laugh + (id === 'neziniukas' ? Math.sin(t * 1.3) * 0.15 : 0)
      b.rotation.z = a.laughT > 0 ? Math.sin(a.laughT * 20) * 0.08 : Math.sin(t * 0.7) * 0.04
      // befriended: shrinks a little, steps off the trail and turns to wave
      const g = a.gone
      r.position.x = g * 6.5
      r.rotation.y = -g * 0.9
      r.scale.setScalar(1 - g * 0.35)
    }
    const happy = defeated || a.laughT > 0
    const yawn = id === 'nuobodulys' && !happy && Math.sin(t * 0.5) > 0.2
    if (p.smile) p.smile.visible = !happy && !yawn && a.hitT === 0
    if (p.open) {
      p.open.visible = happy || yawn || a.hitT > 0
      p.open.scale.setScalar(a.hitT > 0 ? 0.6 : yawn ? 1 + Math.sin(t * 0.5) * 0.3 : 1)
    }
    // blink (and squeeze the eyes shut when hit)
    const eyeY = a.blink < 0 || a.hitT > 1 ? 0.1 : 1
    for (const k of ['eyeL', 'eyeR']) if (p[k]) p[k]!.scale.y = eyeY
    const wave = defeated ? Math.sin(t * 6) * 0.6 : 0
    if (p.armL) p.armL.rotation.z = -Math.sin(t * 1.2) * 0.08 - (a.laughT > 0 ? Math.sin(a.laughT * 16) * 0.3 : 0)
    if (p.armR) p.armR.rotation.z = Math.sin(t * 1.2) * 0.08 + (defeated ? 2.2 + wave : 0) + (a.laughT > 0 ? Math.sin(a.laughT * 16) * 0.3 : 0)
    if (p.wingL) p.wingL.rotation.y = Math.sin(t * 6) * 0.3
    if (p.wingR) p.wingR.rotation.y = -Math.sin(t * 6) * 0.3
    if (p.tail) p.tail.rotation.y = Math.sin(t * 2) * 0.3
    if (p.q) {
      p.q.rotation.y = t * 1.5
      p.q.visible = !defeated
    }
    if (dizzy.current) {
      dizzy.current.visible = a.hitT > 0
      dizzy.current.rotation.y = t * 5
    }
  })

  return (
    <group ref={root}>
      {/* models face +Z; the fox arrives from -Z */}
      <group ref={body} rotation={[0, Math.PI, 0]}>
        <Model reg={reg} />
      </group>
      <group ref={dizzy} position={[0, 4.3, 0]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} material={C.gold} position={[Math.cos((i / 5) * Math.PI * 2) * 1.1, Math.sin(i * 2) * 0.1, Math.sin((i / 5) * Math.PI * 2) * 1.1]}>
            <octahedronGeometry args={[0.18, 0]} />
          </mesh>
        ))}
      </group>
      {!defeated && <NameTag text={`${fx.name} ${'❤'.repeat(Math.max(0, fx.hp))}`} y={5.3} />}
    </group>
  )
}
