'use client';

import { useEffect, useRef, useState } from 'react';
import { readJsonStorage, readStorage, writeJsonStorage, writeStorage } from '@/lib/storage';
import { appendRuns, buildRun, compareRuns, sameRunInputs } from './runHistory.mjs';
import RunHistory from './RunHistoryPanel.jsx';
import { applyFixPlan } from './aiFixes.mjs';
import { FixChanges, ResultBadge } from './ResultDetails';
import { GROUPS, PROFILES, getComponentProfile } from './catalog';
import { NODE_WIDTH, NODE_HEIGHT, exportDiagram } from './exportDiagram';
import { simulateScenarios } from './traffic.mjs';
import TestSuite from './TestSuitePanel.jsx';
import { coverageReport, requiredCases } from './loadProfiles.mjs';
import { defaultSuitePreview, summarizeSuite, validateCase } from './testSuite.mjs';
import ArchitectureReview from './ArchitectureReview';
import './playground.css';

const LAYOUT_KEY = 'playground-layout-v1';
const DEFAULT_LAYOUT = { libraryOpen: true, rightWidth: 390 };
const DRAG_TYPE = 'application/x-code-to-scale-component';

const ROLE_COLORS = {
  Diagram: '#9ad4ff',
  Compute: '#6bc6ff',
  Networking: '#68e3d1',
  Data: '#beaaff',
  Integration: '#ffba79',
  Security: '#ffa2c0',
  Operations: '#9ce0aa',
};

const WIRE_COLORS = ['#6d8ba7', '#67d9ff', '#ffc171', '#ff8f98'];

function componentIcon(profile, color) {
  return <path d={profile.path} fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />;
}

function connectionPath(from, to, routing) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const horizontal = Math.abs(dx) / NODE_WIDTH >= Math.abs(dy) / NODE_HEIGHT;
  const xDirection = Math.sign(dx || 1);
  const yDirection = Math.sign(dy || 1);
  const gap = 5;
  // Leave room for the arrowhead and keep both ends tangent to their node's face.
  const x1 = from.x + NODE_WIDTH / 2 + (horizontal ? xDirection * (NODE_WIDTH / 2 + gap) : 0);
  const y1 = from.y + NODE_HEIGHT / 2 + (horizontal ? 0 : yDirection * (NODE_HEIGHT / 2 + gap));
  const x2 = to.x + NODE_WIDTH / 2 - (horizontal ? xDirection * (NODE_WIDTH / 2 + gap) : 0);
  const y2 = to.y + NODE_HEIGHT / 2 - (horizontal ? 0 : yDirection * (NODE_HEIGHT / 2 + gap));
  const middleX = (x1 + x2) / 2;
  const middleY = (y1 + y2) / 2;
  const bendX = Math.max(12, Math.min(96, Math.abs(x2 - x1) / 2));
  const bendY = Math.max(12, Math.min(96, Math.abs(y2 - y1) / 2));
  const curve = horizontal
    ? `M ${x1} ${y1} C ${x1 + xDirection * bendX} ${y1} ${x2 - xDirection * bendX} ${y2} ${x2} ${y2}`
    : `M ${x1} ${y1} C ${x1} ${y1 + yDirection * bendY} ${x2} ${y2 - yDirection * bendY} ${x2} ${y2}`;
  const forwardGap = horizontal ? (x2 - x1) * xDirection : (y2 - y1) * yDirection;
  const elbow = horizontal
    ? `M ${x1} ${y1} H ${middleX} V ${y2} H ${x2}`
    : `M ${x1} ${y1} V ${middleY} H ${x2} V ${y2}`;
  const useElbow = routing !== 'curve' && forwardGap > 0;
  return {
    path: useElbow ? elbow : curve, middleX, middleY,
    distance: useElbow ? Math.abs(x2 - x1) + Math.abs(y2 - y1) : Math.hypot(x2 - x1, y2 - y1),
  };
}

export default function Playground({ initialDiagram, onDiagramChange, projectControls }) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const diagramRef = useRef(diagram);
  const save = useRef(onDiagramChange);
  const past = useRef([]);
  const future = useRef([]);
  const [historyFlags, setHistoryFlags] = useState({ canUndo: false, canRedo: false });
  const [zoom, setZoom] = useState(1);
  const [multi, setMulti] = useState([]);
  const [panel, setPanel] = useState('Inspector');
  const [layout, setLayout] = useState(DEFAULT_LAYOUT);
  const [layoutReady, setLayoutReady] = useState(false);
  const layoutRef = useRef(null);
  const resize = useRef(null);
  const [fixSummary, setFixSummary] = useState(null);
  const [provider, setProvider] = useState('Generic');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [draftLink, setDraftLink] = useState(null);
  const [selection, setSelection] = useState(null);
  const [linkFrom, setLinkFrom] = useState(null);
  const [scenarios, setScenarios] = useState([]);
  const [activeRun, setActiveRun] = useState('baseline');
  const [testResults, setTestResults] = useState({});
  const [previewTest, setPreviewTest] = useState(null);
  const [runningPreview, setRunningPreview] = useState(null);
  const [reviewVersion, setReviewVersion] = useState(0);
  const [notice, setNotice] = useState('');
  const [format, setFormat] = useState('svg');
  const [exporting, setExporting] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = readStorage('theme', 'light');
    const isDark = saved === 'dark';
    setDark(isDark);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    writeStorage('theme', next ? 'dark' : 'light');
  }
  const svg = useRef(null);
  const viewport = useRef(null);
  const moving = useRef(null);
  const panning = useRef(null);
  const connecting = useRef(null);
  const { nodes, edges, frames = [], tests = [], runs = [], entry, rps, peakMultiplier, failureNode, requirements } = diagram;
  const latestRun = runs.at(-1);
  const priorRun = runs.find((run) => run.id === latestRun?.baselineId) || runs.at(-2);
  const historyComparison = new Map(latestRun ? compareRuns(priorRun, latestRun).map((row) => [row.id, row]) : []);
  const scenario = scenarios.find((item) => item.id === activeRun);
  const testPreview = runningPreview ? { ...runningPreview.outcome, status: 'running' } : previewTest ? testResults[previewTest] : null;
  const result = testPreview?.result ?? scenario?.result;
  const previewCase = runningPreview?.test || tests.find((test) => test.id === previewTest);
  const previewFault = testPreview?.previewPhase || previewCase;
  const simulatedOffline = new Set(previewFault?.fault === 'offline' && testPreview
    ? previewFault.affected : scenario?.failedNode && !testPreview ? [scenario.failedNode] : []);
  const suiteFails = Object.values(testResults).filter((test) => test.status === 'fail').length;
  const throttled = new Set(testPreview && previewFault?.fault === 'capacity' ? previewFault.affected : []);
  const effectiveCapacity = (node) => Number(node.capacity) * (throttled.has(node.id) ? previewFault.amount / 100 : 1);
  const selectedNode = nodes.find((node) => node.id === selection);
  const selectedFrame = frames.find((frame) => frame.id === selection);
  const selectedEdge = edges.find((edge) => edge.id === selection);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const frameBounds = frames.map((frame) => {
    const members = frame.members.map((id) => byId.get(id)).filter(Boolean);
    const x = Math.max(0, Math.min(...members.map((node) => node.x)) - 16);
    const y = Math.max(0, Math.min(...members.map((node) => node.y)) - 30);
    return { ...frame, x, y, w: Math.max(...members.map((node) => node.x)) + NODE_WIDTH + 16 - x,
      h: Math.max(...members.map((node) => node.y)) + NODE_HEIGHT + 16 - y };
  });
  const width = Math.max(1200, ...nodes.map((node) => node.x + NODE_WIDTH + 80));
  const height = Math.max(760, ...nodes.map((node) => node.y + NODE_HEIGHT + 80));
  const items = GROUPS[provider].items;
  const categories = [...new Set(items.map(([, key]) => PROFILES[key].category))];
  const term = query.toLowerCase().trim();
  const choices = items.filter(([label, key]) => (
    (category === 'All' || PROFILES[key].category === category)
    && `${label} ${PROFILES[key].role} ${PROFILES[key].category}`.toLowerCase().includes(term)
  ));
  const fixedIds = new Set(fixSummary?.changes.map((change) => change.id) ?? []);
  const selectedProfile = selectedNode && getComponentProfile(selectedNode.provider, selectedNode.service);

  useEffect(() => { save.current = onDiagramChange; }, [onDiagramChange]);
  useEffect(() => { save.current(diagram); }, [diagram]);

  useEffect(() => {
    const saved = readJsonStorage(LAYOUT_KEY, null);
    if (saved) setLayout({
      libraryOpen: saved.libraryOpen !== false,
      rightWidth: Number.isFinite(saved.rightWidth) ? Math.min(760, Math.max(280, saved.rightWidth)) : DEFAULT_LAYOUT.rightWidth,
    });
    setLayoutReady(true);
  }, []);
  useEffect(() => {
    if (layoutReady) writeJsonStorage(LAYOUT_KEY, layout);
  }, [layout, layoutReady]);

  function setRightWidth(width) {
    const maximum = Math.min(760, Math.round((layoutRef.current?.clientWidth || 1400) * .55));
    setLayout((previous) => ({ ...previous, rightWidth: Math.min(maximum, Math.max(280, Math.round(width))) }));
  }

  function startResize(event) {
    if (event.button !== 0) return;
    const panelWidth = event.currentTarget.parentElement.getBoundingClientRect().width;
    resize.current = { x: event.clientX, width: panelWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function update(change, affectsTraffic = true, undoable = true) {
    const current = diagramRef.current;
    if (undoable) {
      past.current = [...past.current.slice(-79), current];
      future.current = [];
      setHistoryFlags({ canUndo: past.current.length > 0, canRedo: false });
    }
    const next = change(current);
    diagramRef.current = next;
    setDiagram(next);
    if (affectsTraffic) {
      setScenarios([]);
      setFixSummary(null);
      setTestResults({});
      setPreviewTest(null);
      setRunningPreview(null);
      setReviewVersion((version) => version + 1);
    }
    setNotice('');
  }

  function restore(direction) {
    const source = direction === 'undo' ? past.current : future.current;
    const destination = direction === 'undo' ? future.current : past.current;
    const next = source.pop();
    if (!next) return;
    destination.push(diagramRef.current);
    setHistoryFlags({ canUndo: past.current.length > 0, canRedo: future.current.length > 0 });
    update((current) => ({ ...next, runs: current.runs }), true, false);
    setSelection(null);
    setMulti([]);
    setLinkFrom(null);
  }

  function updateTests(next, changedId) {
    update((draft) => ({ ...draft, tests: next }), false);
    if (changedId) {
      setTestResults((previous) => {
        const copy = { ...previous };
        delete copy[changedId];
        return copy;
      });
      if (previewTest === changedId) setPreviewTest(null);
      setReviewVersion((version) => version + 1);
    }
  }

  function configuredNodes(items = nodes) {
    return items.filter((node) => !node.annotation).map((node) => ({
      ...node, skipOffline: node.skipOffline ?? getComponentProfile(node.provider, node.service).role === 'Load balancer',
    }));
  }

  function recordRunAll(nextResults) {
    const current = diagramRef.current;
    const history = current.runs || [];
    const run = buildRun({
      history, kind: 'manual', tests: current.tests || [], results: nextResults,
      nodes: configuredNodes(current.nodes), edges: current.edges, entry: current.entry, id: crypto.randomUUID(),
    });
    const last = history.at(-1);
    if (last?.design === run.design) run.baselineId = last.baselineId;
    update((draft) => ({ ...draft, runs: appendRuns(history, run) }), false, false);
    setNotice(`Run #${run.sequence} saved to Run History.`);
  }

  const required = requiredCases(configuredNodes(), edges, entry, rps, peakMultiplier, failureNode);
  const coverage = coverageReport(required, tests, testResults, (item) => Boolean(validateCase(item, nodes)));

  function applyReviewFixes(plan) {
    if (coverage.missing.length || coverage.unrun.length) throw new Error('Run the required readiness checks before applying changes.');
    const current = diagramRef.current;
    const outcome = applyFixPlan({
      ...current, nodes: current.nodes.filter((node) => !node.annotation), tests: current.tests || [],
      baseline: current.rps, plan, makeId: () => crypto.randomUUID(), configure: configuredNodes,
    });
    const byId = new Map(outcome.nodes.map((node) => [node.id, node]));
    const history = current.runs || [];
    const context = { edges: current.edges, entry: current.entry };
    const baseline = buildRun({
      ...context, history, kind: 'before-fix', ...outcome.baseline,
      nodes: configuredNodes(current.nodes), id: crypto.randomUUID(),
    });
    const previous = history.at(-1);
    const before = sameRunInputs(previous, baseline) ? previous : baseline;
    const withBaseline = before === previous ? history : appendRuns(history, before);
    const after = buildRun({
      ...context, history: withBaseline, kind: 'after-fix', baselineId: before.id,
      tests: outcome.tests, results: outcome.results, nodes: configuredNodes(outcome.nodes),
      changes: outcome.summary.changes, id: crypto.randomUUID(),
    });
    update((draft) => ({ ...draft, nodes: draft.nodes.map((node) => byId.get(node.id) || node),
      tests: outcome.tests, runs: appendRuns(withBaseline, after) }));
    setNotice(`Runs #${before.sequence} and #${after.sequence} are available in Run History.`);
    setTestResults(outcome.results);
    setFixSummary(outcome.summary);
    const preview = defaultSuitePreview(outcome.tests, outcome.results, Math.round(current.rps * current.peakMultiplier));
    setPreviewTest(preview?.id ?? null);
    setPanel('Test Suite');
  }

  function locateFixedNode(id) {
    const node = byId.get(id);
    if (!node) return;
    selectNode(id);
    viewport.current.scrollTo({
      left: (node.x + NODE_WIDTH / 2) * zoom - viewport.current.clientWidth / 2,
      top: (node.y + NODE_HEIGHT / 2) * zoom - viewport.current.clientHeight / 2,
      behavior: 'instant',
    });
  }

  function point(event) {
    const rect = svg.current.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / zoom, y: (event.clientY - rect.top) / zoom };
  }

  function fit() {
    if (!nodes.length) return;
    const x = Math.max(0, Math.min(...nodes.map((node) => node.x)) - 64);
    const y = Math.max(0, Math.min(...nodes.map((node) => node.y)) - 64);
    const contentWidth = Math.max(...nodes.map((node) => node.x)) + NODE_WIDTH + 64 - x;
    const contentHeight = Math.max(...nodes.map((node) => node.y)) + NODE_HEIGHT + 64 - y;
    const next = Math.max(.05, Math.min(1.5, viewport.current.clientWidth / contentWidth, viewport.current.clientHeight / contentHeight));
    setZoom(next);
    requestAnimationFrame(() => viewport.current?.scrollTo(x * next, y * next));
  }

  function nextPosition() {
    const { scrollLeft, scrollTop, clientWidth } = viewport.current;
    const columns = Math.max(1, Math.floor(clientWidth / zoom / (NODE_WIDTH + 32)));
    const startX = Math.round(scrollLeft / zoom) + 24;
    const startY = Math.round(scrollTop / zoom) + 32;
    for (let index = 0; ; index++) {
      const x = startX + (index % columns) * (NODE_WIDTH + 32);
      const y = startY + Math.floor(index / columns) * (NODE_HEIGHT + 32);
      if (nodes.every((node) => Math.abs(node.x - x) >= NODE_WIDTH + 12 || Math.abs(node.y - y) >= NODE_HEIGHT + 12)) {
        return { x, y };
      }
    }
  }

  function addNote() {
    const id = crypto.randomUUID();
    const position = nextPosition();
    update((draft) => ({
      ...draft,
      nodes: [...draft.nodes, { id, name: 'Note', annotation: true, provider: 'Generic', service: 'Custom component',
        ...position, notes: '', capacity: '', latency: 0, online: true }],
    }), false);
    setMulti([]);
    setSelection(id);
    setPanel('Inspector');
  }

  function align(axis) {
    if (multi.length < 2) return;
    const position = Math.min(...nodes.filter((node) => multi.includes(node.id)).map((node) => node[axis]));
    update((draft) => ({
      ...draft, nodes: draft.nodes.map((node) => multi.includes(node.id) ? { ...node, [axis]: position } : node),
    }), false);
  }

  function groupNodes() {
    if (!multi.length) return;
    const id = crypto.randomUUID();
    update((draft) => ({ ...draft, frames: [...(draft.frames || []), { id, name: 'Group', kind: 'System', members: multi }] }), false);
    setMulti([]);
    setSelection(id);
    setPanel('Inspector');
  }

  function addComponent(group, label, position) {
    const id = crypto.randomUUID();
    const { x, y } = position ? {
      x: Math.max(12, Math.round(position.x - NODE_WIDTH / 2)),
      y: Math.max(12, Math.round(position.y - NODE_HEIGHT / 2)),
    } : nextPosition();
    const { capacity, latency } = getComponentProfile(group, label);
    const node = { id, provider: group, service: label, name: label === 'Custom component' ? '' : label,
      x, y, capacity, latency, online: true, notes: '' };
    update((draft) => ({ ...draft, entry: draft.entry || id, nodes: [...draft.nodes, node] }));
    setSelection(id);
    setMulti([]);
    setPanel('Inspector');
    setLinkFrom(null);
  }

  function drop(event) {
    event.preventDefault();
    const payload = event.dataTransfer.getData(DRAG_TYPE);
    if (!payload) return;
    try {
      const [group, label] = JSON.parse(payload);
      const item = Object.hasOwn(GROUPS, group) && GROUPS[group].items.find(([name]) => name === label);
      if (item) addComponent(group, item[0], point(event));
    } catch {
      setNotice('This component could not be added.');
    }
  }

  function connectNodes(from, to) {
    if (from === to || byId.get(from)?.annotation || byId.get(to)?.annotation) return;
    const existing = edges.find((edge) => edge.from === from && edge.to === to);
    if (existing) {
      setSelection(existing.id);
    } else {
      const edge = { id: crypto.randomUUID(), from, to, weight: 1, label: '' };
      update((draft) => ({ ...draft, edges: [...draft.edges, edge] }));
      setSelection(edge.id);
    }
    setPanel('Inspector');
    setLinkFrom(null);
  }

  function selectNode(id, extend = false) {
    if (!linkFrom) {
      setMulti((previous) => extend
        ? (previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id])
        : [id]);
    }
    setPanel('Inspector');
    setSelection(id);
    if (linkFrom) connectNodes(linkFrom, id);
  }

  function startConnection(event, node) {
    if (event.button !== 0) return;
    event.stopPropagation();
    connecting.current = { id: node.id, ...point(event) };
    setSelection(node.id);
    setLinkFrom(node.id);
    svg.current.setPointerCapture(event.pointerId);
  }

  function endPointer(event, cancelled = false) {
    moving.current = null;
    panning.current = null;
    const start = connecting.current;
    if (!start) return;
    connecting.current = null;
    setDraftLink(null);
    if (cancelled) {
      setLinkFrom(null);
      return;
    }
    const { x, y } = point(event);
    if (Math.hypot(x - start.x, y - start.y) < 6) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-component-id]');
    if (target && svg.current.contains(target) && target.dataset.componentId !== start.id) {
      connectNodes(start.id, target.dataset.componentId);
    } else {
      setLinkFrom(null);
    }
  }

  function startDrag(event, node) {
    if (event.button !== 0 || event.altKey) return;
    event.stopPropagation();
    selectNode(node.id, event.shiftKey);
    if (linkFrom || event.shiftKey) return;
    const start = point(event);
    moving.current = { id: node.id, x: start.x - node.x, y: start.y - node.y, changed: false };
    svg.current.setPointerCapture(event.pointerId);
  }

  function canvasPointerDown(event) {
    if (event.button === 1 || (event.button === 0 && event.altKey)) {
      event.preventDefault();
      const { scrollLeft, scrollTop } = viewport.current;
      panning.current = { x: event.clientX, y: event.clientY, scrollLeft, scrollTop };
      svg.current.setPointerCapture(event.pointerId);
      return;
    }
    setSelection(null);
    setMulti([]);
    setLinkFrom(null);
  }

  function moveNode(event) {
    if (panning.current) {
      const { x, y, scrollLeft, scrollTop } = panning.current;
      viewport.current.scrollTo(scrollLeft + x - event.clientX, scrollTop + y - event.clientY);
      return;
    }
    if (connecting.current) {
      setDraftLink({ id: connecting.current.id, ...point(event) });
      return;
    }
    const drag = moving.current;
    if (!drag) return;
    const { x, y } = point(event);
    const record = !drag.changed;
    drag.changed = true;
    update((draft) => ({
      ...draft,
      nodes: draft.nodes.map((node) => node.id === drag.id
        ? { ...node, x: Math.max(12, Math.round(x - drag.x)), y: Math.max(12, Math.round(y - drag.y)) }
        : node),
    }), false, record);
  }

  function editNode(patch, affectsTraffic) {
    if (affectsTraffic === false) setReviewVersion((version) => version + 1);
    update((draft) => ({
      ...draft, nodes: draft.nodes.map((node) => node.id === selection ? { ...node, ...patch } : node),
    }), affectsTraffic);
  }

  function editEdge(patch, affectsTraffic) {
    if (affectsTraffic === false) setReviewVersion((version) => version + 1);
    update((draft) => ({
      ...draft, edges: draft.edges.map((edge) => edge.id === selection ? { ...edge, ...patch } : edge),
    }), affectsTraffic);
  }

  function removeSelection() {
    update((draft) => ({
      ...draft,
      failureNode: draft.failureNode === selection ? '' : draft.failureNode,
      entry: draft.entry === selection ? '' : draft.entry,
      nodes: draft.nodes.filter((node) => node.id !== selection),
      tests: (draft.tests || []).map((test) => {
        const affected = test.affected.filter((id) => id !== selection);
        return affected.length === test.affected.length ? test : { ...test, affected };
      }),
      frames: (draft.frames || []).filter((frame) => frame.id !== selection)
        .map((frame) => ({ ...frame, members: frame.members.filter((member) => member !== selection) }))
        .filter((frame) => frame.members.length),
      edges: draft.edges.filter((edge) => ![edge.id, edge.from, edge.to].includes(selection)),
    }));
    setSelection(null);
    setMulti((previous) => previous.filter((id) => id !== selection));
    setLinkFrom(null);
  }

  async function download() {
    if (!nodes.length || exporting) return;
    setExporting(true);
    try {
      await exportDiagram(svg.current, nodes, format, frameBounds);
      setNotice(`${format.toUpperCase()} exported.`);
    } catch {
      setNotice('Could not export the diagram. Try another format.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="architecture-playground" onKeyDown={(event) => {
      if (event.key === 'Escape') { setSelection(null); setMulti([]); setLinkFrom(null); }
      if (!event.target.closest('input, textarea, select') && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        restore(event.shiftKey ? 'redo' : 'undo');
      }
    }}>
      <header className="pg-header">
        <div className="pg-title">
          <div className="pg-title-links">
            <a href="/">← Academy</a>
            <span>·</span>
            <a href="/lab/">Challenge Lab</a>
          </div>
          <h1>Architecture Playground</h1>
        </div>
        <div className="pg-actions">
          <label htmlFor="pg-format">Format</label>
          <select id="pg-format" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="svg">SVG</option><option value="png">PNG</option><option value="jpg">JPG</option>
          </select>
          <button className="pg-primary" disabled={!nodes.length || exporting} onClick={download}>Export diagram</button>
          <button
            type="button"
            className="pg-theme-btn"
            onClick={toggleTheme}
            aria-label="Toggle Light/Dark theme"
            title="Switch Light / Dark mode"
          >
            {dark ? '☀' : '☾'}
          </button>
        </div>
      </header>

      {projectControls}
      <main ref={layoutRef} className="pg-layout" data-library-open={layout.libraryOpen} style={{ '--pg-right-width': `${layout.rightWidth}px` }}>
        <aside id="pg-library" className="pg-panel pg-library" aria-label="Component library" hidden={!layout.libraryOpen}>
          <h2>Components</h2>
          <div className="pg-providers" role="group" aria-label="Cloud provider">
            {Object.keys(GROUPS).map((group) => (
              <button key={group} aria-pressed={provider === group} onClick={() => { setProvider(group); setCategory('All'); }}>{group}</button>
            ))}
          </div>
          <input type="search" aria-label="Search components" placeholder="Search components" value={query} onChange={(event) => setQuery(event.target.value)} />
          <label className="pg-category">Category
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {['All', ...categories].map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <div className="pg-choices">
            {choices.map(([label, key]) => {
              const profile = PROFILES[key];
              return (
                <button key={label} draggable title={profile.description} onDragStart={(event) => {
                  event.dataTransfer.setData(DRAG_TYPE, JSON.stringify([provider, label]));
                  event.dataTransfer.effectAllowed = 'copy';
                }} onClick={() => addComponent(provider, label)}>
                  <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">{componentIcon(profile, ROLE_COLORS[profile.category])}</svg>
                  <span><strong>{label}</strong><small>{profile.role}{profile.capacity ? ` · ${profile.capacity.toLocaleString()} RPS` : ''}</small></span>
                </button>
              );
            })}
            {choices.length === 0 && <p>No matching components.</p>}
          </div>
        </aside>

        <section className="pg-board" aria-label="Architecture diagram">
          <div className="pg-board-bar">
            <span>{linkFrom ? 'Choose the destination component.' : 'Drag components to add. Drag the selected node’s arrow to connect.'}</span>
            <span className="pg-actions">
              {previewCase && testPreview ? <>Showing: {previewCase.title}{testPreview.previewPhase ? ` · ${testPreview.previewPhase.title}` : ''} <ResultBadge status={testPreview.status} />
                {suiteFails > 0 && <ResultBadge status="fail">{suiteFails} FAILED IN SUITE</ResultBadge>}</>
                : <>{nodes.length} components · {edges.length} connections</>}
              {fixSummary && <button onClick={() => setPanel('Test Suite')}>View applied changes</button>}
            </span>
          </div>
          <div className="pg-board-bar pg-editor-tools">
            <button aria-expanded={layout.libraryOpen} aria-controls="pg-library"
              onClick={() => setLayout((previous) => ({ ...previous, libraryOpen: !previous.libraryOpen }))}>
              {layout.libraryOpen ? 'Hide components' : 'Show components'}
            </button>
            <button disabled={!historyFlags.canUndo} onClick={() => restore('undo')}>Undo</button>
            <button disabled={!historyFlags.canRedo} onClick={() => restore('redo')}>Redo</button>
            <button onClick={() => setZoom(Math.max(.1, zoom - .15))} aria-label="Zoom out">−</button>
            <button onClick={() => setZoom(1)} aria-label="Reset zoom">{Math.round(zoom * 100)}%</button>
            <button onClick={() => setZoom(Math.min(2, zoom + .15))} aria-label="Zoom in">+</button>
            <button disabled={!nodes.length} onClick={fit}>Fit</button>
            <button onClick={addNote}>Add note</button>
            <button disabled={multi.length < 2} onClick={() => align('x')}>Align left</button>
            <button disabled={multi.length < 2} onClick={() => align('y')}>Align top</button>
            <button disabled={!multi.length} onClick={groupNodes}>Create frame</button>
            <span>Shift-click to select · Alt-drag to pan</span>
          </div>
          <div ref={viewport} className="pg-viewport">
            {!nodes.length && <p className="pg-empty">Start with a component from the library.</p>}
            <svg ref={svg} xmlns="http://www.w3.org/2000/svg" width={width * zoom} height={height * zoom} viewBox={`0 0 ${width} ${height}`}
              onPointerDown={canvasPointerDown} onPointerMove={moveNode}
              onPointerUp={endPointer} onLostPointerCapture={(event) => endPointer(event, true)}
              onDragOver={(event) => { if (event.dataTransfer.types.includes(DRAG_TYPE)) event.preventDefault(); }}
              onDrop={drop} aria-label="System components and connections" fontFamily="var(--font-sans)">
              <defs>
                {WIRE_COLORS.map((color, index) => (
                  <marker key={color} id={`pg-arrow-${index}`} viewBox="0 0 9 10" markerUnits="userSpaceOnUse" markerWidth="6.5" markerHeight="7.2" refX="8" refY="5" orient="auto">
                    <path d="M1 1.5 8 5 1 8.5" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </marker>
                ))}
                <filter id="pg-packet-glow" x="-100%" y="-100%" width="300%" height="300%">
                  <feGaussianBlur stdDeviation="2" />
                </filter>
                <pattern id="pg-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M24 0H0V24" fill="none" stroke="var(--pg-grid-line, rgba(106,17,203,0.1))" strokeWidth="0.75" />
                </pattern>
              </defs>
              <rect data-editor-only="" width={width} height={height} fill="url(#pg-grid)" />
              {frameBounds.map(({ id, kind, name, x, y, w, h }) => (
                <g key={id}>
                  <rect x={x} y={y} width={w} height={h} rx="10" fill="#182a417a" stroke={selection === id ? '#67d9ff' : '#587799'}
                    strokeDasharray="6 4" pointerEvents="none" />
                  <text x={x + 12} y={y + 18} fill="#b3d3ed" fontSize="11" role="button" tabIndex="0" aria-label={`Frame ${name}`}
                    onPointerDown={(event) => { event.stopPropagation(); setSelection(id); setPanel('Inspector'); }}
                    onKeyDown={(event) => { if (event.key === 'Enter') { setSelection(id); setPanel('Inspector'); } }}>
                    {kind} · {name}
                  </text>
                </g>
              ))}
              {edges.map((edge) => {
                const { path, middleX, middleY, distance } = connectionPath(byId.get(edge.from), byId.get(edge.to), edge.routing);
                const flow = result?.edgeFlows?.[edge.id] ?? 0;
                const stat = flow > 0 ? result.stats[edge.to] : null;
                const targetCapacity = effectiveCapacity(byId.get(edge.to));
                const state = stat?.rejected ? 3 : stat?.load && targetCapacity > 0 && stat.load / targetCapacity >= .75
                  ? 2 : edge.id === selection || stat?.load ? 1 : 0;
                const color = WIRE_COLORS[state];
                const duration = Math.max(0.95, Math.min(3, distance / 145));
                const packetCount = distance >= 150 ? 2 : 1;
                return (
                  <g key={edge.id} tabIndex="0" role="button" aria-label={edge.label || 'Select connection'}
                    onPointerDown={(event) => { event.stopPropagation(); setSelection(edge.id); setPanel('Inspector'); setLinkFrom(null); }}
                    onKeyDown={(event) => { if (event.key === 'Enter') setSelection(edge.id); }}>
                    <path d={path} fill="none" stroke={color} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" markerEnd={`url(#pg-arrow-${state})`} />
                    <path data-editor-only="" d={path} fill="none" stroke="transparent" strokeWidth="16" />
                    {flow > 0 && Array.from({ length: packetCount }, (_, index) => (
                      <g key={index} data-editor-only="" className="pg-packet" pointerEvents="none" aria-hidden="true">
                        <circle r="5" fill={color} filter="url(#pg-packet-glow)" opacity=".8" />
                        <circle r="2.7" fill={color} />
                        <animateMotion path={path} dur={`${duration}s`} begin={`${-(index * duration) / packetCount}s`} repeatCount="indefinite" />
                      </g>
                    ))}
                    {edge.label && <text x={middleX} y={middleY - 8} fill="#cfdeed" textAnchor="middle" fontSize="11">{edge.label.slice(0, 36)}</text>}
                  </g>
                );
              })}
              {draftLink && byId.has(draftLink.id) && (
                <path data-editor-only="" d={`M ${byId.get(draftLink.id).x + NODE_WIDTH} ${byId.get(draftLink.id).y + NODE_HEIGHT / 2} L ${draftLink.x} ${draftLink.y}`}
                  fill="none" stroke="#67d9ff" strokeWidth="2" strokeDasharray="5 4" pointerEvents="none" />
              )}
              {nodes.map((node) => {
                if (node.annotation) {
                  return <g key={node.id} transform={`translate(${node.x} ${node.y})`} tabIndex="0" role="button"
                    data-component-id={node.id} aria-label={node.name || 'Note'} onPointerDown={(event) => startDrag(event, node)}
                    onKeyDown={(event) => { if (event.key === 'Enter') selectNode(node.id, event.shiftKey); }}>
                    <rect width={NODE_WIDTH} height={NODE_HEIGHT} rx="8" fill="#352d20" stroke={multi.includes(node.id) ? '#ffe4a6' : '#927948'} />
                    <text x="12" y="23" fill="#ffe4a6" fontSize="13" fontWeight="700">{node.name.slice(0, 22)}</text>
                    <text x="12" y="42" fill="#f3e6c7" fontSize="10">{node.notes.slice(0, 27)}</text>
                    <text x="12" y="56" fill="#f3e6c7" fontSize="10">{node.notes.slice(27, 52)}{node.notes.length > 52 ? '…' : ''}</text>
                  </g>;
                }
                const profile = getComponentProfile(node.provider, node.service);
                const roleColor = ROLE_COLORS[profile.category];
                const providerColor = GROUPS[node.provider].color;
                const stat = result?.stats?.[node.id];
                const capacity = effectiveCapacity(node);
                const usage = stat && capacity > 0 ? Math.round(stat.load / capacity * 100) : null;
                const metric = usage !== null ? `${usage}% utilization` : stat ? `${Math.round(stat.load).toLocaleString()} RPS` : '';
                const online = node.online && !simulatedOffline.has(node.id);
                const state = !online || stat?.rejected ? '#ff8f98' : usage >= 75 ? '#ffc171' : stat ? '#97e6aa' : roleColor;
                return (
                  <g key={node.id} transform={`translate(${node.x} ${node.y})`} tabIndex="0" role="button" data-component-id={node.id}
                    aria-label={node.name || 'Unnamed component'} onPointerDown={(event) => startDrag(event, node)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectNode(node.id, event.shiftKey); } }}>
                    <title>{node.name || 'Unnamed'} · {node.service}{node.notes ? ` · ${node.notes}` : ''}</title>
                    <rect width={NODE_WIDTH} height={NODE_HEIGHT} rx="9" fill={online ? '#18263b' : '#342231'} stroke={state} strokeWidth={multi.includes(node.id) || node.id === selection ? '2.5' : '1.4'} />
                    <svg x="10" y="13" width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">{componentIcon(profile, roleColor)}</svg>
                    <text x="48" y="19" fill={providerColor} fontSize="9" fontWeight="700">{node.provider.toUpperCase()}</text>
                    <text x="48" y="37" fill="#f1f6fc" fontSize="13" fontWeight="700">{(node.name || 'Unnamed').slice(0, 21)}</text>
                    <text x="12" y="57" fill={state} fontSize="10">
                      {online ? (metric || (node.id === entry ? 'Entry · Online' : profile.role)) : 'Offline'}
                    </text>
                    {fixedIds.has(node.id) && <g data-editor-only="" pointerEvents="none">
                      <rect x={NODE_WIDTH - 29} y="-7" rx="5" width="35" height="16" fill="#347767" stroke="#98e6c9" />
                      <text x={NODE_WIDTH - 11.5} y="4" fill="#fff" textAnchor="middle" fontSize="9" fontWeight="700">EDIT</text>
                    </g>}
                    {node.id === selection && (
                      <g data-editor-only="" className="pg-port" onPointerDown={(event) => startConnection(event, node)}>
                        <circle cx={NODE_WIDTH} cy={34} r="10" fill="#67d9ff" stroke="#162136" strokeWidth="2" />
                        <path d={`M${NODE_WIDTH - 4} 34h7m-3-3 3 3-3 3`} fill="none" stroke="#132033" strokeWidth="1.5" pointerEvents="none" />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <aside className="pg-panel pg-settings" aria-label="Diagram settings">
          <button type="button" className="pg-resize" role="separator" aria-label="Resize right panel"
            aria-orientation="vertical" aria-valuemin={280} aria-valuemax={760} aria-valuenow={layout.rightWidth}
            title="Drag to resize. Double-click to reset."
            onPointerDown={startResize}
            onPointerMove={(event) => {
              const drag = resize.current;
              if (drag) setRightWidth(drag.width + drag.x - event.clientX);
            }}
            onLostPointerCapture={() => { resize.current = null; }}
            onDoubleClick={() => setRightWidth(DEFAULT_LAYOUT.rightWidth)}
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
              event.preventDefault();
              setRightWidth(event.key === 'Home' ? DEFAULT_LAYOUT.rightWidth : layout.rightWidth + (event.key === 'ArrowLeft' ? 24 : -24));
            }} />
          <div className="pg-settings-scroll">
          <div className="pg-actions" role="group" aria-label="Workspace panel">
            {['Inspector', 'Simulation', 'Test Suite', 'Review'].map((item) => <button key={item} aria-pressed={panel === item} onClick={() => setPanel(item)}>{item}</button>)}
          </div>
          <div hidden={panel !== 'Inspector'}>
          {!selection && <p>Select a component, connection or frame.</p>}
          {selectedFrame && <section>
            <h2>Frame</h2>
            <label>Frame name<input maxLength={80} value={selectedFrame.name} onChange={(event) => {
              const name = event.target.value;
              update((draft) => ({ ...draft, frames: draft.frames.map((frame) => frame.id === selection ? { ...frame, name } : frame) }), false);
            }} /></label>
            <label>Frame type<select value={selectedFrame.kind} onChange={(event) => {
              const kind = event.target.value;
              update((draft) => ({ ...draft, frames: draft.frames.map((frame) => frame.id === selection ? { ...frame, kind } : frame) }), false);
            }}>{['System', 'Team', 'Environment', 'Network'].map((kind) => <option key={kind}>{kind}</option>)}</select></label>
            <p>{selectedFrame.members.length} items</p>
            <button className="pg-danger" onClick={removeSelection}>Remove frame</button>
          </section>}
          {selectedNode && <section>
            <h2>{selectedNode.annotation ? 'Note' : 'Component'}</h2>
            {fixedIds.has(selectedNode.id) && <FixChanges changes={fixSummary.changes.filter((change) => change.id === selectedNode.id)} name={() => selectedNode.name} />}
            {!selectedNode.annotation && <>
            <p className="pg-service">{selectedNode.provider} · {selectedNode.service}</p>
            <p>{selectedProfile.description}</p>
            </>}
            <label>Name<input value={selectedNode.name} maxLength={80} placeholder="Unnamed" onChange={(event) => editNode({ name: event.target.value }, false)} /></label>
            <label>Notes<textarea rows="2" maxLength={240} value={selectedNode.notes ?? ''} placeholder="Role, configuration or assumptions" onChange={(event) => editNode({ notes: event.target.value }, false)} /></label>
            {!selectedNode.annotation && <>
            <label>Capacity (RPS)<input type="number" min="0" value={selectedNode.capacity} placeholder="Unlimited" onChange={(event) => editNode({ capacity: event.target.value === '' ? '' : Math.max(0, Number(event.target.value)) })} /></label>
            <label>Latency (ms)<input type="number" min="0" value={selectedNode.latency} onChange={(event) => editNode({ latency: Math.max(0, Number(event.target.value)) })} /></label>
            <label className="pg-checkbox"><input type="checkbox" checked={selectedNode.online} onChange={(event) => editNode({ online: event.target.checked })} /> Online</label>
            <label className="pg-checkbox"><input type="checkbox" checked={selectedNode.skipOffline ?? selectedProfile.role === 'Load balancer'} onChange={(event) => editNode({ skipOffline: event.target.checked })} /> Skip offline next hops</label>
            {result?.stats?.[selectedNode.id] && <p>Incoming: {Math.round(result.stats[selectedNode.id].load)} RPS · Dropped: {Math.round(result.stats[selectedNode.id].rejected)} RPS</p>}
            </>}
            <div className="pg-actions">
              {!selectedNode.annotation && <button onClick={() => setLinkFrom(selectedNode.id)}>Connect to…</button>}
              <button className="pg-danger" onClick={removeSelection}>Delete</button>
            </div>
          </section>}

          {selectedEdge && <section>
            <h2>Connection</h2>
            <label>Routing<select value={selectedEdge.routing ?? 'elbow'} onChange={(event) => editEdge({ routing: event.target.value }, false)}>
              <option value="elbow">Elbow</option>
              <option value="curve">Curve</option>
            </select></label>
            <label>Label<input maxLength={80} value={selectedEdge.label} onChange={(event) => editEdge({ label: event.target.value }, false)} /></label>
            <label>Standby connection<input type="checkbox" checked={selectedEdge.standby === true} onChange={(event) => editEdge({ standby: event.target.checked })} /></label>
            <label>Traffic weight<input type="number" min="1" value={selectedEdge.weight} onChange={(event) => editEdge({ weight: Math.max(1, Number(event.target.value)) })} /></label>
            <label>Network latency (ms)<input type="number" min="0" value={selectedEdge.latency ?? 0} onChange={(event) => editEdge({ latency: Math.max(0, Number(event.target.value)) })} /></label>
            <button className="pg-danger" onClick={removeSelection}>Delete connection</button>
          </section>}

          </div>
          <section hidden={panel !== 'Simulation'}>
            <h2>Traffic simulation</h2>
            <label>Entry component<select value={entry} onChange={(event) => update((draft) => ({ ...draft, entry: event.target.value }))}>
              <option value="">Choose component</option>
              {nodes.filter((node) => !node.annotation).map((node) => <option key={node.id} value={node.id}>{node.name || 'Unnamed'} · {node.provider}</option>)}
            </select></label>
            <label>Incoming load (RPS)<input type="number" min="1" value={rps} onChange={(event) => update((draft) => ({ ...draft, rps: Math.max(1, Number(event.target.value)) }))} /></label>
            <label>Peak multiplier<input type="number" min="1" max="100" step="0.1" value={peakMultiplier}
              onChange={(event) => update((draft) => ({ ...draft, peakMultiplier: Math.min(100, Math.max(1, Number(event.target.value))) }))} /></label>
            <label>Failure at peak<select value={failureNode} onChange={(event) => update((draft) => ({ ...draft, failureNode: event.target.value }))}>
              <option value="">No additional failure</option>
              {nodes.filter((node) => !node.annotation).map((node) => <option key={node.id} value={node.id}>{node.name || 'Unnamed'}</option>)}
            </select></label>
            <button className="pg-primary" disabled={!entry} onClick={() => {
              setScenarios(simulateScenarios(configuredNodes(), edges, entry, rps, peakMultiplier, failureNode));
              setPreviewTest(null);
              setActiveRun('baseline');
              setReviewVersion((version) => version + 1);
            }}>Run simulation</button>
            <p>RPS and path latency are estimates from the capacities, routing weights and delays entered here.</p>
            {scenarios.length > 0 && <div className="pg-actions" role="group" aria-label="Simulation scenarios">
              {scenarios.map((item) => (
                <button key={item.id} aria-pressed={activeRun === item.id} onClick={() => { setPreviewTest(null); setActiveRun(item.id); }}>
                  {item.title} · {item.input.toLocaleString()} RPS
                </button>
              ))}
            </div>}
            {result && <div className="pg-result" role="status">
              {result.error || <>
                <strong>{Math.round(result.delivered).toLocaleString()} RPS delivered</strong>
                <span>{Math.round(result.dropped).toLocaleString()} RPS dropped</span>
                <span>Longest delivered path: {result.delivered ? `${Number(result.maxPathMs.toFixed(1))} ms` : '—'}</span>
              </>}
            </div>}
          </section>
          <div hidden={panel !== 'Test Suite'}>
            {fixSummary && <div className="pg-result" role="status">
              <strong>AI fixes applied and tested</strong>
              <span>{fixSummary.compared} comparable cases: {fixSummary.before} passed before, {fixSummary.after} passed after.</span>
              <span>{fixSummary.added} verification tests added ({fixSummary.aiAdded} from AI).</span>
              <div className="pg-actions">
                <ResultBadge status="fixed">{fixSummary.fixed.length} FIXED</ResultBadge>
                <ResultBadge status="regressed">{fixSummary.regressions.length} REGRESSIONS</ResultBadge>
              </div>
              {fixSummary.regressions.length > 0 && <span>{fixSummary.regressions.join(', ')}</span>}
              <details>
                <summary>{fixSummary.changes.length} applied component changes</summary>
                <FixChanges changes={fixSummary.changes} name={(id) => byId.get(id)?.name || 'Unnamed'} onLocate={locateFixedNode} />
              </details>
            </div>}
            <TestSuite nodes={configuredNodes()} edges={edges} entry={entry} baseline={rps} peakMultiplier={peakMultiplier}
              failureNode={failureNode} requirements={requirements} tests={tests} results={testResults} coverage={coverage} required={required} historyComparison={historyComparison}
              runHistory={<RunHistory runs={runs} />}
              onChange={updateTests} onResults={(next, complete) => {
                if (complete) recordRunAll(next);
                setTestResults(next);
                setReviewVersion((version) => version + 1);
              }} onPreview={(test) => setPreviewTest(test.id)} onRunningPreview={setRunningPreview} onReview={() => setPanel('Review')} />
          </div>
          <div hidden={panel !== 'Review'}>
            <label>Requirements<textarea rows="3" maxLength={1500} value={requirements}
              placeholder="Concurrent users, latency goals, delivery guarantees…"
              onChange={(event) => {
                const value = event.target.value;
                update((draft) => ({ ...draft, requirements: value }), false);
                setReviewVersion((version) => version + 1);
              }} /></label>
          <ArchitectureReview key={reviewVersion} nodes={nodes} edges={edges} frames={frames} entry={entry} requirements={requirements} scenarios={scenarios}
            suiteSummary={summarizeSuite(tests, testResults)} coverage={coverage} tests={tests} onApplyFixes={applyReviewFixes} onOpenTests={() => setPanel('Test Suite')} />
          </div>
          <p className="pg-save" role="status">{notice || 'Draft saved in this browser'}</p>
          </div>
        </aside>
      </main>
    </div>
  );
}
