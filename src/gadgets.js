// Toy mechanisms for the virtual board. Prices apply to campaign access.
const gadget = (label, description, length, color, price, extra = {}) => ({
  label, description, length, color, price, angle: 0, bounce: 0.12, ...extra,
})

export const GADGETS = {
  marble: gadget('Steel Marble', 'Adds a heavy ball that can knock the goal ball off its path.', .52, '#83b5ef', 45, { kind: 'ball', radius: .24, mass: 1.5 }),
  rubberball: gadget('Rubber Ball', 'Adds a light, extra-bouncy ball.', .60, '#ffb36d', 45, { kind: 'ball', radius: .29, mass: .55 }),
  dynamite: gadget('Pop Charge', 'A one-use arcade prop that knocks nearby balls away.', 1.06, '#ff685f', 70),
  pipe: gadget('Elbow Pipe', 'Carries a ball from the raised inlet to the outlet.', 1.85, '#94d0da', 70, { kind: 'field' }),
  blaster: gadget('Foam Blaster', 'Flicks a ball forward on contact. Can be armed by a switch.', 1.34, '#25d1bc', 95, { powered: true }),
  cat: gadget('Clockwork Cat', 'Swats a passing ball sideways with its spring-loaded paw.', 1.05, '#f2b18a', 80),
  swing: gadget('Swing', 'Catches a ball, swings it through an arc, and lets it go.', 1.47, '#f1bc63', 80),
  catapult: gadget('Catapult', 'Throws a ball in a long, high arc.', 1.55, '#f7b64e', 120),
  switch: gadget('Switch', 'A ball toggles powered toys within 2.6 m.', .82, '#f5d76c', 55),
  lens: gadget('Magnifier', 'Focuses a flashlight beam into a small updraft.', 1.05, '#b9a0ff', 65, { kind: 'field' }),
  flashlight: gadget('Flashlight', 'Aims a beam at a magnifier. A switch can turn it on.', 1.13, '#ffe298', 65, { kind: 'field', powered: true }),
  rocket: gadget('Toy Rocket', 'Gives a ball a short burst of sustained thrust.', 1.33, '#ff8966', 135, { powered: true }),
  car: gadget('Wind-up Car', 'Drives back and forth and bumps into nearby balls.', 1.4, '#f17b6e', 105, { powered: true, mover: true }),
  bike: gadget('Bicycle', 'Rolls back and forth, nudging balls with a light kick.', 1.25, '#93db85', 85, { powered: true, mover: true }),
  robot: gadget('Robot', 'Walks back and forth and bats balls upward.', 1.0, '#9bb9ff', 115, { powered: true, mover: true }),
  rotor: gadget('Lift Fan', 'Pushes nearby balls upward. Rotate it to redirect the airflow.', 1.15, '#72e0f4', 90, { kind: 'field', behavior: 'fan', angle: Math.PI / 2, powered: true }),
}

export function isPowered(part) {
  return !part.switches?.length || part.switches.every(control => control.on);
}

export function connectSwitches(nodes) {
  const switches = nodes.filter(part => part.behavior === 'switch');
  for (const part of nodes) {
    if (part.powered) part.switches = switches.filter(control => Math.hypot(part.x - control.x, part.y - control.y) < 2.6);
  }
}

function point(part, x, y) {
  return { x: part.x + part.tx * x - part.ty * y, y: part.y + part.ty * x + part.tx * y };
}

function effect(simulation, kind, part, ball) {
  simulation.events.push({ type: kind, partId: part.id, x: ball.x, y: ball.y });
}

function kick(ball, part, forward, upward) {
  ball.vx = part.tx * forward - part.ty * upward;
  ball.vy = part.ty * forward + part.tx * upward;
}

function carry(ball, middle, exit, time, duration, release) {
  ball.transit = { start: { x: ball.x, y: ball.y }, middle, exit, time, duration, release };
}

export function advanceCarry(ball, time) {
  const { start, middle, exit, time: began, duration, release } = ball.transit;
  const t = Math.min(1, (time - began) / duration);
  const u = 1 - t;
  ball.x = start.x * u * u + 2 * middle.x * u * t + exit.x * t * t;
  ball.y = start.y * u * u + 2 * middle.y * u * t + exit.y * t * t;
  if (t === 1) {
    ball.vx = release.x;
    ball.vy = release.y;
    ball.transit = null;
  }
}

export function moveGadgets(movers, dt) {
  for (const part of movers) {
    if (!isPowered(part)) continue;
    part.travel += dt;
    const rate = part.behavior === 'bike' ? 2.8 : part.behavior === 'robot' ? 1.55 : 2.1;
    const swing = Math.sin(part.travel * rate) * .66;
    part.x = part.baseX + part.tx * swing;
    part.y = part.baseY + part.ty * swing;
    part.push = Math.sign(Math.cos(part.travel * rate));
  }
}

export function applyOptics(simulation, ball, dt) {
  for (const lens of simulation.lenses) {
    const dx = ball.x - lens.x;
    const dy = ball.y - lens.y;
    if (Math.abs(dx) > .56 || Math.abs(dy) > 1.38) continue;
    const lit = simulation.lights.some(light => {
      if (!isPowered(light)) return false;
      const x = lens.x - light.x;
      const y = lens.y - light.y;
      const length = x * light.tx + y * light.ty;
      return length > .35 && length < 5.3 && Math.abs(x * light.ty - y * light.tx) < .39;
    });
    if (lit) ball.vy += 27 * dt * (1 - Math.abs(dx) / .66);
  }
}

export function enterPipe(simulation, ball) {
  if (simulation.time < (ball.pipeReadyAt ?? 0)) return;
  for (const pipe of simulation.pipes) {
    const entry = point(pipe, -pipe.length / 2, .29);
    if (Math.hypot(ball.x - entry.x, ball.y - entry.y) > .36) continue;
    const speed = Math.max(2.5, Math.hypot(ball.vx, ball.vy) * .82);
    const exit = point(pipe, pipe.length / 2 + .20, -.32);
    carry(ball, point(pipe, -.44, -.50), exit, simulation.time, .38, { x: pipe.tx * speed, y: pipe.ty * speed });
    ball.pipeReadyAt = simulation.time + .88;
    effect(simulation, 'toy', pipe, ball);
    return;
  }
}

const contactBehaviors = {
  cat: (sim, part, ball) => kick(ball, part, 4.1, 2.1),
  catapult: (sim, part, ball) => kick(ball, part, 5.9, 7.8),
  blaster: (sim, part, ball) => kick(ball, part, 8.4, .75),
  car: (sim, part, ball) => kick(ball, part, (part.push || 1) * 4.4, 1.9),
  bike: (sim, part, ball) => kick(ball, part, (part.push || 1) * 2.9, 2.7),
  robot: (sim, part, ball) => kick(ball, part, (part.push || 1) * 3.1, 5.2),
  rocket: (sim, part, ball) => {
    kick(ball, part, 4.7, 2.5);
    ball.thrust = { x: 11 * part.tx, y: 11 * part.ty + 7.2, until: sim.time + .43 };
  },
  swing: (sim, part, ball) => {
    const exit = point(part, .89, .21);
    const velocity = { x: 4.8 * part.tx - .65 * part.ty, y: 4.8 * part.ty + .65 * part.tx };
    carry(ball, point(part, -.05, -.72), exit, sim.time, .55, velocity);
    ball.vx = ball.vy = 0;
  },
  dynamite: (sim, part, ball, nx, ny) => {
    part.spent = true;
    for (const other of [sim.ball, ...sim.marbleBalls]) {
      if (other === ball || other.inactive || other.transit) continue;
      const x = other.x - part.x;
      const y = other.y - part.y;
      const distance = Math.hypot(x, y);
      if (distance >= 1.8 || distance < .005) continue;
      const impulse = (1 - distance / 1.8) * 7;
      other.vx += x / distance * impulse;
      other.vy += y / distance * impulse;
    }
    ball.vx = nx * 7.5;
    ball.vy = ny * 7.5;
  },
};

export function contactGadget(simulation, part, ball, nx, ny, approach) {
  const behavior = part.behavior;
  if (behavior === 'switch') {
    if (approach < -.42 && simulation.time - part.lastLaunch > .45) {
      part.on = !part.on;
      part.lastLaunch = simulation.time;
      effect(simulation, 'switch', part, ball);
    }
    return false;
  }
  const trigger = contactBehaviors[behavior];
  if (!trigger || approach > -.6 || part.spent || !isPowered(part) || simulation.time - part.lastLaunch < .46) return false;
  part.lastLaunch = simulation.time;
  trigger(simulation, part, ball, nx, ny);
  effect(simulation, behavior === 'dynamite' ? 'pop' : 'toy', part, ball);
  return true;
}

// Circle collision for the goal ball and any extra marbles.
export function collideMarbles(a, b) {
  if (a.transit || b.transit || a.inactive || b.inactive) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= a.r + b.r || distance < .00001) return;
  const nx = dx / distance;
  const ny = dy / distance;
  const overlap = a.r + b.r - distance;
  const invA = 1 / (a.mass ?? 1);
  const invB = 1 / (b.mass ?? 1);
  const sum = invA + invB;
  a.x -= nx * overlap * invA / sum;
  a.y -= ny * overlap * invA / sum;
  b.x += nx * overlap * invB / sum;
  b.y += ny * overlap * invB / sum;
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing >= 0) return;
  const impulse = -1.68 * closing / sum;
  a.vx -= nx * impulse * invA;
  a.vy -= ny * impulse * invA;
  b.vx += nx * impulse * invB;
  b.vy += ny * impulse * invB;
}
