import { GADGETS, advanceCarry, applyOptics, collideMarbles, connectSwitches,
  contactGadget, enterPipe, isPowered, moveGadgets } from './gadgets.js';

export const PARTS = {
  ramp: { label: 'Ramp', description: 'Guides the ball down a slope.', length: 2.9, angle: -0.3, bounce: 0.08 },
  spring: { label: 'Spring', description: 'Sends the ball up and forward.', length: 1.2, angle: 0, bounce: 0.2 },
  bouncer: { label: 'Bouncer', description: 'Rebounds the ball on impact.', length: 1.6, angle: 0.25, bounce: 0.94 },
  platform: { label: 'Platform', description: 'Bridges a gap or catches a drop.', length: 2.4, angle: 0, bounce: 0.1 },
  wall: { label: 'Wall', description: 'Deflects the ball sideways.', length: 1.85, angle: Math.PI / 2, bounce: 0.55 },
  brake: { label: 'Brake', description: 'Slows the ball on contact.', length: 1.8, angle: 0, bounce: 0 },
  booster: { label: 'Booster', description: 'Accelerates the ball along its surface.', length: 1.45, angle: 0, bounce: 0.12, color: '#659aff' },
  gravity: { label: 'Gravity Pad', description: 'Redirects gravity along its arrow when struck.', length: 1.45, angle: 0, bounce: 0, price: 100, color: '#ab83ff' },
  fan: { label: 'Fan', description: 'Pushes nearby balls along its arrow.', length: 1.2, angle: 0, bounce: 0, price: 120, color: '#60d6e8' },
  portal: { label: 'Portal', description: 'Place two to warp between them in placement order.', length: 0.95, angle: -Math.PI / 2, bounce: 0, price: 180, color: '#ca86f4' },
  elevator: { label: 'Elevator', description: 'Launches the ball high with a small sideways kick.', length: 1.05, angle: 0, bounce: 0, price: 110, color: '#f3b066' },
  ice: { label: 'Ice Rail', description: 'Carries the ball without slowing its roll.', length: 3.45, angle: -0.18, bounce: 0.025, price: 60, color: '#a7e3fb' },
  conveyor: { label: 'Conveyor', description: 'Carries the ball forward at a steady speed.', length: 2.7, angle: 0, bounce: 0.06, price: 90, color: '#79e0a0' },
  trampoline: { label: 'Trampoline', description: 'A wide, extra-springy bounce surface.', length: 2.25, angle: 0, bounce: 1.13, price: 85, color: '#ff9cb8' },
  ...GADGETS,
};

export const FLOOR_Y = -3.45;

const defaultBall = { x: -4.4, y: 3.05, r: 0.24 };

const liftOffHints = [
  { type: 'ramp', x: -2.75, y: 0, angle: PARTS.ramp.angle, tip: 'Catch the drop from the short starter track with a ramp.' },
  { type: 'spring', x: 0, y: -0.75, angle: PARTS.spring.angle, tip: 'Set a spring just beyond the ramp to launch the ball into the basket.' },
];

const bankShotHints = [
  { type: 'spring', x: -5, y: -1.75, angle: PARTS.spring.angle, tip: 'Place a spring directly below the ball so it arcs toward the center.' },
  { type: 'bouncer', x: 0, y: -0.25, angle: PARTS.bouncer.angle + Math.PI / 12, tip: 'Tilt the bouncer up one step from its starting angle to send the ball back left.' },
];

const secondWindHints = [
  { type: 'ramp', x: -4.75, y: 1, angle: PARTS.ramp.angle, tip: 'Place a ramp below the ball to give it forward speed.' },
  { type: 'spring', x: -2.25, y: -0.75, angle: PARTS.spring.angle, tip: 'Set a spring below the ramp’s exit to power the first jump.' },
  { type: 'bouncer', x: 3.25, y: 0.75, angle: PARTS.bouncer.angle, tip: 'Catch the first jump on a bouncer to lift the ball into the high basket.' },
];

export const LEVELS = [
  {
    id: 'first-drop',
    name: 'The First Drop',
    goal: 'Guide the ball into the catch basket.',
    tip: 'Place a ramp in the gap to carry the ball toward the basket.',
    ball: { ...defaultBall },
    target: { x: 4.3, y: -2.2, r: 0.58 },
    fixed: [
      { id: 'starter', type: 'ramp', x: -3.9, y: 1.6, angle: -0.36, length: 3.5 },
      { id: 'bench', type: 'platform', x: -1.05, y: -2.65, angle: 0, length: 2.45 },
    ],
    hint: { type: 'ramp', x: 0, y: -0.25, angle: PARTS.ramp.angle },
    inventory: { wall: 1, brake: 1, booster: 1, ramp: 2, spring: 1, bouncer: 1, platform: 2 },
  },
  {
    id: 'spring-loaded',
    name: 'Spring Loaded',
    goal: 'Launch the ball into the elevated basket.',
    tip: 'Catch the ball on a spring so it can reach the elevated basket.',
    ball: { x: -4.6, y: 2.95, r: 0.24 },
    target: { x: 4.65, y: 1.55, r: 0.59 },
    fixed: [
      { id: 'starter', type: 'ramp', x: -3.65, y: 1.35, angle: -0.42, length: 3.8 },
      { id: 'bench', type: 'platform', x: -0.45, y: -2.15, angle: 0, length: 2.2 },
    ],
    hint: { type: 'spring', x: 0, y: -0.75, angle: PARTS.spring.angle },
    inventory: { wall: 1, brake: 1, booster: 1, ramp: 1, spring: 2, bouncer: 1, platform: 2 },
  },
  {
    id: 'over-the-gap',
    name: 'Over the Gap',
    goal: 'Get the ball across the gap and into the basket.',
    tip: 'Use a bouncer to rebound the ball onto the far ramp.',
    ball: { x: -5.15, y: 3.15, r: 0.24 },
    target: { x: 5.05, y: -1.85, r: 0.59 },
    fixed: [
      { id: 'starter', type: 'ramp', x: -4.2, y: 1.9, angle: -0.44, length: 3.2 },
      { id: 'exit', type: 'ramp', x: 2.3, y: -0.52, angle: 0.12, length: 2.85 },
    ],
    hint: { type: 'bouncer', x: -0.5, y: 0, angle: PARTS.bouncer.angle },
    inventory: { wall: 1, brake: 1, booster: 1, ramp: 2, spring: 1, bouncer: 2, platform: 1 },
  },
  {
    id: 'lift-off',
    name: 'Lift Off',
    difficulty: 'Intermediate',
    goal: 'Link a ramp and a spring to reach the raised basket.',
    tip: 'Catch the ball as it leaves the starter track, then launch it from the end of your ramp.',
    ball: { x: -5.2, y: 3.15, r: 0.24 },
    target: { x: 4.6, y: 1.3, r: 0.55 },
    fixed: [
      { id: 'starter', type: 'ramp', x: -5.05, y: 1.85, angle: -0.32, length: 1.7 },
      { id: 'bench', type: 'platform', x: 3.45, y: -2.65, angle: 0, length: 2.45 },
    ],
    hint: liftOffHints[0],
    hints: liftOffHints,
    inventory: { wall: 1, brake: 1, booster: 1, ramp: 1, spring: 1, bouncer: 1, platform: 2 },
  },
  {
    id: 'bank-shot',
    name: 'Bank Shot',
    difficulty: 'Advanced',
    goal: 'Reverse the ball’s direction to reach the basket on the left.',
    tip: 'Launch the ball toward the center, then bank it back toward the basket.',
    ball: { x: -5.05, y: 3, r: 0.24 },
    target: { x: -3.18, y: -1.65, r: 0.52 },
    fixed: [
      { id: 'deck', type: 'platform', x: 2.6, y: -2.65, angle: 0, length: 2.85 },
      { id: 'support', type: 'platform', x: 4.75, y: 0, angle: 0.02, length: 2 },
    ],
    hint: bankShotHints[0],
    hints: bankShotHints,
    inventory: { wall: 1, brake: 1, booster: 1, ramp: 1, spring: 1, bouncer: 1, platform: 1 },
  },
  {
    id: 'second-wind',
    name: 'Second Wind',
    difficulty: 'Expert',
    goal: 'Build a three-part chain that reaches the high basket.',
    tip: 'Use a ramp for speed, a spring for the first jump, and a bouncer for the final lift.',
    ball: { x: -5.35, y: 3.15, r: 0.24 },
    target: { x: 4.65, y: 1.5, r: 0.56 },
    fixed: [
      { id: 'bench', type: 'platform', x: 0, y: -2.8, angle: 0, length: 2.6 },
    ],
    hint: secondWindHints[0],
    hints: secondWindHints,
    inventory: { wall: 1, brake: 1, booster: 1, ramp: 1, spring: 1, bouncer: 1, platform: 2 },
  },
];

const step = (type, x, y, tip, angle = PARTS[type].angle) => ({ type, x, y, angle, tip });

function expedition(id, name, world, goal, ball, target, hints, settings = {}) {
  const inventory = { ramp: 2, wall: 1, platform: 2, spring: 1, brake: 1, booster: 1, bouncer: 1 };
  for (const part of hints) inventory[part.type] = Math.max(inventory[part.type] ?? 0, hints.filter(hint => hint.type === part.type).length);
  return { id, name, world, goal, tip: hints[0].tip, difficulty: 'Expedition',
    ball: { r: 0.24, ...ball }, target: { r: 0.5, ...target },
    fixed: [], ...settings, hint: hints[0], hints, inventory };
}

LEVELS.push(
  expedition('cold-start', 'Cold Start', 'forge', 'Use a booster to jump the gap.',
    { x: -4.5, y: 2.8 }, { x: -1.15, y: -1.2 }, [
      step('booster', -4.5, 0, 'Place a booster below the ball. Its arrow points toward the basket.'),
    ]),
  expedition('sideways', 'Sideways', 'orbit', 'Turn gravity sideways to reach the wall-mounted basket.',
    { x: -4, y: 2.8 }, { x: 2.4, y: 0.32, angle: 0 }, [
      step('gravity', -4, 0, 'Catch the drop with a gravity pad facing right. The basket opens toward the left.'),
    ], { gravity: { x: 0, y: -6.2 } }),
  expedition('crosswind', 'Crosswind', 'canopy', 'Fly through the air current into the basket.',
    { x: -3, y: 2.8 }, { x: -1.85, y: -1.7 }, [
      step('fan', -3, 0, 'Place a fan where the ball drops. Its airflow pushes the ball to the right.'),
    ]),
  expedition('shortcut', 'Shortcut', 'neon', 'Build a pair of portals across the gap.',
    { x: -5, y: 2.7 }, { x: 3, y: -1.6 }, [
      step('portal', -5, 0.75, 'Place a portal directly below the ball.'),
      step('portal', 3, 1.25, 'Place its partner over the basket, facing down.'),
    ]),
  expedition('pressure-lock', 'Pressure Lock', 'abyss', 'Use the elevator to clear the bulkhead.',
    { x: -4.5, y: 2.5 }, { x: -1.5, y: 1.9 }, [
      step('elevator', -4.5, 0, 'Put an elevator below the ball. It kicks the ball upward and slightly right.'),
    ], { fixed: [{ id: 'bulkhead', type: 'wall', x: -2.7, y: -0.5, length: 3.1 }] }),
  expedition('vector-relay', 'Vector Relay', 'orbit', 'Change the direction of gravity twice.',
    { x: -4.8, y: 2.7 }, { x: 1.45, y: -2.5 }, [
      step('gravity', -4.8, 0, 'Turn gravity to the right with the first pad.'),
      step('gravity', 1.75, 0.32, 'Point the second pad down to drop the ball into the basket.', -Math.PI / 2),
    ]),
  expedition('high-wire', 'High Wire', 'canopy', 'Ride a moving belt before dropping into the lower basket.',
    { x: -3, y: 2.8 }, { x: 0.45, y: -2 }, [
      step('conveyor', -3, 0, 'A conveyor builds horizontal speed while the ball rolls across it.'),
    ]),
  expedition('frost-line', 'Frost Line', 'abyss', 'Keep your speed on a long ice rail and clear the water gap.',
    { x: -5.15, y: 2.5 }, { x: 0.1, y: -2.1 }, [
      step('ice', -4.15, 0.85, 'Put the ice rail below the ball with its far end pointed down.'),
    ]),
  expedition('rebound', 'Rebound', 'forge', 'Redirect a high bounce into the raised basket.',
    { x: -4, y: 3, r: 0.24 }, { x: 2.05, y: 1.15 }, [
      step('trampoline', -4, -0.65, 'Angle a trampoline down 15° to send the ball up and to the right.', -Math.PI / 12),
    ]),
  expedition('event-horizon', 'Event Horizon', 'neon', 'Warp the ball, accelerate it, then turn gravity toward the final basket.',
    { x: -5, y: 2.7 }, { x: 5.4, y: -1.43, angle: 0 }, [
      step('portal', -5, 0.8, 'Put the first portal under the drop.'),
      step('portal', -2, 1.75, 'Place the exit above the booster position.'),
      step('booster', -2, 0.55, 'Fire the ball to the right toward the gravity pad.'),
      step('gravity', 2.25, -1.75, 'Set a gravity pad to send the ball into the side of the basket.'),
    ]),
);

const hardRecipes = {
  'first-drop': [
    step('ramp', -4, 1.5, 'Set a ramp below the ball to give it forward speed.'),
    step('ramp', 0, -0.5, 'Catch the first ramp’s drop with a second ramp toward the basket.'),
  ],
  'spring-loaded': [
    step('ramp', -3.75, 1.25, 'Use a ramp to carry the ball down to a spring.'),
    step('spring', 0, -0.75, 'Set a spring where the ball leaves the ramp, below the raised basket.'),
  ],
  'over-the-gap': [
    step('ramp', -4.25, 2, 'Use a ramp to start the ball moving across the gap.'),
    step('bouncer', -0.5, 0, 'Rotate the bouncer one step clockwise from its default angle.', PARTS.bouncer.angle - Math.PI / 12),
    step('ramp', 2.25, -0.5, 'Catch the bounce with a ramp on the far side.'),
  ],
  'lift-off': [
    step('ramp', -5, 1.75, 'Catch the initial drop with a ramp.'),
    ...liftOffHints,
  ],
};

export const HARD_LEVELS = Object.fromEntries(LEVELS.map(challenge => {
  const hints = hardRecipes[challenge.id] ?? challenge.hints ?? [challenge.hint];
  const inventory = { ...challenge.inventory };
  for (const { type } of hints) {
    inventory[type] = Math.max(inventory[type] ?? 0, hints.filter(piece => piece.type === type).length);
  }
  const goal = challenge.id === 'pressure-lock'
    ? 'Use the elevator to reach the raised basket.' : challenge.goal;
  const layout = { ...challenge, goal, inventory, fixed: [], hasFloor: false, hints, hint: hints[0], tip: hints[0].tip };
  return [challenge.id, layout];
}));

export const SANDBOX = {
  id: 'sandbox',
  name: 'Sandbox',
  goal: 'Build a chain reaction from scratch.',
  tip: 'Try different parts and angles to see what happens.',
  ball: { ...defaultBall },
  target: null,
  fixed: [],
  hint: null,
  inventory: { wall: Infinity, brake: Infinity, booster: Infinity, ramp: Infinity, spring: Infinity, bouncer: Infinity, platform: Infinity },
};

const GRAVITY = 10.8;
const FIXED_STEP = 1 / 180;
const MAX_TIME = 14;

function toSurface(part) {
  const options = PARTS[part.type];
  const angle = part.angle ?? options.angle;
  const length = part.length ?? options.length;
  return {
    ...part,
    angle,
    length,
    baseX: part.x,
    baseY: part.y,
    travel: 0,
    on: false,
    powered: options.powered ?? ['fan', 'booster'].includes(options.behavior ?? part.type),
    mover: options.mover,
    tx: Math.cos(angle),
    ty: Math.sin(angle),
    bounce: options.behavior === 'trampoline' ? options.bounce * (options.power ?? 1) : options.bounce,
    behavior: options.behavior ?? part.type,
    power: options.power ?? 1,
    lastLaunch: -Infinity,
    lastEvent: -Infinity,
  };
}

export function createSimulation(level, placed = []) {
  const components = [...level.fixed, ...placed];
  if (level.hasFloor !== false) components.push({ id: 'floor', type: 'platform', x: 0, y: FLOOR_Y, angle: 0, length: 16 });
  const marbleBalls = [];
  const fields = [];
  const surfaces = [];
  for (const part of components) {
    const options = PARTS[part.type];
    if (!options) continue;
    if (options.kind === 'ball') {
      marbleBalls.push({ id: part.id, x: part.x, y: part.y, r: options.radius, mass: options.mass,
        rubber: part.type === 'rubberball', vx: 0, vy: 0 });
      continue;
    }
    const surface = toSurface(part);
    if (options.kind === 'field' || ['fan', 'portal'].includes(surface.behavior)) fields.push(surface);
    else surfaces.push(surface);
  }
  connectSwitches([...fields, ...surfaces]);
  const movers = surfaces.filter(part => part.mover);
  return {
    ball: { ...level.ball, vx: 0, vy: 0 },
    target: level.target,
    gravity: { x: level.gravity?.x ?? 0, y: level.gravity?.y ?? -GRAVITY },
    gravityStrength: Math.hypot(level.gravity?.x ?? 0, level.gravity?.y ?? -GRAVITY),
    fans: fields.filter(field => field.behavior === 'fan'),
    portals: fields.filter(field => field.behavior === 'portal'),
    pipes: fields.filter(field => field.behavior === 'pipe'),
    lights: fields.filter(field => field.behavior === 'flashlight'),
    lenses: fields.filter(field => field.behavior === 'lens'),
    marbleBalls,
    movers,
    motions: [...marbleBalls, ...movers, ...fields.filter(field => field.behavior === 'flashlight'),
      ...surfaces.filter(part => part.behavior === 'dynamite')],
    surfaces,
    state: 'running',
    time: 0,
    accumulator: 0,
    restTime: 0,
    events: [],
  };
}

function resolveContact(simulation, surface, ball) {
  const { time, events } = simulation;
  const offsetX = ball.x - surface.x;
  const offsetY = ball.y - surface.y;
  const projection = offsetX * surface.tx + offsetY * surface.ty;
  const segmentPoint = Math.max(-surface.length / 2, Math.min(surface.length / 2, projection));
  const separationX = offsetX - segmentPoint * surface.tx;
  const separationY = offsetY - segmentPoint * surface.ty;
  const distance = Math.hypot(separationX, separationY);
  const contactDistance = ball.r + 0.08;

  if (distance >= contactDistance) return;

  const normalX = distance > 0.0001 ? separationX / distance : -surface.ty;
  const normalY = distance > 0.0001 ? separationY / distance : surface.tx;
  const approachSpeed = ball.vx * normalX + ball.vy * normalY;

  ball.x += normalX * (contactDistance - distance);
  ball.y += normalY * (contactDistance - distance);

  if (approachSpeed >= 0) return;
  if (contactGadget(simulation, surface, ball, normalX, normalY, approachSpeed)) return;

  if (surface.behavior === 'gravity' && time - surface.lastLaunch > 0.35) {
    simulation.gravity.x = surface.tx * simulation.gravityStrength;
    simulation.gravity.y = surface.ty * simulation.gravityStrength;
    ball.vx = surface.tx * 1.35;
    ball.vy = surface.ty * 1.35;
    surface.lastLaunch = time;
    events.push({ type: 'gravity', x: ball.x, y: ball.y, partId: surface.id });
    return;
  }

  if (surface.behavior === 'elevator' && normalY > 0.35 && time - surface.lastLaunch > 0.35) {
    ball.vx = (surface.tx * 1.95 - surface.ty * 9.6) * surface.power;
    ball.vy = (surface.ty * 1.95 + surface.tx * 9.6) * surface.power;
    surface.lastLaunch = time;
    events.push({ type: 'spring', x: ball.x, y: ball.y, partId: surface.id });
    return;
  }

  if (surface.behavior === 'booster' && isPowered(surface) && normalY > 0.35 && time - surface.lastLaunch > 0.35) {
    const speed = Math.min(15, Math.max(5.5 * surface.power, ball.vx * surface.tx + ball.vy * surface.ty + 2.5 * surface.power));
    ball.vx = surface.tx * speed - surface.ty * 1.2;
    ball.vy = surface.ty * speed + surface.tx * 1.2;
    surface.lastLaunch = time;
    events.push({ type: 'spring', x: ball.x, y: ball.y, partId: surface.id });
    return;
  }

  if (surface.behavior === 'spring' && normalY > 0.4 && time - surface.lastLaunch > 0.35) {
    const forwardSpeed = 4.1 * surface.power;
    const launchSpeed = 8.2 * surface.power;
    ball.vx = surface.tx * forwardSpeed - surface.ty * launchSpeed;
    ball.vy = surface.ty * forwardSpeed + surface.tx * launchSpeed;
    surface.lastLaunch = time;
    events.push({ type: 'spring', x: ball.x, y: ball.y, partId: surface.id });
    return;
  }

  const bounce = approachSpeed < -0.66 ? Math.max(surface.bounce, ball.rubber ? .69 : 0) : 0;
  ball.vx -= (1 + bounce) * approachSpeed * normalX;
  ball.vy -= (1 + bounce) * approachSpeed * normalY;

  if (approachSpeed < -1.3 && time - surface.lastEvent > 0.15) {
    events.push({ type: 'hit', x: ball.x, y: ball.y, partId: surface.id });
    surface.lastEvent = time;
  }

  // A rolling ball loses a little energy to its contact surface.
  if (surface.behavior === 'brake') {
    const tangentSpeed = ball.vx * surface.tx + ball.vy * surface.ty;
    ball.vx -= tangentSpeed * Math.min(0.85, 0.4 * surface.power) * surface.tx;
    ball.vy -= tangentSpeed * Math.min(0.85, 0.4 * surface.power) * surface.ty;
  }
  if (surface.behavior === 'conveyor' && normalY > 0.35) {
    const difference = 3.6 * surface.power - (ball.vx * surface.tx + ball.vy * surface.ty);
    const change = Math.max(-0.16, Math.min(0.16, difference));
    ball.vx += change * surface.tx;
    ball.vy += change * surface.ty;
  }
  const friction = surface.id === 'floor' ? 0.987 : surface.behavior === 'ice' ? 1 : 0.9995;
  ball.vx *= friction;
  ball.vy *= friction;
}

export function targetDirection(target) {
  return target.angle == null ? { x: 0, y: -1 } : { x: Math.cos(target.angle), y: Math.sin(target.angle) };
}

function applyFields(simulation, ball, dt) {
  const { fans } = simulation;
  for (const field of fans) {
    if (!isPowered(field)) continue;
    const distance = Math.hypot(ball.x - field.x, ball.y - field.y);
    if (distance >= 1.8) continue;
    const force = 24 * (1 - distance / 1.8) * field.power;
    ball.vx += field.tx * force * dt;
    ball.vy += field.ty * force * dt;
  }
}

function transferPortal(simulation, ball) {
  const { portals, events, time } = simulation;
  if (portals.length < 2 || time < (ball.portalReadyAt ?? 0)) return;
  const index = portals.findIndex(portal => Math.hypot(ball.x - portal.x, ball.y - portal.y) < 0.38);
  const exit = index < 0 ? null : portals[index ^ 1];
  if (!exit) return;
  const speed = Math.max(2.8, Math.hypot(ball.vx, ball.vy));
  ball.x = exit.x + exit.tx * 0.46;
  ball.y = exit.y + exit.ty * 0.46;
  ball.vx = exit.tx * speed;
  ball.vy = exit.ty * speed;
  ball.portalReadyAt = time + 0.45;
  events.push({ type: 'portal', mainBall: ball === simulation.ball, x: ball.x, y: ball.y, partId: exit.id });
}

function reachesTarget(ball, lastX, lastY, target) {
  const inward = targetDirection(target);
  const before = (lastX - target.x) * inward.x + (lastY - target.y) * inward.y;
  const after = (ball.x - target.x) * inward.x + (ball.y - target.y) * inward.y;
  if (before > 0 || after < 0 || after <= before) return false;
  const t = -before / (after - before);
  const crossingX = lastX + (ball.x - lastX) * t - target.x;
  const crossingY = lastY + (ball.y - lastY) * t - target.y;
  return Math.abs(crossingX * inward.y - crossingY * inward.x) <= target.r;
}

function outOfBounds(ball) {
  return Math.abs(ball.x) > 9.5 || Math.abs(ball.y) > 5.7;
}

function advanceBall(simulation, ball, dt, target) {
  if (ball.transit) {
    advanceCarry(ball, simulation.time);
    return;
  }
  const lastX = ball.x;
  const lastY = ball.y;
  applyFields(simulation, ball, dt);
  applyOptics(simulation, ball, dt);
  if (ball.thrust && ball.thrust.until > simulation.time) {
    ball.vx += ball.thrust.x * dt;
    ball.vy += ball.thrust.y * dt;
  }
  ball.vx += simulation.gravity.x * dt;
  ball.vy += simulation.gravity.y * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (target && reachesTarget(ball, lastX, lastY, target)) {
    simulation.state = 'won';
    simulation.events.push({ type: 'goal', x: target.x, y: target.y });
    return;
  }
  transferPortal(simulation, ball);
  enterPipe(simulation, ball);
  if (ball.transit) return;
  for (const surface of simulation.surfaces) {
    if (!surface.spent) resolveContact(simulation, surface, ball);
  }
}

function advance(simulation, dt) {
  const { ball, target, marbleBalls } = simulation;
  simulation.time += dt;
  moveGadgets(simulation.movers, dt);
  advanceBall(simulation, ball, dt, target);
  if (simulation.state === 'won') return;
  for (const extra of marbleBalls) {
    if (extra.inactive) continue;
    advanceBall(simulation, extra, dt, null);
    extra.inactive = outOfBounds(extra);
    collideMarbles(ball, extra);
  }
  for (let i = 0; i < marbleBalls.length; i += 1) {
    for (let j = i + 1; j < marbleBalls.length; j += 1) collideMarbles(marbleBalls[i], marbleBalls[j]);
  }
  const activeToys = marbleBalls.some(extra => !extra.inactive && (extra.transit || Math.hypot(extra.vx, extra.vy) >= .15));
  const isAtRest = !ball.transit && !activeToys && Math.hypot(ball.vx, ball.vy) < .15;
  simulation.restTime = isAtRest ? simulation.restTime + dt : 0;
  if ((target && outOfBounds(ball)) || (!target && outOfBounds(ball) && !activeToys)
      || simulation.time >= MAX_TIME || simulation.restTime > 1.25) simulation.state = target ? 'failed' : 'finished';
}

export function stepSimulation(simulation, elapsed = 0) {
  simulation.events.length = 0;
  if (simulation.state !== 'running') return simulation;
  simulation.accumulator += Math.min(Math.max(0, elapsed), 0.25);
  while (simulation.accumulator + Number.EPSILON >= FIXED_STEP && simulation.state === 'running') {
    simulation.accumulator -= FIXED_STEP;
    advance(simulation, FIXED_STEP);
  }
  return simulation;
}
