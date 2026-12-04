import { types, CHALLENGES, createLab, createChallengeLab, simulate, evaluateLoadTest } from './engine.mjs';
import { detectOllama, streamArchitectReview } from './ollama.mjs';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const world = $('world');
const hint = $('hint');
const packet = $('packet');

let currentChallengeId = CHALLENGES[0].id;
let lab = createChallengeLab(currentChallengeId);
let selected = 2;
let linkMode = false;
let linkStart = null;
let angle = -10;
let tilt = 48;
let scale = 1;
let drag = null;
let iterator = null;
let timer = null;
let request = 0;
let playing = false;
let active = null;
let frame = 0;
let lastReport = null;
let ollamaState = { online: false, model: null, models: [] };
let aiAbort = null;

const el = (tag, value) => Object.assign(document.createElement(tag), { textContent: value });
const name = (node) => (node ? `${types[node.type][0]} #${node.id}` : '');
const get = (id) => lab.nodes.find((node) => node.id === id);
const getChallenge = () => CHALLENGES.find((c) => c.id === currentChallengeId) || CHALLENGES[0];
const editable = () => !iterator;
const say = (message) => {
  hint.textContent = message;
};

// Populate Challenge selector
for (const c of CHALLENGES) {
  $('challenge').append(new Option(`${c.title} (${c.difficulty})`, c.id));
}

// Build Visual Draggable Component Palette
function buildPalette() {
  const pal = $('palette');
  pal.replaceChildren();
  for (const [type, [label, icon, color, , cap, cost]] of Object.entries(types)) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'pal-chip';
    chip.draggable = true;
    chip.style.setProperty('--chip-color', color);
    chip.title = `${label} — ${cap ? `${(cap / 1000).toFixed(cap < 10000 ? 1 : 0)}k RPS · $${cost}/mo` : 'Traffic Source'}. Drag onto canvas or click to add.`;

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
      addType(type, 420 + (lab.nodes.length % 5) * 40, 200 + (lab.nodes.length % 4) * 75);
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

function renderChallengeMeta() {
  const ch = getChallenge();
  $('challengeDesc').textContent = ch.summary;
  const specs = $('challengeSpecs');
  specs.replaceChildren();
  const pills = [
    ['Traffic', `${ch.workload.rps.toLocaleString()} RPS`],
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
    specs.append(s);
  }
}

function camera() {
  scale = Math.min((stage.clientWidth - 22) / 1050, (stage.clientHeight - 46) / 850, 1.2);
  world.style.transform = `scale(${scale}) rotateX(${tilt}deg) rotateZ(${angle}deg)`;
  world.style.setProperty('--height', tilt ? '22px' : '0px');
  world.style.setProperty('--faces', tilt ? 'block' : 'none');
}

function position(x, y) {
  const rect = stage.getBoundingClientRect();
  const a = (angle * Math.PI) / 180;
  const sx = (x - rect.left - rect.width / 2) / scale;
  const sy = (y - rect.top - rect.height / 2) / scale / Math.cos((tilt * Math.PI) / 180);
  return [480 + sx * Math.cos(a) + sy * Math.sin(a), 310 - sx * Math.sin(a) + sy * Math.cos(a)];
}

function place(node, x, y) {
  node.x = Math.max(62, Math.min(898, x));
  node.y = Math.max(44, Math.min(576, y));
}

function renderEdges() {
  $('edges').replaceChildren();
  for (const [from, to] of lab.edges) {
    const a = get(from);
    const b = get(to);
    if (!a || !b) continue;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const distance = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const trim = Math.min(68, distance / 3) / distance;
    path.setAttribute('d', `M ${a.x} ${a.y} L ${b.x - (b.x - a.x) * trim} ${b.y - (b.y - a.y) * trim}`);
    path.setAttribute('marker-end', 'url(#arrow)');
    path.classList.add('wire');
    if (active && ((active.from === from && active.to === to) || (active.from === to && active.to === from))) {
      path.classList.add('active');
    }
    $('edges').append(path);
  }
}

function render() {
  $('nodes').replaceChildren();
  for (const node of lab.nodes) {
    const [label, icon, color] = types[node.type];
    const stat = lastReport?.nodeStats?.[node.id];
    const button = el('button', '');
    button.type = 'button';
    button.className = 'node';
    button.classList.toggle('selected', node.id === (linkStart ?? selected));
    button.classList.toggle('offline', !node.up);
    button.classList.toggle('active', active?.to === node.id);

    if (stat && stat.cap > 0 && node.up) {
      if (stat.util > 100) button.classList.add('overloaded');
      else if (stat.util >= 75) button.classList.add('warm');
      else if (stat.rps > 0) button.classList.add('healthy-load');
    }

    button.setAttribute('aria-label', `${name(node)} · ${node.up ? 'Online' : 'Offline'}`);
    button.style.cssText = `left:${node.x}px;top:${node.y}px;--accent:${color}`;
    button.append(el('span', icon), el('strong', label), el('small', `#${node.id} · ${node.up ? 'Online' : 'Offline'}`));

    if (stat && stat.cap > 0 && node.up) {
      const pill = el('div', stat.util > 100 ? `${stat.util}% HOT` : `${stat.util}%`);
      pill.className = `load-pill ${stat.util > 100 ? 'bad' : stat.util >= 75 ? 'warn' : 'ok'}`;
      button.append(pill);
    }

    button.onclick = () => selectNode(node);
    button.onpointerdown = (event) => {
      if (!editable() || linkMode || event.button !== 0) return;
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
  renderEdges();
  inspect();
  for (const id of ['link', 'scenario', 'challenge', 'runLoad']) $(id).disabled = !editable();
  $('run').textContent = playing ? 'Pause' : iterator ? 'Resume' : 'Run Trace';
  $('step').disabled = playing;
}

function selectNode(node) {
  selected = node.id;
  if (linkMode && editable()) {
    if (linkStart === null) {
      linkStart = node.id;
      say(`Connect from ${name(node)} → click a target node.`);
    } else {
      if (linkStart === node.id) say('Pick a different target node.');
      else if (lab.edges.some(([a, b]) => a === linkStart && b === node.id)) say('That connection already exists.');
      else {
        lab.edges.push([linkStart, node.id]);
        say(`Connected ${name(get(linkStart))} → ${name(node)}.`);
      }
      linkStart = null;
    }
  }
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
  const [, , , desc, cap, cost] = types[node.type];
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

function renderScorecard(report) {
  const badge = $('verdictBadge');
  badge.textContent = report.passed ? 'PASSED' : 'FAILED';
  badge.className = `verdict ${report.passed ? 'pass' : 'fail'}`;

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

function buildRuleFallback(report) {
  if (report.passed) {
    return `PASSED — Your architecture absorbs ${report.targetRps.toLocaleString()} RPS at ${report.p95Ms} ms p95 with ${report.errorPct}% errors ($${report.totalCostUsd}/mo).\n\nNext challenge: click any Order API → Simulate Failure and re-run Load Test to prove your failover holds under pressure!`;
  }
  const bullets = report.issues.map((i, idx) => `${idx + 1}. ${i}`).join('\n');
  return `Detected ${report.issues.length} bottleneck(s):\n${bullets}\n\nTip: Drag missing components from the Component Palette, wire them using "Connect Nodes", and click ⚡ Run Load Test again.`;
}

async function runAiArchitect(report) {
  if (aiAbort) aiAbort.abort();
  aiAbort = new AbortController();

  const feedbackEl = $('aiFeedback');
  const metaEl = $('aiMeta');
  const ch = getChallenge();

  if (!ollamaState.online || !ollamaState.model) {
    metaEl.textContent = 'Instant Architecture Coach (Local Ollama offline — start Ollama to enable Qwen4 AI)';
    feedbackEl.textContent = buildRuleFallback(report);
    return;
  }

  metaEl.textContent = `Streaming Staff Engineer review from local Ollama (${ollamaState.model})...`;
  feedbackEl.textContent = buildRuleFallback(report) + '\n\n⏳ Waiting for Qwen4 deep review...';

  try {
    let started = false;
    await streamArchitectReview({
      model: ollamaState.model,
      challenge: ch,
      lab,
      report,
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
    feedbackEl.textContent = buildRuleFallback(report);
  }
}

function runLoadTest() {
  stop();
  const ch = getChallenge();
  const report = evaluateLoadTest(lab, ch);
  lastReport = report;
  renderScorecard(report);
  render();
  say(
    report.passed
      ? `🎉 PASSED ${ch.title}! (${report.p95Ms} ms p95 · ${report.errorPct}% errors)`
      : `⚠ FAILED ${ch.title}: ${report.overloaded.length} overloaded node(s), ${report.p95Ms} ms p95. Check AI Architect Feedback →`
  );
  runAiArchitect(report);
}

// Single-request packet tracer (kept intact)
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
  linkMode = false;
  linkStart = null;
  $('link').setAttribute('aria-pressed', 'false');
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
  if (aiAbort) aiAbort.abort();
  $('verdictBadge').textContent = 'NOT RUN';
  $('verdictBadge').className = 'verdict';
  $('mRps').textContent = '—';
  $('mLat').textContent = '—';
  $('mErr').textContent = '—';
  $('mCost').textContent = '—';
  $('checklist').replaceChildren();
  $('aiFeedback').textContent = '';
  $('aiMeta').textContent = 'Drag components, connect nodes, then click ⚡ Run Load Test to receive AI Architect feedback.';
}

// Event Wiring
$('challenge').onchange = () => {
  currentChallengeId = $('challenge').value;
  lab = createChallengeLab(currentChallengeId);
  selected = lab.nodes[1]?.id || 1;
  linkStart = null;
  resetScoreUi();
  renderChallengeMeta();
  stop();
  say(`Loaded challenge "${getChallenge().title}". Scale this starter topology to pass all SLA targets!`);
};

$('loadStarter').onclick = () => {
  lab = createChallengeLab(currentChallengeId);
  selected = lab.nodes[1]?.id || 1;
  linkStart = null;
  resetScoreUi();
  stop();
  say(`Reset to minimal starter topology for "${getChallenge().title}".`);
};

$('reset').onclick = () => {
  lab = createLab();
  selected = 3;
  linkStart = null;
  resetScoreUi();
  stop();
  say('Loaded full 8-node reference topology. Try running ⚡ Run Load Test!');
};

$('runLoad').onclick = runLoadTest;
$('askAi').onclick = () => {
  if (!lastReport) runLoadTest();
  else runAiArchitect(lastReport);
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
$('rotate').onclick = () => {
  angle = angle >= 20 ? -20 : angle + 10;
  camera();
};
$('link').onclick = () => {
  linkMode = !linkMode;
  linkStart = null;
  $('link').setAttribute('aria-pressed', linkMode);
  say(linkMode ? 'Connect Mode ON: click source node, then target node.' : 'Exited connect mode.');
  render();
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

// Apply optional URL context (?scenario=read|order|retry&hint=...)
const params = new URLSearchParams(window.location.search);
const presetScenario = params.get('scenario');
if (presetScenario && ['read', 'order', 'retry'].includes(presetScenario)) {
  $('scenario').value = presetScenario;
}
const presetHint = params.get('hint');
if (presetHint) say(presetHint);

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
renderChallengeMeta();
camera();
render();
