import '@fontsource/geist/latin-400.css';
import '@fontsource/geist/latin-500.css';
import '@fontsource/geist/latin-600.css';
import '@fontsource/geist/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './style.css';
import { FLOOR_Y, HARD_LEVELS, LEVELS, PARTS, SANDBOX, createSimulation, stepSimulation, targetDirection } from './physics.js';
import { createWorkshopScene } from './scene.js';
import { WORLDS, balance, catalog, creditsFor, customBases, isUnlocked, loadLedger, medals,
  registerCustom, scoreRun, starterCount, worldFor } from './campaign.js';

const byId = id => document.getElementById(id);
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const number = value => String(value).padStart(2, '0');
const canvas = byId('machine-canvas');
const stage = byId('stage');
const scene = createWorkshopScene(canvas);
const buildStatus = byId('status-detail');
const result = byId('run-result');
const runButton = byId('run-machine');
const stageRun = byId('stage-run');
const undoButton = byId('undo-machine');
const speedButton = byId('playback-speed');
const traceButton = byId('toggle-trace');
const slotGuide = byId('slot-guide');
const slotButton = byId('place-in-slot');
const placedLabels = byId('placed-labels');
const shopDialog = byId('shop-dialog');
const challengesDialog = byId('challenges-dialog');
const modeButtons = { challenges: byId('workshop-mode'), sandbox: byId('sandbox-mode') };
const partCards = {};
const builds = new Map();
const histories = new Map();

const ghost = document.createElement('div');
ghost.className = 'piece-ghost';
ghost.hidden = true;
byId('board-overlays').append(ghost);

const tools = document.createElement('div');
tools.className = 'part-tools';
tools.hidden = true;
tools.innerHTML = `<span class="part-tools-name"></span>
  <button type="button" data-action="rotate-left" title="Rotate left (R)" aria-label="Rotate left">${icon('reset')}</button>
  <button type="button" data-action="rotate-right" title="Rotate right (Shift + R)" aria-label="Rotate right">${icon('reset')}</button>
  <button type="button" data-action="remove" title="Remove part (Delete)" aria-label="Remove part">${icon('close')}</button>`;
stage.append(tools);
const deleteButton = tools.querySelector('[data-action="remove"]');

function stored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The current game can still be played with storage disabled.
  }
}

const savedChallenges = stored('kinetic-completed', []);
const completed = new Set(Array.isArray(savedChallenges) ? savedChallenges : []);
const ledger = loadLedger(stored('workshop-campaign', null), completed);
Object.keys(ledger.scores).forEach(id => completed.add(id));
const loadedParts = stored('workshop-custom-parts', []);
const customParts = Array.isArray(loadedParts) ? loadedParts.slice(0, 16).filter(registerCustom) : [];
const gravityDirections = { left: [-1, 0, '←'], up: [0, 1, '↑'], down: [0, -1, '↓'], right: [1, 0, '→'] };
const savedGravity = stored('workshop-gravity', {});
let sandboxDirection = Object.hasOwn(gravityDirections, savedGravity.direction) ? savedGravity.direction : 'down';
let sandboxPower = Number.isFinite(savedGravity.power) ? Math.max(2, Math.min(18, savedGravity.power)) : 10.8;
const storedBuilds = stored('kinetic-builds-v1', {});
const buildKeys = LEVELS.flatMap(({ id }) => [id, `${id}:hard`]).concat(SANDBOX.id);
for (const id of buildKeys) {
  const saved = storedBuilds[id];
  if (!Array.isArray(saved)) continue;
  builds.set(id, saved.filter(part => part && Object.hasOwn(PARTS, part.type)
    && typeof part.id === 'string' && [part.x, part.y, part.angle].every(Number.isFinite)));
}
let sound = stored('kinetic-sound', false) === true;
let halfSpeed = stored('kinetic-half-speed', false) === true;
let showTrace = stored('kinetic-show-trace', true) !== false;
let audio;
let levelIndex = 0;
let challengeMode = stored('workshop-challenge-mode', 'hard') === 'easy' ? 'easy' : 'hard';
let level = HARD_LEVELS[LEVELS[0].id];
let buildKey = '';
let placed = [];
let selectedType = null;
let selectedId = null;
let selectionAngle = 0;
let angleEdited = false;
let dragType = null;
let runState = 'ready';
let animation;
let lastFrame = 0;
let simulation;
let trajectory = [];
let sampleTime = 0;
let nextConsoleUpdate = 0;
let impacts = 0;
let hintVisible = false;
let usedHint = false;
let showAllParts = false;
let scoreResult = null;
let nextId = Date.now();

function createPartCard(type, part) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'part-card';
  card.dataset.part = type;
  card.title = part.description;
  card.innerHTML = `<span class="part-preview"><img alt="" width="160" height="108" decoding="async" /></span>
    <span class="part-count" aria-hidden="true"></span><span class="part-card-name"></span>`;
  card.querySelector('img').src = `/parts/${part.custom ? part.behavior : type}.png`;
  if (part.custom) card.querySelector('.part-preview').style.backgroundColor = `${part.color}36`;
  card.querySelector('.part-card-name').textContent = part.label;
  byId('parts-grid').append(card);
  partCards[type] = card;
  card.addEventListener('click', () => {
    if (lockedPart(type)) openShop(type);
    else selectPart(type);
  });
  card.addEventListener('dragstart', event => {
    if (!pickPart(type)) {
      event.preventDefault();
      return;
    }
    dragType = type;
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData('text/plain', type);
  });
  card.addEventListener('dragend', () => {
    dragType = null;
    ghost.hidden = true;
  });
}

Object.entries(PARTS).forEach(([type, part]) => createPartCard(type, part));

function lockedPart(type) {
  return Boolean(level !== SANDBOX && PARTS[type].price && !level.inventory[type] && !ledger.owned.includes(type));
}

function available(type) {
  const part = PARTS[type];
  if (!part || lockedPart(type) || (part.custom && level !== SANDBOX)) return 0;
  const purchasedStock = ledger.owned.includes(type) ? (type === 'portal' ? 2 : 1) : 0;
  const stock = level === SANDBOX ? Infinity : Math.max(level.inventory[type] ?? 0, purchasedStock);
  return Math.max(0, stock - placed.filter(piece => piece.type === type).length);
}

function placedSelection() {
  return placed.find(part => part.id === selectedId);
}

function clearSelection() {
  selectedType = null;
  selectedId = null;
  angleEdited = false;
  ghost.hidden = true;
}

function rememberBuild() {
  if (!histories.has(buildKey)) histories.set(buildKey, []);
  const history = histories.get(buildKey);
  history.push(placed.map(part => ({ ...part })));
  if (history.length > 40) history.shift();
}

function saveBuild() {
  store('kinetic-builds-v1', Object.fromEntries(builds));
  renderPlaced();
}

function undoBuild() {
  if (runState === 'running') return;
  const previous = histories.get(buildKey)?.pop();
  if (!previous) return;
  restoreBall();
  clearSelection();
  placed = previous;
  builds.set(buildKey, placed);
  saveBuild();
  refreshBuild('Last edit undone');
}

const partKinds = {
  route: new Set(['ramp', 'platform', 'wall', 'brake', 'ice', 'pipe', 'marble', 'rubberball']),
  signals: new Set(['switch', 'lens', 'flashlight', 'gravity', 'fan', 'rotor', 'portal']),
};

function partKind(type) {
  if (PARTS[type].custom) return 'custom';
  if (partKinds.route.has(type)) return 'route';
  if (partKinds.signals.has(type)) return 'signals';
  return 'motion';
}

function updateInventory() {
  const category = byId('part-category').value;
  let visible = 0;
  for (const [type, card] of Object.entries(partCards)) {
    const part = PARTS[type];
    const count = available(type);
    const locked = lockedPart(type);
    const isSelected = selectedType === type;
    const badge = locked ? `${part.price} cr` : count === Infinity ? '∞' : `×${count}`;
    card.hidden = (part.custom && level !== SANDBOX) || (locked && !showAllParts)
      || (category !== 'all' && category !== partKind(type));
    if (!card.hidden) visible += 1;
    card.querySelector('.part-count').textContent = badge;
    card.disabled = (!locked && count <= 0) || runState === 'running';
    card.draggable = !card.disabled && !locked;
    card.classList.toggle('is-selected', isSelected);
    card.classList.toggle('is-locked', locked);
    card.setAttribute('aria-pressed', String(isSelected));
    card.setAttribute('aria-label', `${part.label}, ${locked ? `${part.price} credits to unlock` : count === Infinity ? 'unlimited' : `${count} available`}`);
  }
  const note = byId('part-note');
  note.textContent = !visible ? 'No parts match this filter.' : selectedType ? PARTS[selectedType].description : '';
  note.hidden = !note.textContent;
  byId('parts-ready').setAttribute('aria-pressed', String(!showAllParts));
  byId('parts-all').setAttribute('aria-pressed', String(showAllParts));
}

function updateStatus(message) {
  const moving = placedSelection();
  const statuses = {
    ready: ['BUILD MODE', selectedType ? `Place the ${PARTS[selectedType].label.toLowerCase()} on the board`
      : moving ? 'Click to move or use the arrow keys' : placed.length ? 'Ready to test your machine' : 'Select a part to build'],
    running: ['RUNNING', 'Testing your machine…'],
    won: ['CHALLENGE COMPLETE', 'Ready to replay'],
    failed: ['TRY AGAIN', 'Adjust your build and run it again'],
    finished: ['TEST COMPLETE', 'Keep building or run another test'],
    stopped: ['TEST STOPPED', 'Inspect the path or edit your build'],
  };
  const [title, detail] = statuses[runState];
  byId('status-title').textContent = title;
  buildStatus.textContent = message ?? detail;
  byId('status-dot').className = `status-dot is-${runState}`;
  const running = runState === 'running';
  runButton.innerHTML = `${icon(running ? 'stop' : 'play')}<span>${running ? 'Stop machine' : 'Run machine'}</span>`;
  stageRun.innerHTML = icon(running ? 'stop' : 'play');
  stageRun.setAttribute('aria-label', running ? 'Stop machine' : 'Run machine');
  byId('stage-state').innerHTML = `<i></i> ${runState === 'ready' ? 'BUILD' : running ? 'LIVE TEST' : 'TEST ENDED'}`;
  undoButton.disabled = running || !histories.get(buildKey)?.length;
  stage.classList.toggle('is-running', running);
  stage.classList.toggle('is-placing', !running && Boolean(selectedType || moving));
  tools.hidden = running || (!selectedType && !moving);
  tools.querySelector('.part-tools-name').textContent = (moving || selectedType) ? PARTS[moving?.type ?? selectedType].label : '';
  deleteButton.hidden = !moving;
}

function setPosition(element, x, y) {
  const point = scene.worldToScreen(x, y);
  element.style.setProperty('--x', `${point.x}px`);
  element.style.setProperty('--y', `${point.y}px`);
}

function surfaceProjection(part) {
  const length = part.length ?? PARTS[part.type].length;
  const offsetX = Math.cos(part.angle) * length / 2;
  const offsetY = Math.sin(part.angle) * length / 2;
  const left = scene.worldToScreen(part.x - offsetX, part.y - offsetY);
  const right = scene.worldToScreen(part.x + offsetX, part.y + offsetY);
  return { width: Math.hypot(right.x - left.x, right.y - left.y), angle: Math.atan2(right.y - left.y, right.x - left.x) };
}

function nextHint() {
  const hints = level.hints ?? (level.hint ? [level.hint] : []);
  const index = hints.findIndex(hint => !placed.some(part => {
    const angleDifference = Math.atan2(Math.sin(part.angle - hint.angle), Math.cos(part.angle - hint.angle));
    return part.type === hint.type && Math.abs(angleDifference) < 0.13
      && Math.hypot(part.x - hint.x, part.y - hint.y) < 0.35;
  }));
  return index < 0 ? null : { ...hints[index], index, total: hints.length };
}

function visibleGuide() {
  return hintVisible ? nextHint() : null;
}

function updateOverlays() {
  byId('goal-label').hidden = !level.target;
  if (level.target) {
    const inward = targetDirection(level.target);
    setPosition(byId('goal-label'), level.target.x - inward.x * 0.68, level.target.y - inward.y * 0.68);
  }
  const guide = visibleGuide();
  slotGuide.hidden = !guide || runState === 'running' || runState === 'won';
  slotGuide.classList.toggle('hint-active', hintVisible);
  if (!slotGuide.hidden && guide) {
    const projection = surfaceProjection(guide);
    setPosition(slotGuide, guide.x, guide.y);
    byId('slot-label').textContent = guide.total > 1
      ? `${number(guide.index + 1)} · ${PARTS[guide.type].label.toUpperCase()}` : 'PLACE PART HERE';
    slotGuide.style.setProperty('--slot-width', `${Math.max(59, projection.width + 14)}px`);
    slotGuide.style.setProperty('--slot-angle', `${projection.angle}rad`);
  }
  const scale = surfaceProjection({ type: 'platform', length: 1, x: 0, y: 0, angle: 0 }).width;
  stage.style.setProperty('--meter-width', `${scale}px`);
  for (const button of placedLabels.children) {
    const part = placed.find(piece => piece.id === button.dataset.id);
    if (!part) continue;
    const projection = surfaceProjection(part);
    setPosition(button, part.x, part.y);
    button.style.setProperty('--piece-width', `${Math.max(32, projection.width)}px`);
    button.style.setProperty('--piece-angle', `${projection.angle}rad`);
    button.classList.toggle('is-selected', part.id === selectedId);
    button.disabled = runState === 'running';
    button.setAttribute('aria-pressed', String(part.id === selectedId));
  }
}

function renderPlaced() {
  const oldFocus = document.activeElement?.dataset.id;
  placedLabels.replaceChildren();
  for (const part of placed) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'placed-point';
    button.dataset.id = part.id;
    button.setAttribute('aria-label', `Select placed ${PARTS[part.type].label.toLowerCase()}`);
    button.addEventListener('click', () => selectPlaced(part.id));
    placedLabels.append(button);
    if (oldFocus === part.id) button.focus({ preventScroll: true });
  }
  scene.setParts(placed);
  updateOverlays();
}

function refreshBuild(message) {
  updateInventory();
  updateStatus(message);
  updateGravityControls();
  updateHint();
}

function restoreBall() {
  if (runState === 'ready') return;
  runState = 'ready';
  result.hidden = true;
  trajectory = [];
  scene.setTrajectory([]);
  scene.setState('ready');
  scene.setBall(level.ball);
}

function pickPart(type) {
  if (runState === 'running' || available(type) <= 0) return false;
  restoreBall();
  clearSelection();
  selectedType = type;
  selectionAngle = PARTS[type].angle;
  refreshBuild();
  return true;
}

function selectPart(type) {
  if (selectedType === type) {
    clearSelection();
    refreshBuild();
    return;
  }
  if (pickPart(type) && matchMedia('(max-width: 520px)').matches) {
    stage.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}

function selectPlaced(id) {
  if (runState === 'running') return;
  const wasSelected = selectedId === id;
  restoreBall();
  clearSelection();
  selectedId = wasSelected ? null : id;
  refreshBuild();
}

function placementPoint(x, y) {
  const guide = visibleGuide();
  if (guide && Math.hypot(x - guide.x, y - guide.y) < 0.65) {
    return { x: guide.x, y: guide.y, guide };
  }
  return {
    x: Math.max(-6.5, Math.min(6.5, Math.round(x * 4) / 4)),
    y: Math.max(FLOOR_Y + 0.35, Math.min(3.45, Math.round(y * 4) / 4)),
  };
}

function isOccupied(location, moving) {
  return Math.hypot(location.x - level.ball.x, location.y - level.ball.y) < 0.42
    || [...level.fixed, ...placed].some(part => part !== moving && Math.hypot(part.x - location.x, part.y - location.y) < 0.28);
}

function placePart(x, y, guide) {
  if (runState === 'running') return;
  const moving = placedSelection();
  if (!selectedType && !moving) {
    updateStatus('Select a part from the bin first');
    return;
  }
  const location = guide ? { x, y, guide } : placementPoint(x, y);
  const type = moving?.type ?? selectedType;
  if (location.guide?.total > 1 && type !== location.guide.type) {
    updateStatus(`Select a ${PARTS[location.guide.type].label.toLowerCase()} for this slot`);
    return;
  }
  const angle = location.guide?.type === type && !angleEdited
    ? location.guide.angle : moving?.angle ?? selectionAngle;
  if (isOccupied(location, moving)) {
    updateStatus('That spot is occupied. Try a nearby point.');
    return;
  }
  rememberBuild();
  if (moving) {
    Object.assign(moving, { x: location.x, y: location.y, angle });
  } else {
    placed.push({ id: `part-${nextId++}`, type, x: location.x, y: location.y, angle });
  }
  playTone('place');
  clearSelection();
  saveBuild();
  refreshBuild(`${PARTS[type].label} ${moving ? 'moved' : 'placed'} · ready to test`);
  return true;
}

function placeInGuide() {
  const guide = visibleGuide();
  if (!guide) return;
  placePart(guide.x, guide.y, guide);
}

function previewPlacement(event) {
  const moving = placedSelection();
  if (runState === 'running' || (!selectedType && !moving) || event.pointerType === 'touch') return;
  const point = scene.screenToWorld(event.clientX, event.clientY);
  const location = placementPoint(point.x, point.y);
  const type = moving?.type ?? selectedType;
  const angle = moving?.angle ?? selectionAngle;
  const projection = surfaceProjection({ ...location, type, angle });
  setPosition(ghost, location.x, location.y);
  ghost.style.setProperty('--piece-width', `${Math.max(26, projection.width)}px`);
  ghost.style.setProperty('--piece-angle', `${projection.angle}rad`);
  ghost.hidden = Boolean(location.guide);
}

function rotatePart(direction = 1) {
  if (runState === 'running') return;
  const moving = placedSelection();
  const step = direction * Math.PI / 12;
  if (moving) {
    rememberBuild();
    moving.angle = (moving.angle + step) % (Math.PI * 2);
    saveBuild();
    refreshBuild(`${PARTS[moving.type].label} rotated 15°`);
  } else if (selectedType) {
    selectionAngle = (selectionAngle + step) % (Math.PI * 2);
    angleEdited = true;
    ghost.hidden = true;
    refreshBuild(`${PARTS[selectedType].label} rotated 15° · place it on the board`);
  }
}

function nudgePart(dx, dy) {
  const moving = placedSelection();
  if (!moving || runState === 'running') return;
  const location = { x: moving.x + dx, y: moving.y + dy };
  if (Math.abs(location.x) > 6.5 || location.y < FLOOR_Y + 0.35 || location.y > 3.45 || isOccupied(location, moving)) {
    updateStatus('That spot is occupied or outside the board');
    return;
  }
  rememberBuild();
  Object.assign(moving, location);
  saveBuild();
  refreshBuild(`${PARTS[moving.type].label} moved`);
}

function removePart() {
  if (runState === 'running' || !selectedId) return;
  const moving = placedSelection();
  rememberBuild();
  placed.splice(placed.indexOf(moving), 1);
  clearSelection();
  saveBuild();
  refreshBuild(`${PARTS[moving.type].label} returned to the bin`);
}

function updateHint() {
  const button = byId('hint-button');
  const hasHints = Boolean(level.hint || level.hints?.length);
  const hint = nextHint();
  byId('hint-heading').textContent = hasHints ? 'Need a hand?' : 'Experiment freely';
  byId('hint-text').textContent = hasHints
    ? hintVisible
      ? hint ? hint.tip ?? level.tip : 'All suggested parts are in place.'
      : level.hints ? 'Reveal the next step if you get stuck.' : 'Get a nudge in the right direction.'
    : level.tip;
  button.hidden = !hasHints;
  button.innerHTML = `${hintVisible ? 'Hide hint' : 'Show hint'}${icon(hintVisible ? 'close' : 'arrow')}`;
  button.setAttribute('aria-expanded', String(hintVisible));
  updateOverlays();
}

function stopRun() {
  cancelAnimationFrame(animation);
  simulation = undefined;
  trajectory = [];
  sampleTime = 0;
  nextConsoleUpdate = 0;
  impacts = 0;
  lastFrame = 0;
  runState = 'ready';
  result.hidden = true;
  result.replaceChildren();
  scene.setTrajectory([]);
  scene.setState('ready');
  scene.setBall(level.ball);
  updateTestConsole();
}

function updateLevelHeader() {
  const sandbox = level === SANDBOX;
  const world = sandbox ? 'lab' : worldFor(level, levelIndex);
  byId('world-name').textContent = sandbox ? '' : WORLDS[world].name;
  stage.dataset.world = world;
  stage.style.setProperty('--world-accent', WORLDS[world].accent);
  byId('gravity-panel').hidden = !sandbox;
  updateGravityControls();
  updateCampaign();
  byId('challenge-index').textContent = sandbox ? 'FREE BUILD' : `CHALLENGE ${number(levelIndex + 1)}`;
  byId('challenge-difficulty').textContent = sandbox ? 'UNLIMITED PARTS'
    : completed.has(level.id) ? 'COMPLETED' : difficulty(level, levelIndex).toUpperCase();
  byId('challenge-title').textContent = level.name;
  byId('challenge-objective').textContent = level.goal;
  byId('level-nav').hidden = sandbox;
  byId('difficulty-switch').hidden = sandbox;
  for (const button of document.querySelectorAll('[data-challenge-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.challengeMode === challengeMode));
  }
  byId('level-count').innerHTML = `${number(levelIndex + 1)} <span>/ ${number(LEVELS.length)}</span>`;
  byId('previous-level').disabled = levelIndex === 0;
  const next = byId('next-level');
  next.disabled = levelIndex === LEVELS.length - 1;
  next.title = !next.disabled && !isUnlocked(levelIndex + 1, completed) ? 'See the unlock requirement' : 'Next challenge';
  modeButtons.challenges.classList.toggle('is-current', !sandbox);
  modeButtons.sandbox.classList.toggle('is-current', sandbox);
  modeButtons.challenges.setAttribute('aria-pressed', String(!sandbox));
  modeButtons.sandbox.setAttribute('aria-pressed', String(sandbox));
}

function difficulty(challenge, index) {
  return challenge.difficulty ?? (index === 0 ? 'Beginner' : 'Intermediate');
}

function openChallengeBrowser() {
  const list = byId('challenge-list');
  const count = LEVELS.filter(challenge => completed.has(challenge.id)).length;
  byId('challenge-progress-text').textContent = `${count} of ${LEVELS.length} complete · ${balance(ledger)} cr`;
  byId('challenge-progress-bar').max = LEVELS.length;
  byId('challenge-progress-bar').value = count;
  list.replaceChildren();
  LEVELS.forEach((challenge, index) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'challenge-choice';
    const locked = !isUnlocked(index, completed);
    const score = ledger.scores[challenge.id];
    const world = WORLDS[worldFor(challenge, index)];
    item.classList.toggle('is-locked', locked);
    if (challenge.id === level.id) item.setAttribute('aria-current', 'true');
    item.innerHTML = `<span class="challenge-choice-index">${number(index + 1)}</span>
      <span class="challenge-choice-copy"><strong></strong><small>${world.name} · ${difficulty(challenge, index)}</small></span>
      <span class="challenge-choice-state">${score ? `<span class="medals" aria-label="${medals(score)} medals">${'★'.repeat(medals(score))}</span><span>${score.toLocaleString()}</span>`
        : locked ? '<span>Locked</span>' : icon('right')}</span>`;
    item.querySelector('strong').textContent = challenge.name;
    item.addEventListener('click', () => {
      if (locked) {
        byId('campaign-lock-note').textContent = index === starterCount
          ? 'Clear any Assembly Lab or Foundry District challenge to start the expeditions.'
          : `Clear ${LEVELS[index - 1].name} to unlock this challenge.`;
        return;
      }
      challengesDialog.close();
      levelIndex = index;
      if (level.id !== challenge.id) openLevel(challenge);
    });
    list.append(item);
  });
  byId('campaign-lock-note').textContent = '';
  challengesDialog.showModal();
  list.querySelector('[aria-current="true"]')?.focus({ preventScroll: true });
}

function openLevel(next) {
  stopRun();
  clearSelection();
  hintVisible = false;
  usedHint = false;
  const hard = next !== SANDBOX && challengeMode === 'hard';
  level = hard ? HARD_LEVELS[next.id] : next;
  buildKey = hard ? `${level.id}:hard` : level.id;
  if (!builds.has(buildKey)) builds.set(buildKey, []);
  placed = builds.get(buildKey);
  scene.setLevel(level);
  updateLevelHeader();
  renderPlaced();
  refreshBuild();
}

function changeLevel(offset) {
  const index = levelIndex + offset;
  if (index < 0 || index >= LEVELS.length) return;
  if (!isUnlocked(index, completed)) {
    openChallengeBrowser();
    return;
  }
  levelIndex = index;
  openLevel(LEVELS[index]);
}

function displayResult(state) {
  const message = {
    won: 'The ball reached the basket!',
    failed: 'The ball missed the basket.',
    finished: 'Machine test complete.',
    stopped: 'Test stopped. Adjust your build to try again.',
  }[state];

  result.innerHTML = state === 'won' ? `${icon('check')}<strong>${message}</strong>` : `<span>${message}</span>`;
  if (state === 'won' && scoreResult) {
    const summary = document.createElement('span');
    summary.className = 'score-result';
    summary.textContent = `${'★'.repeat(scoreResult.medals)} · ${scoreResult.score.toLocaleString()} pts${scoreResult.earned ? ` · +${scoreResult.earned} cr` : ''}`;
    result.append(summary);
  }
  result.classList.toggle('is-success', state === 'won');
  result.hidden = false;

  if (state === 'won') {
    const button = document.createElement('button');
    const finalLevel = levelIndex === LEVELS.length - 1;
    button.className = 'result-next';
    button.type = 'button';
    button.textContent = finalLevel ? 'Open sandbox' : 'Next challenge';
    button.addEventListener('click', () => finalLevel ? openLevel(SANDBOX) : changeLevel(1));
    result.append(button);
  }
}

function updateTestConsole() {
  const time = simulation ? `${simulation.time.toFixed(1)} s` : '—';
  const count = simulation ? String(impacts) : '—';
  if (byId('test-time').textContent !== time) byId('test-time').textContent = time;
  if (byId('test-impacts').textContent !== count) byId('test-impacts').textContent = count;
}

function updateConsoleOptions() {
  speedButton.textContent = halfSpeed ? '0.5×' : '1×';
  speedButton.setAttribute('aria-pressed', String(halfSpeed));
  traceButton.setAttribute('aria-pressed', String(showTrace));
}

function recordBall(breakBefore = false) {
  const { x, y } = simulation.ball;
  const last = trajectory.at(-1);
  if (!last || Math.hypot(x - last.x, y - last.y) > 0.045) trajectory.push({ x, y, breakBefore });
}

function updateTrajectory() {
  scene.setTrajectory(showTrace && runState !== 'running' ? trajectory : []);
}

function finishRun(state) {
  runState = state;
  recordBall();
  scene.setState(state);
  updateTrajectory();
  if (state === 'won') {
    completed.add(level.id);
    const previous = ledger.scores[level.id] ?? 0;
    const score = scoreRun(simulation.time, placed.length, usedHint);
    ledger.scores[level.id] = Math.max(previous, score);
    scoreResult = { score, medals: medals(score), earned: creditsFor(ledger.scores[level.id]) - creditsFor(previous) };
    store('workshop-campaign', ledger);
    updateLevelHeader();
    const inward = targetDirection(level.target);
    scene.setBall({ ...simulation.ball, x: level.target.x + inward.x * 0.17, y: level.target.y + inward.y * 0.17 });
    playTone('win');
  }
  displayResult(state);
  updateTestConsole();
  refreshBuild();
}

function animate(now) {
  const elapsed = lastFrame ? (now - lastFrame) / 1000 : 0;
  lastFrame = now;
  stepSimulation(simulation, elapsed * (halfSpeed ? 0.5 : 1));
  scene.setMotion(simulation.motions);
  scene.setBall(simulation.ball);
  const warped = simulation.events.some(event => event.type === 'portal' && event.mainBall);
  if (warped || simulation.time >= sampleTime) {
    recordBall(warped);
    sampleTime = simulation.time + 1 / 24;
  }
  for (const event of simulation.events) {
    scene.showImpact(event);
    if (event.type === 'gravity') updateGravityReadout(simulation.gravity);
    if (event.type === 'portal' || event.type === 'gravity') playTone('spring');
    if (['hit', 'spring', 'toy', 'pop', 'switch'].includes(event.type)) {
      impacts += 1;
      playTone(event.type === 'hit' || event.type === 'switch' ? 'hit' : 'spring');
    }
  }
  if (simulation.time >= nextConsoleUpdate) {
    updateTestConsole();
    nextConsoleUpdate = simulation.time + 0.1;
  }
  if (simulation.state !== 'running') {
    finishRun(simulation.state);
    return;
  }
  animation = requestAnimationFrame(animate);
}

function runMachine() {
  if (runState === 'running') {
    cancelAnimationFrame(animation);
    finishRun('stopped');
    return;
  }
  stopRun();
  clearSelection();
  simulation = createSimulation(level === SANDBOX ? { ...level, gravity: sandboxVector() } : level, placed);
  updateGravityReadout(simulation.gravity);
  runState = 'running';
  scene.setState('running');
  recordBall();
  updateTestConsole();
  refreshBuild();
  playTone('start');
  animation = requestAnimationFrame(animate);
}

function resetMachine() {
  stopRun();
  clearSelection();
  if (placed.length) {
    rememberBuild();
    placed.length = 0;
    saveBuild();
  }
  hintVisible = false;
  refreshBuild('Board reset · select a part to build');
}

function updateSoundButton() {
  const button = byId('sound-toggle');
  const label = sound ? 'Mute sounds' : 'Enable sounds';
  button.innerHTML = icon(sound ? 'volume' : 'muted');
  button.title = label;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', String(sound));
}

function playTone(effect) {
  if (!sound) return;
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ??= new Audio();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    const effects = {
      place: [350, 0.08, 0.04], start: [520, 0.12, 0.04],
      hit: [170, 0.075, 0.032], spring: [670, 0.2, 0.055], win: [620, 0.28, 0.06],
    };
    const [frequency, duration, volume] = effects[effect];
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const time = audio.currentTime;
    oscillator.type = effect === 'hit' ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * (effect === 'win' ? 1.5 : 0.66), time + duration);
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(time);
    oscillator.stop(time + duration);
  } catch {
    // Audio is optional on browsers that block or lack Web Audio.
  }
}

const expandButton = byId('expand-stage');
function updateExpandedButton() {
  const expanded = document.fullscreenElement === stage || stage.classList.contains('is-expanded');
  expandButton.innerHTML = icon(expanded ? 'collapse' : 'expand');
  expandButton.title = expanded ? 'Exit enlarged board' : 'Enlarge board';
  expandButton.setAttribute('aria-label', expandButton.title);
}

function exitExpandedStage() {
  stage.classList.remove('is-expanded');
  document.body.classList.remove('has-expanded-stage');
  updateExpandedButton();
}

async function toggleExpandedStage() {
  if (document.fullscreenElement === stage) {
    await document.exitFullscreen();
    return;
  }
  if (stage.classList.contains('is-expanded')) {
    exitExpandedStage();
    return;
  }
  try {
    if (!stage.requestFullscreen) throw new Error('Fullscreen unavailable');
    await stage.requestFullscreen();
  } catch {
    stage.classList.add('is-expanded');
    document.body.classList.add('has-expanded-stage');
    updateExpandedButton();
  }
}

canvas.addEventListener('pointermove', previewPlacement);
stage.addEventListener('pointerleave', () => { ghost.hidden = true; });
canvas.addEventListener('click', event => {
  if (!selectedType && !selectedId) return;
  const point = scene.screenToWorld(event.clientX, event.clientY);
  placePart(point.x, point.y);
});
slotButton.addEventListener('click', placeInGuide);
stage.addEventListener('dragover', event => {
  if (!dragType || runState === 'running') return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  previewPlacement(event);
});
stage.addEventListener('dragleave', event => {
  if (!stage.contains(event.relatedTarget)) ghost.hidden = true;
});
stage.addEventListener('drop', event => {
  if (!dragType || runState === 'running') return;
  event.preventDefault();
  dragType = null;
  const point = scene.screenToWorld(event.clientX, event.clientY);
  if (slotButton.contains(event.target)) placeInGuide();
  else placePart(point.x, point.y);
});
tools.querySelector('[data-action="rotate-left"]').addEventListener('click', () => rotatePart(1));
tools.querySelector('[data-action="rotate-right"]').addEventListener('click', () => rotatePart(-1));
deleteButton.addEventListener('click', removePart);

modeButtons.challenges.addEventListener('click', () => {
  if (level === SANDBOX) openLevel(LEVELS[levelIndex]);
  else openChallengeBrowser();
});
modeButtons.sandbox.addEventListener('click', () => { if (level !== SANDBOX) openLevel(SANDBOX); });
for (const link of document.querySelectorAll('.brand-home')) {
  link.addEventListener('click', () => { if (level === SANDBOX) openLevel(LEVELS[levelIndex]); });
}
for (const button of document.querySelectorAll('[data-challenge-mode]')) {
  button.addEventListener('click', () => {
    const mode = button.dataset.challengeMode;
    if (mode === challengeMode || level === SANDBOX) return;
    challengeMode = mode;
    store('workshop-challenge-mode', mode);
    openLevel(LEVELS[levelIndex]);
  });
}
byId('previous-level').addEventListener('click', () => changeLevel(-1));
byId('next-level').addEventListener('click', () => changeLevel(1));
byId('level-browser').addEventListener('click', openChallengeBrowser);
byId('challenges-close').addEventListener('click', () => challengesDialog.close());
byId('hint-button').addEventListener('click', () => {
  hintVisible = !hintVisible;
  usedHint ||= hintVisible;
  updateHint();
});
runButton.addEventListener('click', runMachine);
stageRun.addEventListener('click', runMachine);
undoButton.addEventListener('click', undoBuild);
byId('reset-machine').addEventListener('click', resetMachine);
speedButton.addEventListener('click', () => {
  halfSpeed = !halfSpeed;
  store('kinetic-half-speed', halfSpeed);
  updateConsoleOptions();
});
traceButton.addEventListener('click', () => {
  showTrace = !showTrace;
  store('kinetic-show-trace', showTrace);
  updateConsoleOptions();
  updateTrajectory();
});
byId('sound-toggle').addEventListener('click', () => {
  sound = !sound;
  store('kinetic-sound', sound);
  updateSoundButton();
  playTone('place');
});
byId('help-open').addEventListener('click', () => { location.hash = 'tutorial'; });
expandButton.addEventListener('click', toggleExpandedStage);
document.addEventListener('fullscreenchange', updateExpandedButton);

let rotationHeld = false;
let usedRotationChord = false;
let reverseTap = false;

document.addEventListener('keydown', event => {
  if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (byId('workshop').hidden || shopDialog.open || challengesDialog.open || event.altKey) return;
  if (event.key.toLowerCase() === 'r' && !event.ctrlKey && !event.metaKey && (selectedType || selectedId)) {
    event.preventDefault();
    if (!rotationHeld) {
      rotationHeld = true;
      usedRotationChord = false;
      reverseTap = event.shiftKey;
    }
    return;
  }
  if (rotationHeld && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    usedRotationChord = true;
    rotatePart(event.key === 'ArrowLeft' ? 1 : -1);
    return;
  }
  if (event.repeat) return;
  if (event.ctrlKey || event.metaKey) {
    if (event.key.toLowerCase() === 'z' && !event.shiftKey && !undoButton.disabled) {
      event.preventDefault();
      undoBuild();
    }
    return;
  }
  if (event.key === 'Escape') {
    if (stage.classList.contains('is-expanded')) exitExpandedStage();
    else if (selectedType || selectedId) {
      clearSelection();
      refreshBuild();
    }
  } else if (event.code === 'Space' && !event.target.closest?.('button, a, input, textarea')) {
    event.preventDefault();
    runMachine();
  } else if (event.key === 'Delete') {
    removePart();
  } else if (selectedId) {
    const directions = { ArrowUp: [0, 0.25], ArrowDown: [0, -0.25], ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0] };
    const direction = directions[event.key];
    if (direction) {
      event.preventDefault();
      nudgePart(...direction);
    }
  }
});

document.addEventListener('keyup', event => {
  if (event.key.toLowerCase() !== 'r' || !rotationHeld) return;
  rotationHeld = false;
  if (!usedRotationChord && !byId('workshop').hidden && !shopDialog.open && !challengesDialog.open) {
    rotatePart(reverseTap ? -1 : 1);
  }
});
window.addEventListener('blur', () => { rotationHeld = false; });

document.addEventListener('visibilitychange', () => { lastFrame = 0; });
new ResizeObserver(updateOverlays).observe(canvas);
updateSoundButton();
updateConsoleOptions();

const commandInput = byId('terminal-input');
const commandOutput = byId('terminal-output');
const commandHistory = [];
let historyCursor = 0;

function terminalLine(message, kind = 'response') {
  const line = document.createElement('div');
  line.className = `terminal-${kind}`;
  line.textContent = message;
  commandOutput.append(line);
  while (commandOutput.children.length > 30) commandOutput.firstElementChild.remove();
  commandOutput.scrollTop = commandOutput.scrollHeight;
}

const partAliases = { ball: 'marble', gun: 'blaster', 'foam blaster': 'blaster', 'pop charge': 'dynamite',
  'steel marble': 'marble', 'steel ball': 'marble', 'rubber ball': 'rubberball',
  'magnifying glass': 'lens', magnifier: 'lens', 'flash light': 'flashlight',
  bicycle: 'bike', 'toy rocket': 'rocket', 'lift fan': 'rotor', 'elbow pipe': 'pipe' };

function addFromTerminal(args) {
  const numericPair = args.length >= 3 && args.slice(-2).every(value => Number.isFinite(Number(value)));
  const phrase = (numericPair ? args.slice(0, -2) : args).join(' ');
  const type = Object.hasOwn(partAliases, phrase) ? partAliases[phrase] : args[0];
  const [xInput, yInput] = numericPair ? args.slice(-2) : args.slice(1);
  const argumentCount = Object.hasOwn(partAliases, phrase) ? (numericPair ? 3 : 1) : args.length;
  if (!Object.hasOwn(PARTS, type) || ![1, 3].includes(argumentCount)) return `Usage: /add ${Object.keys(PARTS).join('|')} [x y]`;
  const x = Number(xInput);
  const y = Number(yInput);
  if (argumentCount === 3 && (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 6.5 || y < FLOOR_Y + 0.35 || y > 3.45)) {
    return 'Coordinates must be on the board (x: −6.5 to 6.5, y: −3.1 to 3.45).';
  }
  if (lockedPart(type)) return `Unlock ${PARTS[type].label} in the Parts Shop for ${PARTS[type].price} credits.`;
  if (!pickPart(type)) return runState === 'running' ? 'Stop the machine before editing.' : `No ${type} parts left in the bin.`;
  if (argumentCount === 3) return placePart(x, y) ? `Added ${type}.` : buildStatus.textContent;
  const guide = visibleGuide();
  if (guide?.type === type) return placePart(guide.x, guide.y, guide) ? `Added ${type} in the highlighted slot.` : buildStatus.textContent;
  return `Selected ${type}. Click the board to place it, or use /add ${type} x y.`;
}

const commands = {
  '/add': addFromTerminal,
  '/parts': () => Object.keys(PARTS).map(type => `${type}: ${available(type) === Infinity ? '∞' : available(type)}`).join(' · '),
  '/run': () => {
    if (runState === 'running') return 'Test already running.';
    runMachine();
    return 'Running machine…';
  },
  '/stop': () => {
    if (runState !== 'running') return 'No test is running.';
    runMachine();
    return 'Stopped test.';
  },
  '/undo': () => {
    if (undoButton.disabled) return 'No edit to undo right now.';
    undoBuild();
    return 'Undid last edit.';
  },
  '/reset': () => {
    resetMachine();
    return 'Reset board. Use /undo to recover your build.';
  },
  '/hint': () => {
    hintVisible = true;
    usedHint = true;
    updateHint();
    return byId('hint-text').textContent;
  },
  '/help': () => '/add <part> [x y] · /parts · /run · /stop · /undo · /reset · /hint · /clear',
  '/clear': () => { commandOutput.replaceChildren(); },
};

byId('terminal-form').addEventListener('submit', event => {
  event.preventDefault();
  const raw = commandInput.value.trim();
  if (!raw) return;
  commandInput.value = '';
  commandHistory.push(raw);
  if (commandHistory.length > 30) commandHistory.shift();
  historyCursor = commandHistory.length;
  terminalLine(`$ ${raw}`, 'echo');
  const [command, ...args] = raw.toLowerCase().split(/\s+/);
  const message = Object.hasOwn(commands, command) ? commands[command](args) : 'Unknown command. Type /help.';
  if (message) terminalLine(message);
});

commandInput.addEventListener('keydown', event => {
  if (!['ArrowUp', 'ArrowDown'].includes(event.key) || !commandHistory.length) return;
  event.preventDefault();
  historyCursor = Math.max(0, Math.min(commandHistory.length, historyCursor + (event.key === 'ArrowUp' ? -1 : 1)));
  commandInput.value = commandHistory[historyCursor] ?? '';
});

const themeButtons = document.querySelectorAll('[data-appearance]');
function updateAppearance(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f4f2ec' : '#121711';
  for (const button of themeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.appearance === theme));
  }
}
for (const button of themeButtons) {
  button.addEventListener('click', () => {
    updateAppearance(button.dataset.appearance);
    store('workshop-theme', button.dataset.appearance);
  });
}
updateAppearance(document.documentElement.dataset.theme);

function updateCampaign() {
  const points = Object.values(ledger.scores).reduce((total, score) => total + score, 0);
  byId('campaign-score').textContent = points.toLocaleString();
  byId('campaign-clears').textContent = `${LEVELS.filter(challenge => completed.has(challenge.id)).length} / ${LEVELS.length}`;
  byId('credit-balance').textContent = `${balance(ledger)} cr`;
}

function renderShop() {
  const credit = balance(ledger);
  byId('shop-balance').textContent = `${credit} credits available`;
  const items = byId('shop-items');
  items.replaceChildren();
  for (const [type, part] of catalog) {
    const row = document.createElement('article');
    row.className = 'shop-item';
    row.dataset.shopPart = type;
    row.innerHTML = `<img src="/parts/${type}.png" width="160" height="108" alt=""><div><h3>${part.label}</h3><p>${part.description}</p></div>`;
    const button = document.createElement('button');
    const owned = ledger.owned.includes(type);
    button.type = 'button';
    button.className = 'button button-secondary';
    button.textContent = owned ? 'Owned' : `${part.price} cr`;
    button.setAttribute('aria-label', owned ? `${part.label} owned` : `Unlock ${part.label} for ${part.price} credits`);
    button.disabled = owned || credit < part.price;
    button.addEventListener('click', () => {
      if (ledger.owned.includes(type) || balance(ledger) < part.price) return;
      ledger.owned.push(type);
      store('workshop-campaign', ledger);
      updateCampaign();
      updateInventory();
      renderShop();
      byId('shop-close').focus({ preventScroll: true });
      byId('shop-status').textContent = `${part.label} unlocked for your parts bin.`;
    });
    row.append(button);
    items.append(row);
  }
}

function openShop(type) {
  byId('shop-status').textContent = '';
  renderShop();
  if (!shopDialog.open) shopDialog.showModal();
  if (type) shopDialog.querySelector(`[data-shop-part="${type}"]`)?.scrollIntoView({ block: 'nearest' });
}

function sandboxVector() {
  const [x, y] = gravityDirections[sandboxDirection];
  return { x: x * sandboxPower, y: y * sandboxPower };
}

function updateGravityReadout(vector) {
  const x = vector?.x ?? 0;
  const y = vector?.y ?? -10.8;
  const horizontal = Math.abs(x) > Math.abs(y);
  const mark = horizontal ? (x < 0 ? '←' : '→') : (y < 0 ? '↓' : '↑');
  byId('stage-gravity').textContent = `${mark} ${Math.hypot(x, y).toFixed(1)} m/s²`;
}

function updateGravityControls() {
  for (const button of document.querySelectorAll('[data-gravity]')) {
    button.setAttribute('aria-pressed', String(button.dataset.gravity === sandboxDirection));
    button.disabled = runState === 'running';
  }
  byId('gravity-power').value = String(sandboxPower);
  byId('gravity-power').disabled = runState === 'running';
  byId('gravity-value').textContent = `${sandboxPower.toFixed(1)} m/s²`;
  const initial = level === SANDBOX ? sandboxVector() : level.gravity;
  updateGravityReadout(runState === 'ready' ? initial : simulation?.gravity ?? initial);
}

function saveGravity() {
  restoreBall();
  simulation = undefined;
  store('workshop-gravity', { direction: sandboxDirection, power: sandboxPower });
  updateGravityControls();
  refreshBuild();
}

byId('campaign-progress').addEventListener('click', openChallengeBrowser);
byId('shop-open').addEventListener('click', () => openShop());
byId('shop-close').addEventListener('click', () => shopDialog.close());
byId('part-category').addEventListener('change', updateInventory);
byId('parts-ready').addEventListener('click', () => { showAllParts = false; updateInventory(); });
byId('parts-all').addEventListener('click', () => { showAllParts = true; updateInventory(); });
for (const button of document.querySelectorAll('[data-gravity]')) {
  button.addEventListener('click', () => {
    if (runState === 'running') return;
    sandboxDirection = button.dataset.gravity;
    saveGravity();
  });
}
byId('gravity-power').addEventListener('input', event => {
  if (runState === 'running') return;
  sandboxPower = event.target.valueAsNumber;
  saveGravity();
});

function showPage(focus = true) {
  const route = location.hash.slice(1);
  const tutorial = route === 'tutorial';
  const foundry = route === 'foundry';
  byId('workshop').hidden = tutorial || foundry;
  byId('tutorial-page').hidden = !tutorial;
  byId('foundry-page').hidden = !foundry;
  if (tutorial || foundry) {
    if (runState === 'running') {
      stopRun();
      refreshBuild();
    }
    if (focus) {
      window.scrollTo(0, 0);
      byId(tutorial ? 'tutorial-title' : 'foundry-title').focus({ preventScroll: true });
    }
  }
}

window.addEventListener('hashchange', () => showPage());
function returnToBoard() {
  if (location.hash !== '#workshop') location.hash = 'workshop';
  showPage(false);
}
modeButtons.challenges.addEventListener('click', returnToBoard);
modeButtons.sandbox.addEventListener('click', returnToBoard);
for (const button of document.querySelectorAll('[data-lesson]')) {
  button.addEventListener('click', () => {
    const lesson = button.dataset.lesson;
    returnToBoard();
    if (lesson === 'shop') {
      openShop();
    } else if (lesson === 'sandbox') {
      openLevel(SANDBOX);
    } else {
      levelIndex = LEVELS.findIndex(challenge => challenge.id === lesson);
      openLevel(LEVELS[levelIndex]);
    }
  });
}
byId('foundry-sandbox').addEventListener('click', () => {
  returnToBoard();
  openLevel(SANDBOX);
});

const foundryForm = byId('foundry-form');
const baseSelect = byId('part-base');
for (const [base, label] of Object.entries(customBases)) baseSelect.add(new Option(label, base));

function previewCustom() {
  const base = baseSelect.value;
  const length = byId('part-length').valueAsNumber;
  const power = byId('part-power').valueAsNumber;
  const sample = byId('part-preview');
  sample.style.setProperty('--paint', byId('part-color').value);
  sample.style.setProperty('--cube-size', `${113 + length / 4 * 66}px`);
  byId('foundry-length').textContent = `${length.toFixed(2)} m`;
  byId('foundry-power').textContent = `${Math.round(power * 100)}%`;
  byId('power-control').hidden = !['spring', 'brake', 'booster', 'conveyor', 'trampoline'].includes(base);
  byId('part-description').textContent = PARTS[base].description;
}

function listCustom() {
  const list = byId('custom-list');
  list.replaceChildren();
  for (const part of customParts) {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = PARTS[part.id].label;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'inventory-link';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${PARTS[part.id].label}`);
    remove.addEventListener('click', () => {
      const inUse = builds.get('sandbox')?.some(piece => piece.type === part.id);
      if (inUse) {
        byId('foundry-status').textContent = 'Remove this part from the Sandbox board first.';
        return;
      }
      histories.delete('sandbox');
      customParts.splice(customParts.indexOf(part), 1);
      if (selectedType === part.id) clearSelection();
      partCards[part.id].remove();
      delete partCards[part.id];
      delete PARTS[part.id];
      store('workshop-custom-parts', customParts);
      listCustom();
      byId('part-name').focus();
    });
    item.append(name, remove);
    list.append(item);
  }
}

foundryForm.addEventListener('input', previewCustom);
foundryForm.addEventListener('submit', event => {
  event.preventDefault();
  if (customParts.length >= 16) {
    byId('foundry-status').textContent = 'Remove a saved part to make room for another.';
    return;
  }
  const spec = {
    id: `custom-${crypto.randomUUID()}`,
    name: byId('part-name').value,
    base: baseSelect.value,
    color: byId('part-color').value,
    length: byId('part-length').valueAsNumber,
    power: byId('power-control').hidden ? 1 : byId('part-power').valueAsNumber,
  };
  if (!registerCustom(spec)) {
    byId('foundry-status').textContent = 'Enter a name for your custom part.';
    return;
  }
  customParts.push(spec);
  store('workshop-custom-parts', customParts);
  createPartCard(spec.id, PARTS[spec.id]);
  updateInventory();
  listCustom();
  byId('foundry-status').textContent = `${PARTS[spec.id].label} is ready in Sandbox.`;
  byId('part-name').value = '';
});
previewCustom();
listCustom();
openLevel(LEVELS[0]);
showPage(false);
