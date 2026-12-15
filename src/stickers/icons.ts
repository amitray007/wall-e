// Six icons from the fun-isometric set (Kelvin Adithya, MIT License, https://skills.klvn.dev/fun-isometric).
import { VIEWS, arc, ellipse, line, pill, poly, rect, ring, spark, star, view } from './fun'
import { clasp, drift, hop, shackle, sparkle, toss, tossLag, tossLag2, twinkle, twist } from './motions'
import type { Icon, Layer, Motion, Shape, Vec } from './fun'

// colours are palette slots, so draw(..., palette) or play(..., { palette }) recolours the whole set
const LINE = 5
// the house view: faces turned 18 degrees in their plane and leaned back 36, sides falling down left
const { tilt: FACE, extrude: EXT } = VIEWS.right

// a white sparkle riding a parent, popped by whatever motion it is given
const glow = (parent: string, p: Vec, r: number, m: Motion | ReadonlyArray<Motion>, extra: { ip?: number; op?: number } = {}): Layer => ({
  parent,
  a: p,
  p,
  m,
  ...extra,
  shapes: [{ d: spark(p[0], p[1], r), fill: 'white' }],
})

// grows or shrinks a path of plain x y pairs about a point, for rims and insets
const inset = (d: string, k: number, [cx, cy]: Vec) =>
  d.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (_, x: string, y: string) => `${+(cx + (+x - cx) * k).toFixed(2)} ${+(cy + (+y - cy) * k).toFixed(2)}`)

export const folder: Icon = {
  name: 'folder',
  frames: 180,
  line: LINE,
  extrude: EXT,
  layers: [
    { parent: 'body', shapes: [{ d: poly([[-130, -100], [-56, -100], [-34, -76], [130, -76], [130, 92], [-130, 92]], [18, 8, 8, 18, 18, 18]), fill: 'main', depth: 1 }] },
    {
      parent: 'body',
      a: [-108, 50],
      p: [-108, 50],
      m: tossLag2,
      shapes: [{ d: rect(-104, -136, 206, 192, 12), fill: 'white', depth: 0.3 }, { d: line([-78, -118], [8, -118]) }],
    },
    { parent: 'body', a: [-116, 52], p: [-116, 52], m: tossLag, shapes: [{ d: rect(-116, -104, 226, 164, 12), fill: 'ok', depth: 0.3 }] },
    {
      id: 'body',
      a: [-130, 20],
      p: [126, 294],
      tilt: FACE,
      m: toss,
      shapes: [{ d: rect(-130, -46, 260, 138, 18), fill: 'deep', depth: 1 }, { d: pill(-46, -12, 92, 28), fill: 'white', depth: 0.3 }],
    },
  ],
}

const HEART = 'M0 92C-24 74 -132 8 -132 -48C-132 -94 -98 -122 -62 -122C-34 -122 -12 -106 0 -84C12 -106 34 -122 62 -122C98 -122 132 -94 132 -48C132 8 24 74 0 92Z'

export const heart: Icon = {
  name: 'heart',
  frames: 123,
  line: LINE,
  extrude: EXT,
  layers: [
    { id: 'heart', p: [250, 262], m: hop, shapes: [] },
    { parent: 'heart', tilt: [-14, 30], shapes: [{ d: HEART, fill: 'hot', depth: 1, edges: [[0, 92]] }, { d: inset(HEART, 0.7, [0, -22]) }] },
    glow('heart', [128, -112], 30, twinkle(0, true), { op: 30 }),
    glow('heart', [128, -112], 30, twinkle(48), { ip: 48 }),
    glow('heart', [-150, 10], 18, twinkle(4, true), { op: 34 }),
    glow('heart', [-150, 10], 18, twinkle(54), { ip: 54 }),
  ],
}

const KEYHOLE = ellipse(0, -4, 17) + poly([[-8, 6], [8, 6], [13, 42], [-13, 42]], 3)
const SHACKLE = 'M-74 -40L-74 -122A74 74 0 0 1 74 -122L74 -40L42 -40L42 -122A42 42 0 0 0 -42 -122L-42 -40Z'

export const padlock: Icon = {
  name: 'padlock',
  frames: 130,
  line: LINE,
  extrude: EXT,
  layers: [
    { id: 'lock', p: [256, 300], m: clasp, shapes: [] },
    { parent: 'body', a: [-58, -62], p: [-58, -62], m: shackle, shapes: [{ d: SHACKLE, fill: 'grey', depth: 0.7 }] },
    {
      id: 'body',
      parent: 'lock',
      tilt: FACE,
      shapes: [
        { d: rect(-112, -80, 224, 176, 24), fill: 'ok', depth: 1 },
        { d: ellipse(0, 8, 36, 50), fill: 'white', depth: 0.25 },
        { d: KEYHOLE, fill: 'ink', line: false },
      ],
    },
    glow('lock', [-142, -70], 30, twinkle(0, true), { op: 30 }),
    glow('lock', [-142, -70], 30, twinkle(75), { ip: 75 }),
  ],
}

// modelled in 3d, x forward, y to starboard, z up, so the folds keep true proportions; the near wing droops to show its face
const fly = view(50, 30)
const [NOSE, TAIL, KEEL, FAR, NEAR] = [fly([172, 0, 0]), fly([-128, 0, 0]), fly([-104, 0, -112]), fly([-144, 116, 20]), fly([-144, -116, -44])]
// pivot on the middle of its bounds so drift turns it in place
const MID: Vec = [(Math.min(FAR[0], KEEL[0], NEAR[0]) + NOSE[0]) / 2, (NOSE[1] + Math.max(NEAR[1], KEEL[1])) / 2]

export const plane: Icon = {
  name: 'plane',
  frames: 180,
  line: LINE,
  extrude: [-4, 13],
  layers: [
    {
      a: MID,
      p: [256, 250],
      m: drift,
      shapes: [
        { d: poly([NOSE, FAR, TAIL], 3), fill: 'paper', side: 'white', depth: 1 },
        { d: poly([NOSE, TAIL, KEEL], 3), fill: 'grey', side: 'white', depth: 1 },
        { d: poly([NOSE, TAIL, NEAR], 3), fill: 'paper', side: 'white', depth: 1 },
      ],
    },
  ],
}

export const search: Icon = {
  name: 'search',
  frames: 180,
  line: LINE,
  extrude: EXT,
  layers: [
    { id: 'lens', p: [222, 226], m: twist, shapes: [] },
    {
      parent: 'lens',
      tilt: [-20, 28],
      shapes: [
        { d: poly([[54, 90], [90, 54], [178, 142], [142, 178]], [0, 0, 24, 24]), fill: 'hot', depth: 1 },
        { d: poly([[48, 93], [93, 48], [113, 68], [68, 113]], 6), fill: 'grey', depth: 1 },
        { d: ellipse(0, 0, 80), fill: 'white' },
        { d: ring(0, 0, 104, 78), fill: 'main', depth: 1 },
        { d: arc(0, 0, 56, 200, 255) },
      ],
    },
    glow('lens', [30, -26], 22, sparkle(20)),
    glow('lens', [-32, 30], 14, sparkle(96)),
  ],
}

// one plane leaned back like the calendar, rim in the silhouette, so the side reads as thickness and not a shadow
const CUP = 'M-100 -134L100 -134L100 -108L84 -108C84 -10 48 30 0 34C-48 30 -84 -10 -84 -108L-100 -108Z'

export const trophy: Icon = {
  name: 'trophy',
  frames: 180,
  line: LINE,
  extrude: EXT,
  layers: [
    { id: 'cup', p: [250, 266], m: hop, shapes: [] },
    {
      parent: 'cup',
      tilt: FACE,
      shapes: [
        ...[-1, 1].map((side): Shape => ({ d: ring(side * 88, -60, 44, 24), fill: 'gold', depth: 0.6 })),
        { d: CUP, fill: 'gold', depth: 1 },
        { d: line([-84, -108], [84, -108]) },
        { d: star(0, -46, 32, 0.46, 5, 4), fill: 'white' },
        { d: rect(-16, 30, 32, 38), fill: 'gold', depth: 1 },
        { d: rect(-76, 64, 152, 56, 12), fill: 'deep', depth: 1 },
        { d: rect(-42, 81, 84, 22, 6), fill: 'white' },
      ],
    },
    glow('cup', [138, -132], 30, twinkle(0, true), { op: 30 }),
    glow('cup', [138, -132], 30, twinkle(54), { ip: 54 }),
    glow('cup', [-150, 20], 18, twinkle(6, true), { op: 36 }),
    glow('cup', [-150, 20], 18, twinkle(62), { ip: 62 }),
  ],
}
