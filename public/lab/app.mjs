import {
  types,
  CHALLENGES,
  CHALLENGE_CATEGORIES,
  getDomainNodeInfo,
  createLab,
  createChallengeLab,
  simulate,
  buildTestCases,
  evaluateTestCase,
} from './engine.mjs';
import { detectOllama, streamArchitectReview } from './ollama.mjs';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const world = $('world');
const hint = $('hint');
const packet = $('packet');

const LAB_STORAGE_PREFIX = 'sd-lab-v1-';

function saveLabState() {
  try {
    localStorage.setItem(
      `${LAB_STORAGE_PREFIX}${currentChallengeId}`,
      JSON.stringify({ nodes: lab.nodes, edges: lab.edges, next: lab.next })
    );
  } catch {}
}

function loadSavedLabState(challengeId) {
  try {
    const raw = localStorage.getItem(`${LAB_STORAGE_PREFIX}${challengeId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.nodes) || !Array.isArray(parsed?.edges)) return null;
    return {
      ...createChallengeLab(challengeId),
      nodes: parsed.nodes,
      edges: parsed.edges,
      next: Number(parsed.next) || Math.max(0, ...parsed.nodes.map((n) => n.id)) + 1,
    };
  } catch {
    return null;
  }
}

const SOLVED_KEY = 'sd-lab-solved-v1';
function loadSolvedSet() {
  try {
    const arr = JSON.parse(localStorage.getItem(SOLVED_KEY) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}
function markChallengeSolved(id) {
  solvedIds.add(id);
  try {
    localStorage.setItem(SOLVED_KEY, JSON.stringify([...solvedIds]));
  } catch {}
}

let activeCategory = 'All';
const solvedIds = loadSolvedSet();
let currentChallengeId = CHALLENGES[0].id;
let viewMode = 'brief'; // 'brief' | 'arena'
let lab = loadSavedLabState(currentChallengeId) || createChallengeLab(currentChallengeId);
let selected = null;
let linkStart = null;
let wireDrag = null;
let angle = 0;
let tilt = 0;
let scale = 1;
let userZoom = 1;
let panX = 0;
let panY = 0;
let panDrag = null;
let drag = null;
let iterator = null;
let timer = null;
let request = 0;
let playing = false;
let active = null;
let frame = 0;
let lastReport = null;
let lastSuite = null;
let rampRunning = false;
let ollamaState = { online: false, model: null, models: [] };
let aiAbort = null;

const el = (tag, value) => Object.assign(document.createElement(tag), { textContent: value });
const nodeInfo = (type) => getDomainNodeInfo(type, getChallenge().category, types);
const name = (node) => (node ? `${nodeInfo(node.type)?.label || node.type} #${node.id}` : '');
const get = (id) => lab.nodes.find((node) => node.id === id);
const getChallenge = () => CHALLENGES.find((c) => c.id === currentChallengeId) || CHALLENGES[0];
const editable = () => !iterator && !rampRunning;
const say = (message) => {
  hint.textContent = message;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Populate Arena Challenge Dropdown
CHALLENGES.forEach((c, idx) => {
  $('challenge').append(new Option(`#${String(idx + 1).padStart(2, '0')} · ${c.title} (${c.difficulty})`, c.id));
});

function buildSpecsHtml(container, ch) {
  container.replaceChildren();
  const pills = [
    ['Peak Traffic', `${ch.workload.rps.toLocaleString()} RPS`],
    ['Mix', `${Math.round(ch.workload.readRatio * 100)}% R / ${Math.round((1 - ch.workload.readRatio) * 100)}% W`],
    ...(ch.workload.botRatio ? [['Bot Flood', `${Math.round(ch.workload.botRatio * 100)}%`]] : []),
    ['p95 SLA', `≤ ${ch.targets.maxP95Ms} ms`],
    ['Max Error', `≤ ${ch.targets.maxErrorPct}%`],
    ...(ch.targets.requireZeroSpof ? [['HA', 'Zero SPOF']] : []),
    ...(ch.targets.requireAsync ? [['Async', 'Queue + Worker']] : []),
    ['Budget', `≤ $${ch.targets.maxCostUsd}/mo`],
  ];
  for (const [k, v] of pills) {
    const s = document.createElement('span');
    s.className = 'spec-chip';
    s.innerHTML = `${k}: <strong>${v}</strong>`;
    container.append(s);
  }
}

function renderBrief() {
  const filtersEl = $('briefFilters');
  filtersEl.replaceChildren();
  for (const cat of CHALLENGE_CATEGORIES) {
    const count = cat === 'All' ? CHALLENGES.length : CHALLENGES.filter((c) => c.category === cat).length;
    const pill = el('button', `${cat} (${count})`);
    pill.type = 'button';
    pill.className = `cat-pill ${cat === activeCategory ? 'is-active' : ''}`;
    pill.onclick = () => {
      activeCategory = cat;
      const list = activeCategory === 'All' ? CHALLENGES : CHALLENGES.filter((c) => c.category === activeCategory);
      if (list.length && !list.some((c) => c.id === currentChallengeId)) {
        selectChallenge(list[0].id, false);
      } else {
        renderBrief();
      }
    };
    filtersEl.append(pill);
  }

  $('solvedCounter').textContent = `${solvedIds.size} / ${CHALLENGES.length} Solved`;

  const visibleChallenges =
    activeCategory === 'All' ? CHALLENGES : CHALLENGES.filter((c) => c.category === activeCategory);

  const picker = $('briefPicker');
  picker.replaceChildren();
  for (const c of visibleChallenges) {
    const num = String(CHALLENGES.indexOf(c) + 1).padStart(2, '0');
    const isSolved = solvedIds.has(c.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `brief-row ${c.id === currentChallengeId ? 'is-active' : ''}`;

    const top = el('div', '');
    top.className = 'brief-row__top';
    const numSpan = el('span', `#${num} · ${c.company}`);
    numSpan.className = 'brief-row__num';
    const rightSpan = el('span', isSolved ? '✓ Solved' : c.difficulty);
    rightSpan.className = isSolved ? 'brief-row__solved' : 'brief-row__num';
    top.append(numSpan, rightSpan);

    const title = el('strong', c.title);
    title.className = 'brief-row__title';
    const meta = el('small', `Peak ${c.workload.rps.toLocaleString()} RPS · p95 ≤ ${c.targets.maxP95Ms} ms · ${c.category}`);
    meta.className = 'brief-row__meta';
    btn.append(top, title, meta);

    btn.onclick = () => {
      selectChallenge(c.id, false);
    };
    picker.append(btn);
  }

  const ch = getChallenge();
  const chNum = String(CHALLENGES.indexOf(ch) + 1).padStart(2, '0');
  $('briefEyebrow').textContent = `#${chNum} · ${ch.category.toUpperCase()} · ${ch.company.toUpperCase()}`;
  $('briefTitle').textContent = ch.title;
  $('briefSummary').textContent = ch.summary;
  $('briefDiff').textContent = `${ch.difficulty.toUpperCase()} · 4 TEST CASES`;
  buildSpecsHtml($('briefSpecs'), ch);

  const reqs = $('briefReqs');
  reqs.replaceChildren();
  for (const r of ch.requirements || []) reqs.append(el('li', r));

  const casesEl = $('briefCases');
  casesEl.replaceChildren();
  for (const tc of buildTestCases(ch)) {
    const li = document.createElement('li');
    li.append(el('strong', tc.name), el('span', `${tc.rps.toLocaleString()} RPS`));
    casesEl.append(li);
  }

  const hintsEl = $('briefHints');
  hintsEl.replaceChildren();
  for (const h of ch.hints || []) hintsEl.append(el('li', h));
}

function setScreen(mode) {
  viewMode = mode;
  const inArena = mode === 'arena';
  $('briefView').hidden = inArena;
  $('arenaView').hidden = !inArena;
  $('toggleViewBtn').hidden = !inArena;
  $('loadStarter').hidden = !inArena;
  $('reset').hidden = !inArena;
  if (inArena) {
    requestAnimationFrame(() => {
      camera();
      render();
    });
  } else {
    renderBrief();
  }
}

function selectChallenge(id, stayInCurrentView = true, forceClear = false) {
  currentChallengeId = id;
  $('challenge').value = id;
  lab = (!forceClear && loadSavedLabState(id)) || createChallengeLab(id);
  if (forceClear) saveLabState();
  selected = null;
  linkStart = null;
  resetScoreUi();
  buildPalette();
  buildSpecsHtml($('challengeSpecs'), getChallenge());
  renderBrief();
  renderTestCasesPlaceholder();
  stop();
  say(
    lab.nodes.length
      ? `Restored your saved architecture (${lab.nodes.length} nodes) for "${getChallenge().title}".`
      : `Blank canvas ready for "${getChallenge().title}". Drag Client + components from the palette below!`
  );
  if (!stayInCurrentView) renderBrief();
}

// Build Visual Draggable Component Palette
function buildPalette() {
  const pal = $('palette');
  pal.replaceChildren();
  const ch = getChallenge();
  for (const type of Object.keys(types)) {
    const { label, icon, color, desc, cap, cost } = getDomainNodeInfo(type, ch.category, types);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'pal-chip';
    chip.draggable = true;
    chip.style.setProperty('--chip-color', color);
    chip.title = `${label} — ${desc} (${cap ? `${(cap / 1000).toFixed(cap < 10000 ? 1 : 0)}k RPS · $${cost}/mo` : 'Traffic Source'}). Drag onto canvas or click to add.`;

    const ic = el('span', icon);
    ic.className = 'pal-chip__icon';
    const meta = el('span', '');
    meta.className = 'pal-chip__meta';
    const nm = el('span', label);
    nm.className = 'pal-chip__name';
    const cp = el('span', cap ? `${(cap / 1000).toFixed(cap % 1000 ? 1 : 0)}k/s · $${cost}` : 'Source');
    cp.className = 'pal-chip__cap';
    meta.append(nm, cp);
    chip.append(ic, meta);

    chip.onclick = () => {
      if (!editable()) return;
      const colX = TIER_X[type] || 560;
      const sameColCount = lab.nodes.filter((n) => Math.abs(n.x - colX) < 60).length;
      const rowY = [310, 165, 455, 95, 525][sameColCount % 5];
      addType(type, colX, rowY);
    };
    chip.ondragstart = (event) => {
      if (!editable()) {
        event.preventDefault();
        return;
      }
      event.dataTransfer.setData('application/x-lab-component', type);
    };
    pal.append(chip);
  }
}

const TIER_X = {
  client: 95,
  cdn: 255,
  ratelimit: 255,
  lb: 420,
  api: 590,
  cache: 785,
  db: 785,
  replica: 785,
  queue: 975,
  worker: 1020,
};

function autoArrangeLayout() {
  const groups = new Map();
  for (const n of lab.nodes) {
    const col = n.type === 'worker' ? 6 : n.type === 'queue' ? 5 : n.type === 'cache' || n.type === 'db' || n.type === 'replica' ? 4 : n.type === 'api' ? 3 : n.type === 'lb' ? 2 : n.type === 'cdn' || n.type === 'ratelimit' ? 1 : 0;
    if (!groups.has(col)) groups.set(col, []);
    groups.get(col).push(n);
  }
  const activeCols = [...groups.keys()].sort((a, b) => a - b);
  const count = activeCols.length || 1;
  activeCols.forEach((colKey, idx) => {
    const colNodes = groups.get(colKey);
    const x = count === 1 ? 560 : 95 + (idx * 930) / (count - 1);
    const gapY = colNodes.length > 1 ? Math.min(155, 440 / (colNodes.length - 1)) : 0;
    const startY = 310 - ((colNodes.length - 1) * gapY) / 2;
    colNodes.forEach((node, rowIdx) => {
      place(node, x, startY + rowIdx * gapY);
    });
  });
}

function camera() {
  if (!stage.clientWidth) return;
  const baseScale = Math.min((stage.clientWidth - 22) / 1190, (stage.clientHeight - 46) / 780, 1.12);
  scale = baseScale * userZoom;
  world.style.transform = `translate(${panX}px, ${panY}px) scale(${scale}) rotateX(${tilt}deg) rotateZ(${angle}deg)`;
  world.style.setProperty('--height', tilt ? '20px' : '0px');
  world.style.setProperty('--faces', tilt ? 'block' : 'none');
  const zr = $('zoomReset');
  if (zr) zr.textContent = `${Math.round(userZoom * 100)}%`;
}

function setZoom(next) {
  userZoom = Math.max(0.5, Math.min(2.2, Number(next.toFixed(2))));
  if (userZoom === 1) {
    panX = 0;
    panY = 0;
  }
  camera();
}

function position(x, y) {
  const rect = stage.getBoundingClientRect();
  const a = (angle * Math.PI) / 180;
  const sx = (x - rect.left - rect.width / 2 - panX) / scale;
  const sy = (y - rect.top - rect.height / 2 - panY) / scale / Math.cos((tilt * Math.PI) / 180);
  return [560 + sx * Math.cos(a) + sy * Math.sin(a), 310 - sx * Math.sin(a) + sy * Math.cos(a)];
}

function place(node, x, y) {
  node.x = Math.max(66, Math.min(1054, x));
  node.y = Math.max(54, Math.min(566, y));
}

function renderEdges(chaosKilledId = null) {
  $('edges').replaceChildren();
  const pkts = $('packets');
  pkts.replaceChildren();
  const showFlow = Boolean(rampRunning || lastReport);

  lab.edges.forEach(([from, to], idx) => {
    const a = get(from);
    const b = get(to);
    if (!a || !b) return;

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    // Anchor neatly from node side edges instead of center
    const x1 = Math.abs(dx) >= Math.abs(dy) ? a.x + Math.sign(dx || 1) * 58 : a.x;
    const y1 = Math.abs(dx) >= Math.abs(dy) ? a.y : a.y + Math.sign(dy || 1) * 38;
    const x2 = Math.abs(dx) >= Math.abs(dy) ? b.x - Math.sign(dx || 1) * 62 : b.x;
    const y2 = Math.abs(dx) >= Math.abs(dy) ? b.y : b.y - Math.sign(dy || 1) * 42;

    const bend = Math.max(36, Math.abs(x2 - x1) * 0.42);
    const d =
      Math.abs(dx) >= Math.abs(dy)
        ? `M ${x1} ${y1} C ${x1 + Math.sign(dx || 1) * bend} ${y1}, ${x2 - Math.sign(dx || 1) * bend} ${y2}, ${x2} ${y2}`
        : `M ${x1} ${y1} C ${x1} ${y1 + Math.sign(dy || 1) * 40}, ${x2} ${y2 - Math.sign(dy || 1) * 40}, ${x2} ${y2}`;

    const targetDown = !b.up || chaosKilledId === b.id;
    const sourceDown = !a.up || chaosKilledId === a.id;
    const targetStat = lastReport?.nodeStats?.[b.id];
    const flowState = targetDown || sourceDown
      ? 'bad'
      : targetStat?.util > 100
        ? 'bad'
        : targetStat?.util >= 75
          ? 'warn'
          : 'ok';

    const pathId = `wire-path-${idx}`;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('id', pathId);
    path.setAttribute('d', d);
    path.classList.add('wire');

    if (showFlow) {
      path.classList.add(`flow-${flowState}`);
      path.setAttribute('marker-end', `url(#arrow-${flowState})`);
    } else {
      path.setAttribute('marker-end', 'url(#arrow)');
    }

    if (active && ((active.from === from && active.to === to) || (active.from === to && active.to === from))) {
      path.classList.add('active');
    }
    $('edges').append(path);

    // Stream glowing data packets along every active edge during & after test runs!
    if (showFlow && !sourceDown) {
      const pktColor = flowState === 'bad' ? '#fb7185' : flowState === 'warn' ? '#fbbf24' : '#22d3ee';
      const dur = rampRunning ? '0.95s' : flowState === 'bad' ? '2.2s' : '1.45s';
      const dotCount = rampRunning ? 2 : 1;
      for (let p = 0; p < dotCount; p++) {
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('r', flowState === 'bad' ? '4.5' : '4');
        dot.setAttribute('fill', pktColor);
        dot.setAttribute('filter', 'url(#pkt-glow)');
        const anim = document.createElementNS('http://www.w3.org/2000/svg', 'animateMotion');
        anim.setAttribute('dur', dur);
        anim.setAttribute('repeatCount', 'indefinite');
        anim.setAttribute('begin', `${((idx % 4) * 0.22 + p * 0.48).toFixed(2)}s`);
        const mpath = document.createElementNS('http://www.w3.org/2000/svg', 'mpath');
        mpath.setAttribute('href', `#${pathId}`);
        anim.append(mpath);
        dot.append(anim);
        pkts.append(dot);
      }
    }
  });
}

function render(chaosKilledId = null) {
  $('emptyPrompt').hidden = lab.nodes.length > 0;
  $('nodes').replaceChildren();
  for (const node of lab.nodes) {
    const { label, icon, color } = nodeInfo(node.type);
    const stat = lastReport?.nodeStats?.[node.id];
    const isDown = !node.up || chaosKilledId === node.id;
    const button = el('button', '');
    button.type = 'button';
    button.dataset.id = String(node.id);
    button.className = 'node';
    button.classList.toggle('selected', node.id === (linkStart ?? selected));
    button.classList.toggle('connecting', node.id === linkStart || wireDrag?.fromNode?.id === node.id);
    button.classList.toggle('offline', isDown);
    button.classList.toggle('active', active?.to === node.id);

    if (stat && stat.cap > 0 && !isDown) {
      if (stat.util > 100) button.classList.add('overloaded');
      else if (stat.util >= 75) button.classList.add('warm');
      else if (stat.rps > 0) button.classList.add('healthy-load');
    }

    button.setAttribute('aria-label', `${name(node)} · ${isDown ? 'Offline' : 'Online'}`);
    button.style.cssText = `left:${node.x}px;top:${node.y}px;--accent:${color}`;
    button.append(
      el('span', icon),
      el('strong', label),
      el('small', `#${node.id} · ${chaosKilledId === node.id ? 'CHAOS DOWN' : node.up ? 'Online' : 'Offline'}`)
    );

    if (stat && stat.cap > 0 && !isDown) {
      const pill = el('div', stat.util > 100 ? `${stat.util}% HOT` : `${stat.util}%`);
      pill.className = `load-pill ${stat.util > 100 ? 'bad' : stat.util >= 75 ? 'warn' : 'ok'}`;
      button.append(pill);
    }

    // Direct drag-to-connect arrow handle (visible on hover or select)
    const port = document.createElement('div');
    port.className = 'port-out';
    port.textContent = '→';
    port.title = 'Drag arrow to another node to connect (or click then click target)';
    port.onpointerdown = (event) => {
      event.stopPropagation();
      if (!editable() || event.button !== 0) return;
      selected = node.id;
      wireDrag = { fromNode: node, startClientX: event.clientX, startClientY: event.clientY, moved: false, targetId: null };
      const [wx, wy] = position(event.clientX, event.clientY);
      updateDraftWire(node, wx, wy);
      say(`Drag arrow from ${name(node)} onto a target node to connect...`);
    };
    port.onclick = (event) => {
      event.stopPropagation();
    };
    button.append(port);

    button.onclick = () => selectNode(node);
    button.onpointerdown = (event) => {
      if (event.target.closest('.port-out') || !editable() || event.button !== 0) return;
      const [x, y] = position(event.clientX, event.clientY);
      drag = { node, button, x, y, fromX: node.x, fromY: node.y, moved: false };
      button.setPointerCapture(event.pointerId);
    };
    button.onpointermove = (event) => {
      if (drag?.button !== button) return;
      const [x, y] = position(event.clientX, event.clientY);
      if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 6) return;
      drag.moved = true;
      place(node, drag.fromX + x - drag.x, drag.fromY + y - drag.y);
      button.style.left = `${node.x}px`;
      button.style.top = `${node.y}px`;
      renderEdges();
    };
    button.onpointerup = () => {
      if (drag?.button === button && drag.moved) say(`Moved ${name(node)}.`);
      drag = null;
    };
    button.onpointercancel = () => {
      drag = null;
    };
    $('nodes').append(button);
  }
  renderEdges(chaosKilledId);
  inspect();
  saveLabState();
  for (const id of ['scenario', 'challenge', 'runLoad', 'autoArrange']) $(id).disabled = !editable();
  $('run').textContent = playing ? 'Pause' : iterator ? 'Resume' : 'Run Trace';
  $('step').disabled = playing || rampRunning;
}

function updateDraftWire(fromNode, tx, ty) {
  const draft = $('draftWire');
  if (!fromNode) {
    draft.setAttribute('visibility', 'hidden');
    return;
  }
  const x1 = fromNode.x + 58;
  const y1 = fromNode.y;
  const bend = Math.max(40, Math.abs(tx - x1) * 0.45);
  draft.setAttribute('d', `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${tx - bend} ${ty}, ${tx} ${ty}`);
  draft.setAttribute('visibility', 'visible');
}

function connectNodes(fromId, toId) {
  if (fromId === toId) {
    say('Pick a different target node.');
    return;
  }
  if (lab.edges.some(([a, b]) => a === fromId && b === toId)) {
    say('That connection already exists.');
    return;
  }
  lab.edges.push([fromId, toId]);
  say(`Connected ${name(get(fromId))} → ${name(get(toId))}.`);
}

function selectNode(node) {
  if (linkStart !== null && editable()) {
    if (linkStart !== node.id) {
      connectNodes(linkStart, node.id);
    }
    linkStart = null;
    selected = node.id;
    render();
    return;
  }
  selected = node.id;
  say(`Selected ${name(node)} — drag its → arrow handle onto another node to connect.`);
  render();
}

function inspect() {
  const box = $('inspector');
  box.replaceChildren();
  const node = get(selected);
  $('nodeTitle').textContent = name(node) || 'Component Inspector';
  if (!node) {
    box.append(el('p', 'Select any node on the 3D canvas to inspect capacity, connections, or simulate failure.'));
    return;
  }
  const { desc, cap, cost } = nodeInfo(node.type);
  const stat = lastReport?.nodeStats?.[node.id];
  const statLine = cap
    ? `Capacity: ${cap.toLocaleString()} RPS · Cost: $${cost}/mo${stat ? ` · Live Load: ${stat.rps.toLocaleString()} RPS (${stat.util}%)` : ''}`
    : `Traffic Source · Status: ${node.up ? 'Online' : 'Offline'}`;

  box.append(el('p', desc), el('p', statLine));
  const edges = el('div', '');
  edges.className = 'edge-list';
  for (const [from, to] of lab.edges.filter((pair) => pair.includes(node.id))) {
    const remove = el('button', `Remove #${from} → #${to}`);
    remove.disabled = !editable();
    remove.onclick = () => {
      lab.edges = lab.edges.filter(([a, b]) => a !== from || b !== to);
      render();
    };
    edges.append(remove);
  }
  const actions = el('div', '');
  actions.className = 'node-actions';
  const toggle = el('button', node.up ? 'Simulate Failure' : 'Restore Node');
  toggle.disabled = !editable();
  toggle.onclick = () => {
    node.up = !node.up;
    say(`${name(node)} · ${node.up ? 'Restored' : 'Taken offline'}`);
    render();
  };
  const remove = el('button', 'Delete Node');
  remove.disabled = !editable();
  remove.onclick = () => {
    lab.nodes = lab.nodes.filter((n) => n !== node);
    lab.edges = lab.edges.filter((pair) => !pair.includes(node.id));
    if (linkStart === node.id) linkStart = null;
    selected = null;
    render();
  };
  actions.append(toggle, remove);
  box.append(edges, actions);
}

function addType(type, x = 480, y = 310) {
  const node = { id: lab.next++, type, x, y, up: true };
  place(node, x, y);
  lab.nodes.push(node);
  selected = node.id;
  say(`Added ${name(node)}. Click "Connect Nodes" to wire it into your topology.`);
  render();
}

function renderTestCasesPlaceholder() {
  const list = $('testCasesList');
  list.replaceChildren();
  for (const tc of buildTestCases(getChallenge())) {
    const li = document.createElement('li');
    li.className = 'tc-item';
    li.id = `tc-${tc.id}`;
    const left = el('span', `○ ${tc.name}`);
    const right = el('span', `${tc.rps.toLocaleString()} RPS`);
    right.className = 'tc-item__meta';
    li.append(left, right);
    list.append(li);
  }
}

function updateTestCaseRow(tcId, state, label, meta) {
  const li = $(`tc-${tcId}`);
  if (!li) return;
  li.className = `tc-item ${state}`;
  li.children[0].textContent = label;
  li.children[1].textContent = meta;
}

function renderScorecard(report, suite) {
  const badge = $('verdictBadge');
  if (suite) {
    badge.textContent = suite.allPassed
      ? `ACCEPTED (${suite.passedCount}/${suite.totalCount})`
      : `FAILED (${suite.passedCount}/${suite.totalCount})`;
    badge.className = `verdict ${suite.allPassed ? 'pass' : 'fail'}`;
  } else {
    badge.textContent = report.passed ? 'PASSED' : 'FAILED';
    badge.className = `verdict ${report.passed ? 'pass' : 'fail'}`;
  }

  $('mRps').textContent = `${report.achievedRps.toLocaleString()} / ${report.targetRps.toLocaleString()}`;
  $('mLat').textContent = report.p95Ms >= 9999 ? 'TIMEOUT' : `${report.p95Ms} ms`;
  $('mErr').textContent = `${report.errorPct}%`;
  $('mCost').textContent = `$${report.totalCostUsd}/mo`;

  const list = $('checklist');
  list.replaceChildren();
  for (const c of report.checks) {
    const li = document.createElement('li');
    li.className = c.pass ? 'pass' : 'fail';
    const left = el('span', `${c.pass ? '✓' : '✗'} ${c.label}`);
    const right = el('span', c.detail);
    right.className = 'chk-tag';
    li.append(left, right);
    list.append(li);
  }
}

function buildRuleFallback(report, suite) {
  if (suite?.allPassed) {
    return `ACCEPTED (${suite.passedCount}/${suite.totalCount} Test Cases) — Your architecture scaled cleanly from low traffic all the way through peak (${report.targetRps.toLocaleString()} RPS at ${report.p95Ms} ms p95, ${report.errorPct}% errors, $${report.totalCostUsd}/mo) and survived a 1-API chaos crash!`;
  }
  const failStage = suite?.firstFailure
    ? `First failed at ${suite.firstFailure.testCase.name} (${suite.firstFailure.testCase.rps.toLocaleString()} RPS).`
    : '';
  const bullets = report.issues.map((i, idx) => `${idx + 1}. ${i}`).join('\n');
  return `${failStage}\n\nDetected ${report.issues.length} bottleneck(s) at Peak:\n${bullets}\n\nTip: Drag missing components from the palette, wire them via "Connect Nodes", and re-run ⚡ Run Test Suite.`;
}

async function runAiArchitect(report, suite) {
  if (aiAbort) aiAbort.abort();
  aiAbort = new AbortController();

  const feedbackEl = $('aiFeedback');
  const metaEl = $('aiMeta');
  const ch = getChallenge();

  if (!ollamaState.online || !ollamaState.model) {
    metaEl.textContent = 'Instant Architecture Coach (Local Ollama offline — start Ollama to enable Qwen4 AI)';
    feedbackEl.textContent = buildRuleFallback(report, suite);
    return;
  }

  metaEl.textContent = `Streaming Staff Engineer review from local Ollama (${ollamaState.model})...`;
  feedbackEl.textContent = buildRuleFallback(report, suite) + '\n\n⏳ Waiting for Qwen4 deep review...';

  try {
    let started = false;
    await streamArchitectReview({
      model: ollamaState.model,
      challenge: ch,
      lab,
      report,
      suite,
      signal: aiAbort.signal,
      onToken: (text) => {
        if (!started) {
          started = true;
          metaEl.textContent = `Live AI Architect Review · Ollama (${ollamaState.model})`;
        }
        feedbackEl.textContent = text;
        feedbackEl.scrollTop = feedbackEl.scrollHeight;
      },
    });
    metaEl.textContent = `AI Architect Review complete · Ollama (${ollamaState.model})`;
  } catch (err) {
    if (err.name === 'AbortError') return;
    metaEl.textContent = `Ollama error (${err.message}) — showing deterministic diagnosis`;
    feedbackEl.textContent = buildRuleFallback(report, suite);
  }
}

/**
 * Animated LeetCode-Style Progressive Ramp-Up Test Runner (Low → Growth → Peak → Chaos)
 */
async function runProgressiveTestSuite() {
  if (rampRunning) return;
  stop();
  rampRunning = true;
  if (aiAbort) aiAbort.abort();

  const ch = getChallenge();
  const cases = buildTestCases(ch);
  renderTestCasesPlaceholder();
  $('verdictBadge').textContent = 'RUNNING...';
  $('verdictBadge').className = 'verdict';
  const banner = $('rampBanner');
  banner.hidden = false;

  const results = [];
  for (let i = 0; i < cases.length; i++) {
    const tc = cases[i];
    banner.textContent = `⚡ Ramping Traffic [${i + 1}/${cases.length}]: ${tc.name} — ${tc.rps.toLocaleString()} RPS`;
    updateTestCaseRow(tc.id, 'running', `◌ ${tc.name}`, 'Running...');
    say(`Testing ${tc.name} (${tc.rps.toLocaleString()} RPS)...`);

    const res = evaluateTestCase(lab, ch, tc);
    results.push(res);
    lastReport = res.report;
    render(res.killedApiId);

    await sleep(620);

    const statusIcon = res.passed ? '✓' : '✗';
    const metaText = res.report.p95Ms >= 9999
      ? 'OUTAGE · 100% err'
      : `${res.report.p95Ms} ms · ${res.report.errorPct}% err`;
    updateTestCaseRow(tc.id, res.passed ? 'pass' : 'fail', `${statusIcon} ${tc.name}`, metaText);
  }

  rampRunning = false;
  banner.hidden = true;

  const passedCount = results.filter((r) => r.passed).length;
  const firstFailure = results.find((r) => !r.passed) || null;
  const peakResult = results.find((r) => r.testCase.id === 'peak') || results[results.length - 1];

  const suite = {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    firstFailure,
    peakReport: peakResult.report,
    results,
  };

  lastSuite = suite;
  lastReport = peakResult.report;
  if (suite.allPassed) {
    markChallengeSolved(ch.id);
    renderBrief();
  }
  renderScorecard(peakResult.report, suite);
  render(null);

  say(
    suite.allPassed
      ? `🎉 ACCEPTED (${passedCount}/${results.length})! Passed Low → Growth → Peak → Chaos Failover.`
      : `⚠ FAILED (${passedCount}/${results.length} passed) — First broke at ${firstFailure.testCase.name}. Check AI Architect Feedback →`
  );

  runAiArchitect(peakResult.report, suite);
}

// Legacy Single-Request Packet Tracer
function animate(event) {
  cancelAnimationFrame(frame);
  const from = get(event.from);
  const to = get(event.to);
  if (!from || !to || from === to) {
    packet.setAttribute('visibility', 'hidden');
    return;
  }
  const begin = performance.now();
  packet.setAttribute('visibility', 'visible');
  function tick(now) {
    const progress = Math.min(1, (now - begin) / 480);
    packet.setAttribute('cx', from.x + (to.x - from.x) * progress);
    packet.setAttribute('cy', from.y + (to.y - from.y) * progress);
    if (progress < 1) frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

function start() {
  if (iterator) return;
  $('log').replaceChildren();
  $('summary').textContent = 'Processing request...';
  linkStart = null;
  iterator = simulate(lab, $('scenario').value, `order-${++request}`);
}

function advance() {
  start();
  const next = iterator.next();
  if (next.done) {
    playing = false;
    iterator = null;
    say('Trace complete.');
    render();
    return;
  }
  active = next.value;
  const item = el('li', `+${active.ms} ms · ${active.message}`);
  if (active.status === 'error' || active.status === 'warning') item.className = 'fail';
  $('log').append(item);
  $('log').scrollTop = $('log').scrollHeight;
  if (active.status === 'ok' || active.status === 'error') $('summary').textContent = active.message;
  say(active.to ? `${name(get(active.to))} · ${active.time} ms simulated clock` : 'Simulation state updated');
  render();
  animate(active);
  if (playing) timer = setTimeout(advance, 710);
}

function stop() {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  playing = false;
  iterator = null;
  active = null;
  packet.setAttribute('visibility', 'hidden');
  $('log').replaceChildren();
  $('summary').textContent = 'No request run yet';
  render();
}

function resetScoreUi() {
  lastReport = null;
  lastSuite = null;
  if (aiAbort) aiAbort.abort();
  $('verdictBadge').textContent = 'NOT RUN';
  $('verdictBadge').className = 'verdict';
  $('mRps').textContent = '—';
  $('mLat').textContent = '—';
  $('mErr').textContent = '—';
  $('mCost').textContent = '—';
  $('checklist').replaceChildren();
  $('aiFeedback').textContent = '';
  $('aiMeta').textContent = 'Click ⚡ Run Test Suite to ramp traffic from low to peak and get live Ollama feedback.';
}

// Event Wiring
$('startChallengeBtn').onclick = () => {
  setScreen('arena');
  say(`Challenge started: "${getChallenge().title}". Drag components, connect nodes, then click ⚡ Run Test Suite.`);
};

$('toggleViewBtn').onclick = () => {
  setScreen(viewMode === 'arena' ? 'brief' : 'arena');
};

$('challenge').onchange = () => {
  selectChallenge($('challenge').value, true);
};

$('loadStarter').onclick = () => {
  selectChallenge(currentChallengeId, true, true);
};

$('autoArrange').onclick = () => {
  autoArrangeLayout();
  say('Auto-arranged components cleanly left-to-right by architectural tier.');
  render();
};

$('reset').onclick = () => {
  lab = createLab();
  autoArrangeLayout();
  selected = 3;
  linkStart = null;
  resetScoreUi();
  renderTestCasesPlaceholder();
  stop();
  say('Loaded 8-node reference topology. Click ⚡ Run Test Suite to test it across all 4 stages!');
};

$('runLoad').onclick = runProgressiveTestSuite;
$('askAi').onclick = () => {
  if (!lastReport) runProgressiveTestSuite();
  else runAiArchitect(lastReport, lastSuite);
};

$('run').onclick = () => {
  if (playing) {
    playing = false;
    clearTimeout(timer);
    render();
    return;
  }
  playing = true;
  advance();
};
$('step').onclick = advance;
$('clear').onclick = stop;

$('view').onclick = () => {
  tilt = tilt ? 0 : 48;
  angle = tilt ? -10 : 0;
  $('view').textContent = tilt ? '3D' : '2D';
  $('view').setAttribute('aria-pressed', Boolean(tilt));
  camera();
};
$('zoomIn').onclick = () => setZoom(userZoom + 0.15);
$('zoomOut').onclick = () => setZoom(userZoom - 0.15);
$('zoomReset').onclick = () => {
  panX = 0;
  panY = 0;
  setZoom(1);
};

stage.addEventListener(
  'wheel',
  (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    setZoom(userZoom + (event.deltaY < 0 ? 0.12 : -0.12));
  },
  { passive: false }
);

stage.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.node') || event.target.closest('.zoom-bar') || event.button !== 0) return;
  panDrag = { x: event.clientX, y: event.clientY, startX: panX, startY: panY };
});
window.addEventListener('pointermove', (event) => {
  if (wireDrag) {
    if (Math.hypot(event.clientX - wireDrag.startClientX, event.clientY - wireDrag.startClientY) > 6) {
      wireDrag.moved = true;
    }
    const [wx, wy] = position(event.clientX, event.clientY);
    updateDraftWire(wireDrag.fromNode, wx, wy);

    // Highlight valid target node under pointer
    document.querySelectorAll('.node.drop-target').forEach((el) => el.classList.remove('drop-target'));
    const under = document.elementFromPoint(event.clientX, event.clientY)?.closest('.node');
    const targetId = under ? Number(under.dataset.id) : null;
    if (targetId && targetId !== wireDrag.fromNode.id) {
      wireDrag.targetId = targetId;
      under.classList.add('drop-target');
    } else {
      wireDrag.targetId = null;
    }
    return;
  }
  if (!panDrag) return;
  panX = panDrag.startX + (event.clientX - panDrag.x);
  panY = panDrag.startY + (event.clientY - panDrag.y);
  camera();
});
window.addEventListener('pointerup', () => {
  if (wireDrag) {
    const { fromNode, moved, targetId } = wireDrag;
    wireDrag = null;
    updateDraftWire(null);
    document.querySelectorAll('.node.drop-target').forEach((el) => el.classList.remove('drop-target'));
    if (moved && targetId) {
      connectNodes(fromNode.id, targetId);
      linkStart = null;
    } else if (!moved) {
      linkStart = fromNode.id;
      say(`Connecting from ${name(fromNode)} → click any target node to finish.`);
    }
    render();
  }
  panDrag = null;
});

$('rotate').onclick = () => {
  angle = angle >= 20 ? -20 : angle + 10;
  camera();
};

stage.ondragover = (event) => {
  if (editable() && event.dataTransfer.types.includes('application/x-lab-component')) event.preventDefault();
};
stage.ondrop = (event) => {
  const type = event.dataTransfer.getData('application/x-lab-component');
  if (!editable() || !type || !types[type]) return;
  event.preventDefault();
  addType(type, ...position(event.clientX, event.clientY));
};

new ResizeObserver(camera).observe(stage);

// Apply optional URL context
const params = new URLSearchParams(window.location.search);
const presetScenario = params.get('scenario');
if (presetScenario && ['read', 'order', 'retry'].includes(presetScenario)) {
  $('scenario').value = presetScenario;
}

// Probe Local Ollama on boot
detectOllama().then((info) => {
  ollamaState = info;
  const pill = $('ollamaStatus');
  if (info.online) {
    pill.textContent = `● Ollama: ${info.model}`;
    pill.className = 'ollama-pill online';
  } else {
    pill.textContent = '○ Ollama Offline (Rule Coach)';
    pill.className = 'ollama-pill offline';
  }
});

buildPalette();
buildSpecsHtml($('challengeSpecs'), getChallenge());
renderBrief();
renderTestCasesPlaceholder();
setScreen('brief');
