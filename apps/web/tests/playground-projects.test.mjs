import test from 'node:test';
import assert from 'node:assert/strict';
import { chatExample, encodeProject, INITIAL_DIAGRAM, normalizeDiagram, parseProject } from '../src/components/playground/projects.mjs';

const project = (diagram) => ({ id: 'project', name: 'System', views: [
  { id: 'architecture', name: 'Architecture', diagram },
  { id: 'production', name: 'Production', diagram: INITIAL_DIAGRAM },
] });

test('versioned project round-trip preserves multiple diagrams, frames, settings and notes', () => {
  const diagram = chatExample();
  diagram.nodes.push({ id: 'note', provider: 'Generic', name: 'Assumptions', annotation: true, notes: 'Validate with a benchmark', x: 10, y: 10 });
  let next = 0;
  const value = parseProject(encodeProject(project(diagram)), () => `new-${++next}`);
  assert.equal(value.id, 'new-1');
  assert.deepEqual(value.views.map((view) => [view.id, view.name]), [['new-2', 'Architecture'], ['new-3', 'Production']]);
  assert.deepEqual(value.views[0].diagram, normalizeDiagram(diagram));
  assert.equal(value.views[1].diagram.nodes.length, 0);
});

test('invalid link and unsupported import version are rejected', () => {
  const diagram = chatExample();
  diagram.edges[0].to = 'missing';
  assert.throws(() => normalizeDiagram(diagram), /endpoint/);
  const data = JSON.parse(encodeProject(project(INITIAL_DIAGRAM)));
  data.version = 99;
  assert.throws(() => parseProject(JSON.stringify(data), () => 'unused'), /version 1/);
});

test('older drafts without frames or notes retain the existing traffic inputs', () => {
  const legacy = chatExample();
  delete legacy.frames;
  delete legacy.nodes[0].notes;
  const normalized = normalizeDiagram(legacy);
  assert.equal(normalized.rps, 2000);
  assert.equal(normalized.entry, 'users');
  assert.deepEqual(normalized.frames, []);
  assert.equal(normalized.nodes[0].notes, '');
});
