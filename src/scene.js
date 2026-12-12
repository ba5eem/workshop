import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PARTS } from './physics.js'
import { GADGETS, isPowered } from './gadgets.js'
import { makeToyModel, PROFILE_WIDTH, PROFILE_HEIGHT } from './toy-models.js'

const materials = {
  gunmetal: new THREE.MeshStandardMaterial({ color: 0x424854, metalness: 0.38, roughness: 0.43 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9ba6b5, metalness: 0.43, roughness: 0.38 }),
  silver: new THREE.MeshStandardMaterial({ color: 0xaab6c7, metalness: 0.45, roughness: 0.31 }),
  black: new THREE.MeshStandardMaterial({ color: 0x20242b, metalness: 0.18, roughness: 0.55 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x252a31, roughness: 0.85 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xffc52b, metalness: 0.23, roughness: 0.35 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffb52a, metalness: 0.3, roughness: 0.28 }),
  ball: new THREE.MeshStandardMaterial({ color: 0xffcf28, metalness: 0.19, roughness: 0.2 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x659aff, metalness: 0.22, roughness: 0.34 }),
  navy: new THREE.MeshStandardMaterial({ color: 0x224d9b, metalness: 0.32, roughness: 0.38 }),
  green: new THREE.MeshStandardMaterial({ color: 0xb4dd46, metalness: 0.12, roughness: 0.51 }),
  forest: new THREE.MeshStandardMaterial({ color: 0x394a26, metalness: 0.19, roughness: 0.53 }),
  red: new THREE.MeshStandardMaterial({ color: 0xec443c, metalness: 0.18, roughness: 0.41 }),
  redDark: new THREE.MeshStandardMaterial({ color: 0x8d262b, metalness: 0.16, roughness: 0.49 }),
  redEdge: new THREE.MeshStandardMaterial({ color: 0xfd6a54, metalness: 0.13, roughness: 0.33 }),
  white: new THREE.MeshStandardMaterial({ color: 0xffebde, roughness: 0.44 }),
  boltSlot: new THREE.MeshBasicMaterial({ color: 0x30343d }),
  machiningLines: new THREE.LineBasicMaterial({ color: 0x465263, transparent: true, opacity: 0.25, depthWrite: false }),
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material)
  object.position.set(x, y, z)
  parent.add(object)
  return object
}

function box(parent, width, height, depth, material, x = 0, y = 0, z = 0, bevel = 0.025) {
  const shape = new THREE.Shape()
  const w = width / 2 - bevel
  const h = height / 2 - bevel
  shape.moveTo(-w, -h)
  shape.lineTo(w, -h)
  shape.lineTo(w, h)
  shape.lineTo(-w, h)
  shape.closePath()

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 1,
  })
  geometry.translate(0, 0, -depth / 2 + bevel)
  geometry.computeVertexNormals()
  return mesh(parent, geometry, material, x, y, z)
}

function polygon(parent, points, depth, material, z = 0, bevel = 0.024) {
  const shape = new THREE.Shape()
  points.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  })
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 1,
  })
  geometry.translate(0, 0, -depth / 2)
  geometry.computeVertexNormals()
  return mesh(parent, geometry, material, 0, 0, z)
}

function bolt(parent, x, y, z, radius = 0.053) {
  const body = mesh(parent, new THREE.CylinderGeometry(radius, radius, 0.034, 6), materials.silver, x, y, z)
  body.rotation.x = Math.PI / 2
  const slot = mesh(parent, new THREE.PlaneGeometry(radius * 1.1, radius * 0.3), materials.boltSlot, x, y, z + 0.018)
  slot.rotation.z = -0.54
}

function stripes(parent, centerX, y, z, width = 0.56, height = 0.2) {
  box(parent, width, height, 0.034, materials.yellow, centerX, y, z, 0.012)
  const left = centerX - width / 2
  const bottom = y - height / 2 + 0.018
  const top = y + height / 2 - 0.018
  const stripe = width * 0.14
  const slant = width * 0.17

  for (const fraction of [0.04, 0.33, 0.62]) {
    const start = left + width * fraction
    polygon(parent, [[start, bottom], [start + stripe, bottom], [start + stripe + slant, top], [start + slant, top]], 0.006, materials.black, z + 0.019, 0)
  }
}

function makeTrack(length, fixed) {
  const object = new THREE.Group()
  const color = fixed ? materials.gunmetal : materials.navy
  const railColor = !fixed ? materials.blue : materials.steel
  box(object, length, 0.25, 0.84, color, 0, -0.105, 0, 0.035)
  box(object, length - 0.05, 0.08, 0.79, fixed ? materials.steel : railColor, 0, 0.045, 0, 0.018)
  box(object, length - 0.18, 0.09, 0.21, materials.black, 0, 0.083, -0.34, 0.023)
  box(object, length - 0.11, 0.07, 0.066, railColor, 0, 0.102, -0.37, 0.018)
  box(object, length - 0.10, 0.07, 0.08, railColor, 0, -0.013, 0.42, 0.017)
  box(object, length - 0.13, 0.075, 0.046, materials.black, 0, -0.203, 0.42, 0.012)

  const machiningLines = []
  for (let i = 0; i < 9; i += 1) {
    const depth = -0.16 + i * 0.057
    const inset = 0.11 + (i % 3) * 0.04
    machiningLines.push(-length / 2 + inset, 0.086, depth, length / 2 - inset, 0.086, depth)
  }
  const machining = new THREE.BufferGeometry()
  machining.setAttribute('position', new THREE.Float32BufferAttribute(machiningLines, 3))
  object.add(new THREE.LineSegments(machining, materials.machiningLines))

  if (!fixed) {
    const half = length / 2
    polygon(object, [[-half,-0.19],[-half+0.19,-0.46],[-half*0.22,-0.46],[half-0.12,-0.20]], 0.66, materials.navy)
    for (const z of [-0.39,0.39]) {
      box(object, length * 0.68, 0.095, 0.055, materials.blue, -length * 0.12, 0.14, z, 0.017)
    }
  }
  if (fixed) {
    const anchor = -length / 2 + 0.47
    const brace = new THREE.Group()
    brace.position.x = anchor
    polygon(brace, [[-0.24, -0.18], [0.58, -0.18], [0.22, -0.49], [-0.27, -0.49]], 0.67, materials.gunmetal)
    box(brace, 0.48, 0.08, 0.82, materials.black, -0.02, -0.49, 0, 0.024)
    object.add(brace)
    stripes(object, -length / 2 + 0.36, -0.115, 0.452, 0.57, 0.17)
    stripes(object, length / 2 - 0.36, -0.115, 0.452, 0.57, 0.17)
  } else {
    for (const sign of [-1, 1]) {
      box(object, 0.19, 0.13, 0.048, materials.blue, sign * (length / 2 - 0.17), -0.105, 0.442, 0.018)
    }
  }

  const fasteners = fixed ? [-0.62, 0, 0.62] : [-length / 2 + 0.32, length / 2 - 0.32]
  for (const x of fasteners) bolt(object, x, -0.117, 0.43, 0.044)
  return object
}

function makeSpring(length, color) {
  const object = new THREE.Group()
  const compression = new THREE.Group()
  const movingAssembly = new THREE.Group()
  compression.position.y = -0.49
  movingAssembly.position.y = 0.49
  compression.add(movingAssembly)
  object.add(compression)
  object.userData.compression = compression

  box(object, length, 0.135, 0.86, materials.gunmetal, 0, -0.55, 0, 0.03)
  box(movingAssembly, length + 0.06, 0.13, 0.86, color, 0, 0.015, 0, 0.035)
  box(movingAssembly, length - 0.17, 0.028, 0.64, materials.rubber, 0, 0.086, 0, 0.01)
  for (const sign of [-1, 1]) {
    const x = sign * length * 0.25
    const points = []
    for (let i = 0; i <= 65; i += 1) {
      const t = i / 65
      const angle = t * Math.PI * 8 + sign * Math.PI / 2
      points.push(new THREE.Vector3(x + Math.cos(angle) * 0.168, -0.47 + t * 0.42, Math.sin(angle) * 0.168))
    }
    const curve = new THREE.CatmullRomCurve3(points)
    mesh(movingAssembly, new THREE.TubeGeometry(curve, 72, 0.046, 8, false), color)
    mesh(movingAssembly, new THREE.CylinderGeometry(0.093, 0.093, 0.44, 12), materials.gunmetal, x, -0.255, 0)
    bolt(object, sign * (length / 2 - 0.12), -0.547, 0.441, 0.046)
  }
  return object
}

function makeBouncer(length) {
  const object = new THREE.Group()
  const foot = length / 2 - 0.17
  box(object, length - 0.18, 0.14, 0.64, materials.forest, 0, -0.28)
  const bumper = mesh(object, new THREE.SphereGeometry(0.5, 24, 12), materials.green, 0, -0.12)
  bumper.scale.set(length, 0.40, 1)
  for (const x of [-foot, foot]) {
    box(object, 0.18, 0.26, 0.69, materials.forest, x, -0.20)
    bolt(object, x, -0.25, 0.35)
  }
  return object
}

const partFinishes = new Map()

function partFinish(color) {
  if (!partFinishes.has(color)) {
    partFinishes.set(color, new THREE.MeshStandardMaterial({ color, metalness: 0.23, roughness: 0.34 }))
  }
  return partFinishes.get(color)
}

function marker(object, x, y, z, size, color = materials.white) {
  polygon(object, [[x - size, y - size * 0.36], [x - size * 0.07, y - size * 0.36],
    [x - size * 0.07, y - size * 0.72], [x + size * 0.75, y],
    [x - size * 0.07, y + size * 0.72], [x - size * 0.07, y + size * 0.36], [x - size, y + size * 0.36]],
  0.028, color, z, 0.005)
}

function cylinderAcross(object, radius, width, color, x, y, z, axis = 'z') {
  const cylinder = mesh(object, new THREE.CylinderGeometry(radius, radius, width, 18), color, x, y, z)
  if (axis === 'z') cylinder.rotation.x = Math.PI / 2
  else cylinder.rotation.z = Math.PI / 2
  return cylinder
}

function elasticFrame(object, length, color) {
  const radius = 0.44
  const ring = mesh(object, new THREE.TorusGeometry(radius, 0.045, 8, 40), color, 0, 0.024)
  ring.rotation.x = -Math.PI / 2
  ring.scale.x = length / (2 * (radius + 0.045))
  const net = mesh(object, new THREE.CircleGeometry(radius - 0.01, 32), materials.rubber, 0, 0.022)
  net.rotation.x = -Math.PI / 2
  net.scale.x = ring.scale.x
  for (const side of [-1, 1]) {
    const leg = box(object, 0.095, 0.34, 0.59, materials.silver, side * length * 0.29, -0.18)
    leg.rotation.z = side * 0.26
  }
  const stitch = []
  for (let i = -5; i <= 5; i += 1) {
    const t = i / 6
    const edge = 0.39 * Math.sqrt(1 - t * t)
    stitch.push(t * length * 0.45, 0.029, -edge, t * length * 0.45, 0.029, edge)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(stitch, 3))
  object.add(new THREE.LineSegments(geometry, materials.machiningLines))
}

function belt(object, length, color) {
  box(object, length - 0.17, 0.11, 0.69, materials.rubber, 0, 0.005)
  box(object, length - 0.23, 0.065, 0.67, materials.black, 0, -0.24)
  for (let i = 1; i < 13; i += 1) {
    box(object, 0.022, 0.019, 0.66, materials.silver, (i / 13 - 0.5) * (length - 0.18), 0.061, 0, 0.004)
  }
  for (const side of [-1, 1]) {
    const x = side * (length / 2 - 0.15)
    cylinderAcross(object, 0.145, 0.76, materials.steel, x, -0.085, 0)
    cylinderAcross(object, 0.101, 0.08, color, x, -0.085, 0.425)
    bolt(object, x, -0.085, 0.476, 0.048)
  }
  box(object, 0.43, 0.23, 0.32, color, -length * 0.22, -0.18, 0.36)
  marker(object, 0.12, -0.125, 0.387, 0.13, color)
}

function caliper(object, length, color) {
  box(object, length - 0.07, 0.125, 0.52, materials.rubber, 0, -0.026)
  for (const side of [-1, 1]) {
    const x = side * length * 0.31
    box(object, 0.26, 0.33, 0.65, materials.gunmetal, x, -0.25)
    for (const z of [-0.31, 0.31]) {
      box(object, 0.34, 0.29, 0.17, color, x, -0.05, z)
      cylinderAcross(object, 0.079, 0.09, materials.silver, x, -0.03, z + Math.sign(z) * 0.092)
    }
  }
  box(object, length * 0.42, 0.052, 0.036, materials.yellow, 0, -0.04, 0.274, 0.007)
}

function boostCoil(object, length, color) {
  const half = length / 2
  polygon(object, [[-half, -0.04], [half, -0.04], [half - 0.14, -0.33],
    [-half + 0.31, -0.42], [-half + 0.06, -0.28]], 0.70, materials.navy)
  box(object, length - 0.05, 0.065, 0.46, materials.black, 0, 0.035, 0, 0.015)
  for (const z of [-0.40, 0.40]) {
    cylinderAcross(object, 0.104, length * 0.71, color, 0, -0.081, z, 'x')
    for (const sign of [-1, 1]) cylinderAcross(object, 0.122, 0.06, materials.gunmetal, sign * length * 0.35, -0.081, z, 'x')
  }
  for (const i of [-1, 0, 1]) marker(object, i * length * 0.21, -0.23, 0.379, 0.14)
}

function gyroscope(object, length, color) {
  const half = length / 2
  box(object, length, 0.12, 0.68, materials.black, 0, 0.015)
  polygon(object, [[-half, -0.12], [-0.36, -0.12], [-0.15, -0.52], [-half + 0.13, -0.39]], 0.51, color)
  polygon(object, [[half, -0.12], [0.36, -0.12], [0.15, -0.52], [half - 0.13, -0.39]], 0.51, color)
  mesh(object, new THREE.TorusGeometry(0.23, 0.052, 8, 24), color, 0, -0.24, 0.13)
  const orbit = mesh(object, new THREE.TorusGeometry(0.15, 0.024, 6, 24), materials.white, 0, -0.24, 0.13)
  orbit.rotation.y = Math.PI / 3
  mesh(object, new THREE.IcosahedronGeometry(0.089, 1), color, 0, -0.24, 0.13)
  marker(object, 0, -0.022, 0.354, 0.20)
}

function blower(object, color) {
  const scroll = [[-0.56,-0.25],[-0.49,0.28],[-0.25,0.44],[0.16,0.40],[0.32,0.23],[0.55,0.23],[0.55,-0.16],[0.27,-0.16],[0.08,-0.41],[-0.36,-0.39]]
  polygon(object, scroll, 0.65, color, 0)
  box(object, 0.13, 0.43, 0.76, materials.steel, 0.52, 0.034, 0)
  cylinderAcross(object, 0.285, 0.08, materials.gunmetal, -0.13, 0, 0.36)
  for (let i = 0; i < 5; i += 1) {
    const theta = i * Math.PI * 2 / 5
    const blade = box(object, 0.19, 0.072, 0.033, color, -0.13 + 0.13 * Math.cos(theta), 0.13 * Math.sin(theta), 0.418, 0.01)
    blade.rotation.z = theta + 0.44
  }
  cylinderAcross(object, 0.067, 0.07, materials.silver, -0.13, 0, 0.42)
  marker(object, 0.33, 0.03, 0.398, 0.116)
}

function portalFrame(object, color) {
  const outer = [[-0.49,-0.45],[0.48,-0.45],[0.58,-0.27],[0.58,0.27],[0.42,0.48],[-0.42,0.48],[-0.58,0.27],[-0.58,-0.27]]
  for (let i = 0; i < outer.length; i += 1) {
    const [x0,y0] = outer[i]
    const [x1,y1] = outer[(i + 1) % outer.length]
    const dx = x1 - x0
    const dy = y1 - y0
    const angle = Math.atan2(dy, dx)
    const frame = box(object, Math.hypot(dx,dy) + 0.082, 0.12, 0.50, materials.gunmetal, (x0+x1)/2, (y0+y1)/2, 0, 0.025)
    frame.rotation.z = angle
    const trim = box(object, Math.hypot(dx,dy) - 0.044, 0.047, 0.064, color, (x0+x1)/2, (y0+y1)/2, 0.276, 0.012)
    trim.rotation.z = angle
  }
  for (const y of [-0.30,0.31]) {
    box(object, 0.13, 0.13, 0.09, color, 0.52, y, 0.316, 0.015)
    bolt(object, -0.53, y, 0.295, 0.045)
  }
  marker(object, 0.12, 0, 0.24, 0.21, color)
}

function catwalk(object, length, color) {
  const half = length / 2
  box(object, length, 0.093, 0.87, color, 0, 0.03)
  for (const x of [-half + 0.18, half - 0.18]) {
    box(object, 0.16, 0.25, 0.74, materials.gunmetal, x, -0.14)
    box(object, 0.31, 0.071, 0.84, materials.steel, x, -0.28)
  }
  for (const z of [-0.38, 0.38]) {
    box(object, length - 0.22, 0.048, 0.044, materials.gunmetal, 0, -0.27, z, 0.012)
    for (let i = 0; i < 5; i += 1) {
      const spacing = (length - 0.29) / 5
      const brace = box(object, Math.hypot(spacing, 0.20), 0.039, 0.058, materials.steel, (i - 2) * spacing, -0.148, z, 0.009)
      brace.rotation.z = i % 2 ? 0.20 : -0.20
    }
  }
}

function scissorLift(object, length, color) {
  box(object, length, 0.105, 0.72, color, 0, 0.027)
  box(object, length - 0.10, 0.104, 0.68, materials.black, 0, -0.48)
  for (const z of [-0.24, 0.24]) {
    for (const sign of [-1, 1]) {
      const arm = box(object, length * 0.79, 0.076, 0.074, materials.steel, 0, -0.224, z, 0.015)
      arm.rotation.z = sign * 0.62
    }
    bolt(object, 0, -0.23, z + 0.044)
  }
}

const modelTools = { box, mesh, polygon, cylinderAcross, partFinish, materials };

const beamMaterial = new THREE.ShaderMaterial({
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: 'varying vec2 vUv; void main(){float edge=1.0-smoothstep(0.13,0.48,abs(vUv.y-0.5));gl_FragColor=vec4(1.0,0.89,0.58,0.31*(1.0-vUv.x)*edge);}',
  transparent: true,
  depthWrite: false,
});

function makePart(part, fixed = false) {
  if (Object.hasOwn(GADGETS, part.type)) return makeToyModel(part.type, modelTools);
  const options = PARTS[part.type]
  const length = part.length ?? options?.length ?? 2.4
  const behavior = options?.behavior ?? part.type
  if (behavior === 'ramp') return makeTrack(length, fixed)
  if (behavior === 'spring') return makeSpring(length, options?.color ? partFinish(options.color) : materials.gold)
  if (behavior === 'bouncer') return makeBouncer(length)
  const object = new THREE.Group()
  const color = partFinish(options?.color ?? { platform: '#bcb2a0', brake: '#e95b48', wall: '#839297' }[behavior] ?? '#9ec9d7')
  switch (behavior) {
    case 'conveyor': belt(object, length, color); break
    case 'trampoline': elasticFrame(object, length, color); break
    case 'booster': boostCoil(object, length, color); break
    case 'gravity': gyroscope(object, length, color); break
    case 'brake': caliper(object, length, color); break
    case 'fan': blower(object, color); break
    case 'portal': portalFrame(object, color); break
    case 'elevator': scissorLift(object, length, color); break
    case 'platform': catwalk(object, length, color); break
    case 'ice': {
      const half = length / 2
      polygon(object, [[-half,0.05],[half,0.05],[half - 0.13,-0.13],[0.26,-0.28],[-0.28,-0.17],[-half+0.15,-0.27]], 0.64, color)
      box(object, length - 0.10, 0.05, 0.54, materials.white, 0, 0.064, 0, 0.008)
      break
    }
    default:
      box(object, length, 0.31, 0.82, color, 0, -0.112)
      for (const sign of [-1, 1]) box(object, 0.19, 0.37, 0.91, materials.gunmetal, sign * (length / 2 - 0.11), -0.09)
      break
  }
  return object
}

function makeBasket(target) {
  const object = new THREE.Group()
  const w = Math.max(1.48, target.r * 2 + 0.38)
  const z = 0.60
  const profile = [[-w / 2 + 0.16, -0.82], [w / 2 - 0.16, -0.82], [w / 2 - 0.02, -0.13], [-w / 2 + 0.02, -0.13]]

  box(object, w - 0.20, 0.14, 1.23, materials.redDark, 0, -0.82, 0, 0.043)
  box(object, w - 0.28, 0.06, 1.11, materials.black, 0, -0.729, 0, 0.02)
  polygon(object, profile, 0.12, materials.red, z)
  polygon(object, profile, 0.13, materials.redDark, -z)

  for (const sign of [-1, 1]) {
    const side = box(object, 0.125, 0.72, 1.2, sign > 0 ? materials.redDark : materials.red, sign * (w / 2 - 0.087), -0.47, 0, 0.027)
    side.rotation.z = -sign * 0.19
    box(object, 0.15, 0.14, 1.47, materials.redEdge, sign * (w / 2 - 0.025), -0.062, 0, 0.035)
    box(object, 0.23, 0.12, 1.45, materials.black, sign * (w / 2 - 0.22), -0.928, -0.025, 0.024)
    bolt(object, sign * (w / 2 - 0.21), -0.25, 0.689, 0.046)
  }

  box(object, w + 0.10, 0.145, 0.19, materials.redEdge, 0, -0.053, 0.655, 0.034)
  box(object, w + 0.10, 0.145, 0.19, materials.red, 0, -0.053, -0.655, 0.034)
  box(object, w - 0.27, 0.05, 0.073, materials.redDark, 0, -0.744, 0.68, 0.015)

  const logoZ = 0.704
  mesh(object, new THREE.RingGeometry(0.205, 0.232, 64), materials.redDark, 0, -0.475, logoZ)
  mesh(object, new THREE.RingGeometry(0.152, 0.203, 64), materials.white, 0, -0.475, logoZ)
  mesh(object, new THREE.RingGeometry(0.064, 0.107, 48), materials.white, 0, -0.475, logoZ)
  mesh(object, new THREE.CircleGeometry(0.026, 32), materials.white, 0, -0.475, logoZ)
  return object
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xf4f6ff, 0x3b3c55, 2.00))
  const key = new THREE.DirectionalLight(0xfff2d3, 2.45)
  key.position.set(-4, 8, 7)
  const rim = new THREE.DirectionalLight(0xbccfff, 1.65)
  rim.position.set(6, 4, -5)
  const fill = new THREE.DirectionalLight(0xe1eaff, 0.65)
  fill.position.set(5, -2, 7)
  scene.add(key, rim, fill)
}

function shadowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(32, 32, 3, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(1,3,8,0.75)')
  gradient.addColorStop(0.52, 'rgba(1,3,8,0.49)')
  gradient.addColorStop(1, 'rgba(1,3,8,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

// Bake rigid details into one mesh per material while keeping the spring assembly movable.
function batchDetails(root, moving = null) {
  root.updateMatrixWorld(true)
  const inverse = root.matrixWorld.clone().invert()
  const batches = new Map()
  function collect(object) {
    if (object === moving) return
    if (object.isMesh && !object.material.transparent) {
      if (!batches.has(object.material)) batches.set(object.material, [])
      batches.get(object.material).push(object)
    }
    object.children.forEach(collect)
  }
  root.children.forEach(collect)
  for (const [material, objects] of batches) {
    if (objects.length < 2) continue
    const geometries = objects.map(object => {
      const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone()
      geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld))
      return geometry
    })
    const combined = mergeGeometries(geometries)
    geometries.forEach(geometry => geometry.dispose())
    if (!combined) continue
    for (const object of objects) {
      object.removeFromParent()
      object.geometry.dispose()
    }
    root.add(new THREE.Mesh(combined, material))
  }
  if (moving) batchDetails(moving)
}

function putShadow(object, material, width, height, y = -0.19) {
  return mesh(object, new THREE.PlaneGeometry(width, height), material, 0.095, y, -0.75)
}

function removeGeometry(object) {
  object.traverse((child) => child.geometry?.dispose())
  object.clear()
}

const viewCenterY = 0.10

function viewHalfHeight(width, height, level) {
  let halfWidth = 7.20
  let halfHeight = 3.75
  if (level) {
    const { ball, target, fixed } = level
    halfWidth = Math.max(halfWidth, Math.abs(ball.x) + ball.r + 0.70)
    halfHeight = Math.max(halfHeight, Math.abs(ball.y - viewCenterY) + ball.r + 0.32)
    if (target) {
      halfWidth = Math.max(halfWidth, Math.abs(target.x) + target.r + 0.73)
      halfHeight = Math.max(halfHeight, target.y - viewCenterY + 0.38, viewCenterY - target.y + 1.14)
    }
    for (const part of fixed) {
      const radius = (part.length ?? PARTS[part.type]?.length ?? 2.4) / 2
      const angle = part.angle ?? PARTS[part.type]?.angle ?? 0
      halfWidth = Math.max(halfWidth, Math.abs(part.x) + Math.abs(Math.cos(angle) * radius) + 0.50)
      halfHeight = Math.max(halfHeight, Math.abs(part.y - viewCenterY) + Math.abs(Math.sin(angle) * radius) + 0.46)
    }
  }
  return Math.max(halfHeight, halfWidth * height / width)
}

function spacedTrajectory(points) {
  if (points.length < 2) return []
  const spacing = 0.135
  const dots = [points[0]]
  let untilNextDot = spacing

  for (let i = 1; i < points.length; i += 1) {
    const start = points[i - 1]
    const end = points[i]
    if (end.breakBefore) {
      dots.push(end)
      untilNextDot = spacing
      continue
    }
    const dx = end.x - start.x
    const dy = end.y - start.y
    const distance = Math.hypot(dx, dy)
    while (untilNextDot <= distance) {
      dots.push({ x: start.x + dx * untilNextDot / distance, y: start.y + dy * untilNextDot / distance })
      untilNextDot += spacing
    }
    untilNextDot -= distance
  }
  return dots
}

const impactStyles = {
  toy: { color: 0x7deddd, duration: 380, count: 8, spread: 0.64 },
  pop: { color: 0xffa077, duration: 530, count: 14, spread: 1.25 },
  switch: { color: 0xffe888, duration: 370, count: 7, spread: 0.57 },
  hit: { color: 0xbdd1e7, duration: 280, count: 5, spread: 0.45 },
  gravity: { color: 0xae8fff, duration: 460, count: 10, spread: 0.88 },
  portal: { color: 0xdf95ff, duration: 520, count: 12, spread: 1 },
  spring: { color: 0xffbd51, duration: 420, count: 8, spread: 0.80 },
  goal: { color: 0xffdc61, duration: 850, count: 14, spread: 1.52 },
}

function impactBurst(event) {
  const style = impactStyles[event.type]
  if (!style || !Number.isFinite(event.x) || !Number.isFinite(event.y)) return undefined
  return {
    ...style,
    started: performance.now(),
    type: event.type,
    x: event.x,
    y: event.y - (event.type === 'hit' ? 0.17 : 0),
  }
}

function sparkPoint(index, progress, spread) {
  const angle = Math.PI * (0.12 + (index % 17) * 0.059)
  const speed = 0.52 + ((index * 7) % 11) * 0.081
  const distance = (0.16 + (1 - (1 - progress) ** 2) * spread) * speed
  return {
    angle,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance - progress ** 2 * spread * 0.35,
  }
}

function drawPartProfile(context, part, scale) {
  const options = PARTS[part.type]
  const length = part.length ?? options.length
  const behavior = options.behavior ?? part.type
  const half = length / 2
  const palette = { ramp: part.id === 'starter' ? '#9faeba' : '#69a8fa', spring: '#ffbc48',
    bouncer: '#badc50', platform: '#bab09d', wall: '#839297', brake: '#f46b54' }
  const color = options.color ?? palette[behavior] ?? '#a7c1cf'

  context.scale(scale, scale)
  const fill = (shapeColor, points) => {
    context.fillStyle = shapeColor
    context.beginPath()
    points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y))
    context.closePath()
    context.fill()
  }
  const rect = (shapeColor, x, y, w, h) => {
    context.fillStyle = shapeColor
    context.fillRect(x, y, w, h)
  }
  const ring = (shapeColor, x, y, rx, ry, stroke = 0) => {
    context.beginPath()
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    if (stroke) {
      context.strokeStyle = shapeColor
      context.lineWidth = stroke
      context.stroke()
    } else {
      context.fillStyle = shapeColor
      context.fill()
    }
  }
  const arrow = (x, y, size) => fill('#eff7ff', [[x-size,y-size*.25],[x,y-size*.25],[x,y-size*.7],[x+size*.65,y],[x,y+size*.7],[x,y+size*.25],[x-size,y+size*.25]])

  switch (behavior) {
    case 'portal': {
      const octagon = [[-.42,-.48],[.42,-.48],[.57,-.28],[.57,.28],[.42,.48],[-.42,.48],[-.57,.28],[-.57,-.28]]
      context.beginPath()
      octagon.forEach(([x,y], index) => index ? context.lineTo(x,y) : context.moveTo(x,y))
      context.closePath()
      context.strokeStyle = '#272936'
      context.lineWidth = .16
      context.stroke()
      context.strokeStyle = color
      context.lineWidth = .055
      context.stroke()
      arrow(.06,0,.21)
      break
    }
    case 'fan':
      fill(color,[[-.55,.30],[-.49,-.29],[-.25,-.41],[.22,-.36],[.36,-.17],[.57,-.17],[.57,.20],[.29,.20],[.18,.40],[-.35,.42]])
      rect('#e3f1f3',.49,-.21,.075,.45)
      ring('#213139',-.13,0,.28,.28)
      for (let j = 0; j < 5; j += 1) {
        context.save()
        context.translate(-.13,0)
        context.rotate(j * Math.PI * 2 / 5 + .4)
        rect(color,.031,-.035,.20,.07)
        context.restore()
      }
      ring('#dfe9ee',-.13,0,.058,.058)
      arrow(.36,0,.11)
      break
    case 'gravity':
      fill(color,[[-half,.06],[half,.06],[half-.12,.30],[.18,.48],[-.18,.48],[-half+.12,.30]])
      ring('#242435',0,.23,.235,.192)
      ring('#efe4ff',0,.23,.18,.12,.026)
      ring(color,0,.23,.072,.072)
      rect('#39424f',-half,-.055,length,.11)
      arrow(0,.008,.18)
      break
    case 'booster':
      fill('#24375d',[[-half,.03],[half,.03],[half-.11,.28],[-half+.24,.37],[-half+.06,.24]])
      rect(color,-half+.10,-.055,length-.20,.13)
      for (const x of [-.29,0,.29]) arrow(x,.21,.12)
      break
    case 'conveyor':
      rect('#4c665d',-half+.13,.19,length-.26,.08)
      rect('#253137',-half+.14,-.062,length-.28,.19)
      for (let j=1;j<12;j+=1) rect('#667780',-half+.18+j*(length-.37)/12,-.063,.025,.16)
      for (const x of [-half+.14,half-.14]) {
        ring('#445763',x,.09,.145,.145)
        ring(color,x,.09,.09,.09)
      }
      rect(color,-length*.31,.13,.35,.15)
      arrow(.10,.21,.13)
      break
    case 'trampoline':
      for (const side of [-1,1]) {
        const x=side*length*.26
        fill('#a2b4c6',[[x-.04,.08],[x+.04,.08],[x+side*.11+.04,.40],[x+side*.11-.04,.40]])
      }
      ring('#17222e',0,.033,half-.03,.116)
      ring(color,0,.033,half-.025,.116,.055)
      break
    case 'brake':
      rect('#2b3037',-half,-.014,length,.145)
      for (const x of [-length*.29,length*.29]) {
        fill(color,[[x-.18,-.12],[x+.18,-.12],[x+.205,.22],[x+.09,.34],[x-.13,.34],[x-.20,.19]])
        ring('#d3dedf',x,.079,.082,.082)
      }
      rect('#ffcf74',-length*.11,.038,length*.22,.058)
      break
    case 'bouncer':
      rect('#3d542b',-half+.09,.20,length-.18,.13)
      ring(color,0,.120,half,.195)
      ring('#e0f59f',0,.072,half*.74,.089)
      break
    case 'platform':
      rect(color,-half,-.057,length,.115)
      rect('#44515a',-half+.13,.265,length-.26,.055)
      for (const x of [-half+.14,half-.14]) rect('#8f9ca0',x-.045,.04,.09,.275)
      for (let j=0;j<5;j+=1) {
        const x=-half+.17+j*(length-.30)/5
        const span=(length-.30)/5
        fill('#9eaaad',[[x,.08],[x+.07,.08],[x+span,.26],[x+span-.07,.26]])
      }
      break
    case 'ramp':
      fill('#374b69',[[-half,-.036],[half,-.036],[half-.12,.135],[-half*.27,.18],[-half*.33,.39],[-half+.23,.39]])
      fill(color,[[-half,-.12],[half,-.051],[half-.10,.035],[-half+.10,.035]])
      if (part.id === 'starter') {
        rect('#f7c531',-half+.07,.095,.39,.10)
        rect('#f7c531',half-.47,.095,.39,.10)
      }
      break
    case 'spring':
    case 'elevator':
      rect('#4b5662',-half,.42,length,.11)
      rect(color,-half,-.065,length,.13)
      if (behavior === 'elevator') {
        fill('#c0ccd4',[[-half+.13,.08],[-half+.26,.08],[half-.12,.42],[half-.23,.42]])
        fill('#8f9ea7',[[half-.13,.08],[half-.26,.08],[-half+.12,.42],[-half+.23,.42]])
      } else {
        for (const x of [-length*.26,length*.26]) {
          for (const y of [.12,.20,.28,.36]) ring(color,x,y,.123,.047,.045)
        }
      }
      break
    default:
      fill(color,[[-half,-.07],[half,-.07],[half-.07,.16],[0,.25],[-half+.12,.22]])
      rect(behavior === 'ice' ? '#e3faff' : '#3b4754',-half+.08,-.075,length-.16,.053)
      break
  }
}

function createFallback(canvas, surface = canvas) {
  const context = surface.getContext('2d', { desynchronized: true })
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let level
  let ball
  let parts = []
  const motion = new Map()
  const profiles = new Map()
  let trajectory = []
  let trajectoryEnd
  let effects = []
  let state
  let frame
  let scale = 1

  function worldToScreen(x, y) {
    const { width, height } = canvas.getBoundingClientRect()
    return { x: width / 2 + x * scale, y: height / 2 - (y - viewCenterY) * scale }
  }

  function screenToWorld(x, y) {
    const bounds = canvas.getBoundingClientRect()
    return {
      x: (x - bounds.left - bounds.width / 2) / scale,
      y: viewCenterY + (bounds.height / 2 - y + bounds.top) / scale,
    }
  }

  function draw(now = performance.now()) {
    if (!context) return
    const { width, height } = canvas.getBoundingClientRect()
    if (width < 1 || height < 1) return
    const ratio = Math.min(1, Math.sqrt(520_000 / (width * height)))
    const bufferWidth = Math.round(width * ratio)
    const bufferHeight = Math.round(height * ratio)
    if (surface.width !== bufferWidth) surface.width = bufferWidth
    if (surface.height !== bufferHeight) surface.height = bufferHeight
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, width, height)
    scale = height / (viewHalfHeight(width, height, level) * 2)
    if (!level) return

    context.fillStyle = 'rgba(149, 179, 208, 0.67)'
    context.beginPath()
    for (const { x, y } of trajectory) {
      const point = worldToScreen(x, y)
      context.moveTo(point.x + 1.18, point.y)
      context.arc(point.x, point.y, 1.18, 0, Math.PI * 2)
    }
    context.fill()
    if (state === 'failed' && trajectoryEnd) {
      const point = worldToScreen(trajectoryEnd.x, trajectoryEnd.y)
      context.strokeStyle = 'rgba(255, 142, 102, 0.68)'
      context.lineWidth = 1.2
      context.beginPath()
      context.arc(point.x, point.y, 0.36 * scale, 0, Math.PI * 2)
      context.stroke()
    }

    for (const part of [...level.fixed, ...parts]) {
      const moving = motion.get(part.id)
      if (moving?.inactive || moving?.spent) continue
      const state = moving ?? part
      const position = worldToScreen(state.x, state.y)
      context.save()
      context.translate(position.x, position.y)
      context.rotate(-part.angle)
      if (part.type === 'flashlight' && (!moving || isPowered(moving))) {
        const beam = context.createLinearGradient(.46 * scale, 0, 5.28 * scale, 0)
        beam.addColorStop(0,'#ffe39848')
        beam.addColorStop(1,'#ffe39800')
        context.fillStyle = beam
        context.beginPath()
        context.moveTo(.45 * scale,-.08 * scale)
        context.lineTo(5.28 * scale,-.36 * scale)
        context.lineTo(5.28 * scale,.36 * scale)
        context.lineTo(.45 * scale,.08 * scale)
        context.fill()
      }
      let profile = profiles.get(part.type)
      if (!profile && Object.hasOwn(GADGETS, part.type)) {
        profile = new Image()
        profile.onload = () => draw()
        profile.src = `/parts/profiles/${part.type}.png`
        profiles.set(part.type, profile)
      }
      if (profile?.complete && profile.naturalWidth) {
        context.drawImage(profile, -PROFILE_WIDTH * scale / 2, -PROFILE_HEIGHT * scale / 2,
          PROFILE_WIDTH * scale, PROFILE_HEIGHT * scale)
      } else drawPartProfile(context, part, scale)
      context.restore()
    }

    if (level.target) {
      const position = worldToScreen(level.target.x, level.target.y)
      context.save()
      context.translate(position.x, position.y)
      context.rotate(-(level.target.angle == null ? 0 : level.target.angle + Math.PI / 2))
      const target = { x: 0, y: 0 }
      const goalWidth = Math.max(1.48, level.target.r * 2 + 0.38) * scale
      const basketGradient = context.createLinearGradient(0, target.y, 0, target.y + scale)
      basketGradient.addColorStop(0, '#fe6e58')
      basketGradient.addColorStop(1, '#9d2928')
      context.fillStyle = basketGradient
      context.beginPath()
      context.moveTo(target.x - goalWidth / 2, target.y)
      context.lineTo(target.x + goalWidth / 2, target.y)
      context.lineTo(target.x + goalWidth * 0.38, target.y + scale * 0.84)
      context.lineTo(target.x - goalWidth * 0.38, target.y + scale * 0.84)
      context.closePath()
      context.fill()
      context.strokeStyle = '#fff1df'
      context.lineWidth = Math.max(1.4, scale * 0.045)
      for (const ring of [0.175, 0.083]) {
        context.beginPath()
        context.arc(target.x, target.y + scale * 0.43, scale * ring, 0, Math.PI * 2)
        context.stroke()
      }
      context.restore()
    }

    if (ball) {
      const p = worldToScreen(ball.x, ball.y)
      const r = ball.r * scale
      const gradient = context.createRadialGradient(p.x - r * 0.38, p.y - r * 0.42, 0, p.x, p.y, r)
      gradient.addColorStop(0, '#fff8c5')
      gradient.addColorStop(0.25, '#ffe776')
      gradient.addColorStop(0.65, '#f6c52a')
      gradient.addColorStop(1, '#946318')
      context.fillStyle = gradient
      context.beginPath()
      context.arc(p.x, p.y, r, 0, Math.PI * 2)
      context.fill()
    }

    effects = effects.filter(({ started, duration }) => now - started < duration)
    for (const effect of effects) {
      const progress = Math.max(0, (now - effect.started) / effect.duration)
      const origin = worldToScreen(effect.x, effect.y)
      context.save()
      context.globalAlpha = 0.86 * (1 - progress)
      context.strokeStyle = `#${effect.color.toString(16)}`
      context.lineWidth = 1.6
      context.lineCap = 'round'
      context.beginPath()
      for (let i = 0; i < effect.count; i += 1) {
        const spark = sparkPoint(i, progress, effect.spread)
        const x = origin.x + spark.x * scale
        const y = origin.y - spark.y * scale
        context.moveTo(x, y)
        context.lineTo(x + Math.cos(spark.angle) * 3, y - Math.sin(spark.angle) * 3)
      }
      context.stroke()
      context.restore()
    }
    if (state !== 'running' && effects.length && frame === undefined) {
      frame = requestAnimationFrame((time) => {
        frame = undefined
        draw(time)
      })
    }
  }

  const resize = new ResizeObserver(draw)
  resize.observe(canvas)
  draw()
  return {
    setLevel(value) {
      level = value
      ball = value.ball
      parts = []
      motion.clear()
      trajectory = []
      trajectoryEnd = undefined
      effects = []
      state = undefined
      draw()
    },
    setParts(value) { parts = value; draw() },
    setBall(value) { ball = value; draw() },
    setMotion(states) {
      motion.clear()
      for (const item of states) motion.set(item.id, item)
    },
    setState(value) {
      state = value
      if (state === 'ready' || state === 'running') {
        motion.clear()
        trajectory = []
        trajectoryEnd = undefined
        effects = []
      }
      draw()
    },
    setTrajectory(points) {
      trajectory = spacedTrajectory(points)
      trajectoryEnd = trajectory.length ? points.at(-1) : undefined
      draw()
    },
    showImpact(event) {
      if (reducedMotion.matches) return
      const effect = impactBurst(event)
      if (!effect) return
      effects.push(effect)
      if (state !== 'running') draw()
    },
    worldToScreen,
    screenToWorld,
    dispose() {
      resize.disconnect()
      if (surface !== canvas) {
        surface.remove()
        canvas.classList.remove('machine-canvas-hidden')
      }
      if (frame !== undefined) cancelAnimationFrame(frame)
    },
  }
}

export function createWorkshopScene(canvas) {
  const context = canvas.getContext('webgl2', {
    antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true,
  })
  if (!context) return createFallback(canvas)
  const adapterInfo = context.getExtension('WEBGL_debug_renderer_info')
  const software = adapterInfo && /swiftshader|llvmpipe|software rasterizer|microsoft basic/i.test(
    context.getParameter(adapterInfo.UNMASKED_RENDERER_WEBGL),
  )
  if (software && new URLSearchParams(location.search).get('graphics') !== '3d') {
    const surface = document.createElement('canvas')
    surface.className = 'machine-canvas machine-canvas-overlay'
    surface.setAttribute('aria-hidden', 'true')
    canvas.after(surface)
    canvas.classList.add('machine-canvas-hidden')
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return createFallback(canvas, surface)
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context })

  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.13
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-7.2, 7.2, 3.75, -3.75, 0.1, 60)
  camera.position.set(0.14, 4.65, 24)
  camera.lookAt(0, viewCenterY, 0)
  camera.updateMatrixWorld()
  addLights(scene)

  const fixedParts = new THREE.Group()
  const placedParts = new THREE.Group()
  const placedMeshes = new Map()
  const ballGroup = new THREE.Group()
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const trajectoryMaterial = new THREE.ShaderMaterial({
    uniforms: { diameter: { value: 3.8 }, color: { value: new THREE.Color(0x97b8d5) } },
    vertexShader: `
      uniform float diameter;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = diameter;
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      void main() {
        float edge = length(gl_PointCoord - vec2(0.5));
        gl_FragColor = vec4(color, 0.68 * (1.0 - smoothstep(0.22, 0.49, edge)));
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  })
  const trajectory = new THREE.Points(new THREE.BufferGeometry(), trajectoryMaterial)
  trajectory.visible = false
  const endpointMaterial = new THREE.MeshBasicMaterial({ color: 0xff8e66, transparent: true, opacity: 0.68, depthWrite: false })
  const endpoint = new THREE.Mesh(new THREE.RingGeometry(0.347, 0.368, 64), endpointMaterial)
  endpoint.visible = false
  scene.add(trajectory, endpoint, fixedParts, placedParts, ballGroup)
  const shade = shadowTexture()
  const shadeMaterial = new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
  putShadow(ballGroup, shadeMaterial, 1.12, 0.98, -0.095)
  const ballObject = mesh(ballGroup, new THREE.SphereGeometry(1, 32, 20), materials.ball)
  const effects = []
  let level
  let lastState
  let lastDrawTime = 0
  let slowFrames = 0
  let reducedTestResolution = false
  let goalShown = false
  let frame
  const position = new THREE.Vector3()
  const ray = new THREE.Raycaster()
  const interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)

  function invalidate() {
    if (frame === undefined) frame = requestAnimationFrame(draw)
  }

  function draw(now) {
    frame = undefined
    if (lastState === 'running' && !reducedTestResolution && lastDrawTime) {
      slowFrames = now - lastDrawTime > 40 ? slowFrames + 1 : 0
      if (slowFrames >= 2) {
        reducedTestResolution = true
        resizeView()
      }
    }
    lastDrawTime = now
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      const effect = effects[i]
      const progress = Math.max(0, (now - effect.started) / effect.duration)
      if (progress >= 1) {
        removeEffect(effect)
        effects.splice(i, 1)
        continue
      }

      effect.sparks.forEach((spark, index) => {
        const point = sparkPoint(index, progress, effect.spread)
        spark.position.set(point.x, point.y, 0)
        spark.rotation.z = point.angle
        spark.scale.setScalar(1 - progress * 0.67)
      })
      effect.sparkMaterial.opacity = 0.94 * (1 - progress)
      effect.ripple.scale.setScalar(0.38 + progress * effect.spread * 1.9)
      effect.rippleMaterial.opacity = 0.32 * (1 - progress)
      if (effect.compression) {
        const pulse = Math.min(1, progress / 0.72) ** 0.44
        effect.compression.scale.y = 1 - 0.36 * Math.sin(pulse * Math.PI) ** 2
      }
    }
    if (effects.length) invalidate()
    renderer.render(scene, camera)
  }

  function removeEffect(effect) {
    if (effect.compression) effect.compression.scale.y = 1
    scene.remove(effect.group)
    removeGeometry(effect.group)
    effect.sparkMaterial.dispose()
    effect.rippleMaterial.dispose()
  }

  function clearEffects() {
    effects.forEach(removeEffect)
    effects.length = 0
    goalShown = false
  }

  function resizeView() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (width < 1 || height < 1) return
    const halfHeight = viewHalfHeight(width, height, level)
    const halfWidth = halfHeight * width / height
    camera.left = -halfWidth
    camera.right = halfWidth
    camera.top = halfHeight
    camera.bottom = -halfHeight
    camera.updateProjectionMatrix()
    const pixelBudget = lastState === 'running' && reducedTestResolution ? 340_000 : 880_000
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(pixelBudget / (width * height)))
    trajectoryMaterial.uniforms.diameter.value = 3.8 * pixelRatio
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width, height, false)
    invalidate()
  }

  function addPart(group, part, fixed) {
    const object = makePart(part, fixed)
    batchDetails(object, object.userData.compression)
    if (part.type === 'flashlight') {
      object.userData.beam = mesh(object, new THREE.PlaneGeometry(4.83, .72), beamMaterial, 2.865, 0, -.38)
    }
    const length = part.length ?? PARTS[part.type]?.length ?? 2.4
    putShadow(object, shadeMaterial, length + 1.22, 1.29)
    object.position.set(part.x, part.y, 0)
    object.rotation.z = part.angle ?? 0
    object.userData.partId = part.id
    object.userData.design = { x: part.x, y: part.y }
    group.add(object)
    return object
  }

  function setBall(ball) {
    ballGroup.position.set(ball.x, ball.y, 0.075)
    ballObject.scale.setScalar(ball.r)
    invalidate()
  }

  function setLevel(value) {
    level = value
    clearEffects()
    setTrajectory([])
    removeGeometry(fixedParts)
    removeGeometry(placedParts)
    placedMeshes.clear()
    lastState = undefined
    for (const part of level.fixed) addPart(fixedParts, part, true)
    const { target } = level
    if (target) {
      const basket = makeBasket(target)
      batchDetails(basket)
      basket.position.set(target.x, target.y, 0)
      if (target.angle != null) basket.rotation.z = target.angle + Math.PI / 2
      putShadow(basket, shadeMaterial, Math.max(2.65, target.r * 3.4), 1.58, -0.46)
      fixedParts.add(basket)
    }
    resizeView()
    setBall(level.ball)
  }

  function setParts(parts) {
    const ids = new Set(parts.map(part => part.id))
    for (const [id, object] of placedMeshes) {
      if (ids.has(id)) continue
      removeGeometry(object)
      object.removeFromParent()
      placedMeshes.delete(id)
    }
    for (const part of parts) {
      const object = placedMeshes.get(part.id)
      if (object) {
        object.position.set(part.x, part.y, 0)
        object.userData.design = { x: part.x, y: part.y }
        object.rotation.z = part.angle ?? 0
      } else {
        placedMeshes.set(part.id, addPart(placedParts, part, false))
      }
    }
    invalidate()
  }

  function setMotion(states) {
    for (const item of states) {
      const object = placedMeshes.get(item.id)
      if (!object) continue
      object.position.set(item.x, item.y, 0)
      object.visible = !item.inactive && !item.spent
      if (object.userData.beam) object.userData.beam.visible = isPowered(item)
    }
    invalidate()
  }

  function setState(status) {
    if (lastState === status) return
    const wasRunning = lastState === 'running'
    lastState = status
    lastDrawTime = 0
    slowFrames = 0
    if (reducedTestResolution && wasRunning !== (status === 'running')) resizeView()
    if (status === 'ready' || status === 'running') {
      for (const object of placedMeshes.values()) {
        const { x, y } = object.userData.design
        object.position.set(x, y, 0)
        object.visible = true
        if (object.userData.beam) object.userData.beam.visible = true
      }
      clearEffects()
      setTrajectory([])
    }
    endpoint.visible = status === 'failed' && trajectory.visible
    if (status === 'won' && level?.target) showImpact({ type: 'goal', x: level.target.x, y: level.target.y })
    invalidate()
  }

  function setTrajectory(points) {
    const dots = spacedTrajectory(points)
    trajectory.visible = dots.length > 0
    if (trajectory.visible) {
      trajectory.geometry.dispose()
      trajectory.geometry = new THREE.BufferGeometry()
      trajectory.geometry.setAttribute('position', new THREE.Float32BufferAttribute(dots.flatMap(({ x, y }) => [x, y, -0.15]), 3))
      const end = points.at(-1)
      endpoint.position.set(end.x, end.y, -0.02)
    }
    endpoint.visible = lastState === 'failed' && trajectory.visible
    invalidate()
  }

  function showImpact(event) {
    if (reducedMotion.matches || (event.type === 'goal' && goalShown)) return
    const effect = impactBurst(event)
    if (!effect) return
    if (event.type === 'goal') goalShown = true
    effect.group = new THREE.Group()
    effect.group.position.set(effect.x, effect.y, 0.94)
    effect.sparkMaterial = new THREE.MeshBasicMaterial({ color: effect.color, transparent: true, depthWrite: false })
    effect.rippleMaterial = new THREE.MeshBasicMaterial({ color: effect.color, transparent: true, depthWrite: false })
    effect.ripple = mesh(effect.group, new THREE.RingGeometry(0.26, 0.28, 42), effect.rippleMaterial)
    effect.sparks = Array.from({ length: effect.count }, (_, index) => (
      mesh(effect.group, new THREE.BoxGeometry((0.055 + (index % 3) * 0.023), 0.0215, 0.02), effect.sparkMaterial)
    ))
    if (event.type === 'spring') {
      const spring = placedParts.children.find((object) => object.userData.partId === event.partId)
      effect.compression = spring?.userData.compression
    }
    scene.add(effect.group)
    effects.push(effect)
    invalidate()
  }

  function worldToScreen(x, y) {
    const { width, height } = canvas.getBoundingClientRect()
    position.set(x, y, 0).project(camera)
    return { x: (position.x + 1) * width / 2, y: (1 - position.y) * height / 2 }
  }

  function screenToWorld(x, y) {
    const bounds = canvas.getBoundingClientRect()
    const pointer = new THREE.Vector2(
      ((x - bounds.left) / bounds.width) * 2 - 1,
      1 - ((y - bounds.top) / bounds.height) * 2,
    )
    ray.setFromCamera(pointer, camera)
    ray.ray.intersectPlane(interactionPlane, position)
    return { x: position.x, y: position.y }
  }

  const resize = new ResizeObserver(resizeView)
  resize.observe(canvas)
  resizeView()

  return {
    setLevel,
    setParts,
    setBall,
    setMotion,
    setState,
    setTrajectory,
    showImpact,
    worldToScreen,
    screenToWorld,
    dispose() {
      resize.disconnect()
      if (frame !== undefined) cancelAnimationFrame(frame)
      clearEffects()
      removeGeometry(scene)
      shade.dispose()
      shadeMaterial.dispose()
      trajectoryMaterial.dispose()
      endpointMaterial.dispose()
      renderer.dispose()
    },
  }
}
