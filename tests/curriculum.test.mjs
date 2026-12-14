import test from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, LESSONS } from '../src/data/curriculum.js';
import { DEEP_DIVES } from '../src/data/deepDives.js';

test('all DEEP_DIVES entries reference valid lesson IDs and have required fields', () => {
  const validIds = new Set(LESSONS.map((l) => l.id));
  const keys = Object.keys(DEEP_DIVES);
  assert.ok(keys.length >= 20, `Expected >= 20 deep dives, got ${keys.length}`);
  for (const id of keys) {
    assert.ok(validIds.has(id), `DEEP_DIVES key "${id}" does not match any lesson id`);
    const dd = DEEP_DIVES[id];
    assert.ok(dd.overview && dd.pros?.length && dd.cons?.length, `Incomplete deep dive for ${id}`);
  }
});

test('curriculum defines all 20 Code to Scale modules and comprehensive lessons', () => {
  assert.equal(MODULES.length, 20);
  assert.ok(LESSONS.length >= 150, `Expected at least 150 lessons, got ${LESSONS.length}`);
  for (let m = 0; m < MODULES.length; m++) {
    const count = LESSONS.filter((l) => l.moduleIndex === m).length;
    assert.ok(count >= 2, `Module ${m} (${MODULES[m].title}) should have >= 2 lessons, got ${count}`);
  }
});

test('all lesson IDs are unique and reference valid modules', () => {
  const seen = new Set();
  for (const lesson of LESSONS) {
    assert.ok(lesson.id && typeof lesson.id === 'string', 'Lesson must have string id');
    assert.ok(!seen.has(lesson.id), `Duplicate lesson id: ${lesson.id}`);
    seen.add(lesson.id);
    assert.ok(
      lesson.moduleIndex >= 0 && lesson.moduleIndex < MODULES.length,
      `Lesson ${lesson.id} has invalid moduleIndex ${lesson.moduleIndex}`
    );
  }
});

test('every lesson step has valid isometric nodes and edges', () => {
  for (const lesson of LESSONS) {
    assert.ok(lesson.steps.length >= 1, `Lesson ${lesson.id} must have >= 1 step`);
    for (const [sIdx, step] of lesson.steps.entries()) {
      const nodeIds = new Set(step.nodes.map((n) => n.id));
      assert.equal(nodeIds.size, step.nodes.length, `Duplicate node IDs in ${lesson.id} step ${sIdx}`);
      for (const edge of step.edges) {
        assert.ok(
          nodeIds.has(edge.from) && nodeIds.has(edge.to),
          `Broken edge ${edge.from}->${edge.to} in ${lesson.id} step ${sIdx}`
        );
      }
    }
  }
});

test('every lesson quiz answer index is within options bounds', () => {
  for (const lesson of LESSONS) {
    for (const q of lesson.quiz || []) {
      assert.ok(Array.isArray(q.options) && q.options.length >= 2);
      assert.ok(
        Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length,
        `Invalid quiz answer index in ${lesson.id}`
      );
    }
  }
});

import { STUDY_TRACKS, filterLessonsByTrack } from '../src/data/tracks.js';
import { CASE_STUDIES } from '../src/data/caseStudies.js';

test('all STUDY_TRACKS filter cleanly and reference valid lesson IDs', () => {
  const validIds = new Set(LESSONS.map((l) => l.id));
  for (const track of STUDY_TRACKS) {
    if (track.lessonIds) {
      for (const id of track.lessonIds) {
        assert.ok(validIds.has(id), `Track ${track.id} references unknown lesson ${id}`);
      }
    }
    const filtered = filterLessonsByTrack(LESSONS, track.id);
    assert.ok(filtered.length > 0, `Track ${track.id} returned 0 lessons`);
  }
});

test('all 6 CASE_STUDIES have valid isometric diagrams and requirements', () => {
  assert.equal(CASE_STUDIES.length, 6);
  for (const study of CASE_STUDIES) {
    assert.ok(study.requirements.functional.length >= 2);
    assert.ok(study.steps.length >= 1);
    for (const step of study.steps) {
      const ids = new Set(step.nodes.map((n) => n.id));
      for (const edge of step.edges) {
        assert.ok(ids.has(edge.from) && ids.has(edge.to), `Broken edge in case study ${study.id}`);
      }
    }
  }
});


import { COURSES } from '../src/data/courses.js';
import { MODULE_VIDEOS } from '../src/data/videos.js';
import { COMPARISON_TABLES } from '../src/data/cheatsheets.js';

test('all 5 Academy COURSES have valid metadata, modules, and relatedLessonIds', () => {
  assert.equal(COURSES.length, 5);
  const validIds = new Set(LESSONS.map((l) => l.id));
  for (const c of COURSES) {
    assert.ok(c.id && c.title && c.href, `Invalid course ${c.id}`);
    assert.ok(c.modules.length >= 4, `Course ${c.id} should have >= 4 modules`);
    for (const lid of c.relatedLessonIds || []) {
      assert.ok(validIds.has(lid), `Course ${c.id} references unknown lesson ${lid}`);
    }
  }
});

test('MODULE_VIDEOS entries reference valid modules and valid 11-char YouTube IDs', () => {
  const entries = Object.entries(MODULE_VIDEOS);
  assert.ok(entries.length >= 8, `Expected >= 8 module videos, got ${entries.length}`);
  for (const [modKey, video] of entries) {
    const idx = Number(modKey);
    assert.ok(Number.isInteger(idx) && idx >= 0 && idx < MODULES.length, `Invalid module index ${modKey}`);
    assert.match(video.id, /^[A-Za-z0-9_-]{11}$/, `Invalid YouTube ID "${video.id}" for module ${modKey}`);
    assert.ok(video.duration && video.title, `Missing duration/title for module ${modKey}`);
  }
});

test('COMPARISON_TABLES have uniform column counts and non-empty cells', () => {
  assert.ok(COMPARISON_TABLES.length >= 4);
  for (const table of COMPARISON_TABLES) {
    assert.ok(table.title && table.cols.length >= 2, `Invalid table ${table.title}`);
    assert.ok(table.rows.length >= 3, `Table ${table.title} should have >= 3 rows`);
    for (const [rIdx, row] of table.rows.entries()) {
      assert.equal(row.length, table.cols.length, `Row ${rIdx} mismatch in table "${table.title}"`);
      for (const cell of row) {
        assert.ok(typeof cell === 'string' && cell.trim().length > 0, `Empty cell in "${table.title}" row ${rIdx}`);
      }
    }
  }
});

test('every lesson has non-empty title, subtitle, and valid node coordinates', () => {
  for (const lesson of LESSONS) {
    assert.ok(lesson.title?.trim(), `Lesson ${lesson.id} missing title`);
    assert.ok(lesson.subtitle?.trim(), `Lesson ${lesson.id} missing subtitle`);
    for (const [sIdx, step] of lesson.steps.entries()) {
      assert.ok(step.title?.trim(), `Lesson ${lesson.id} step ${sIdx} missing title`);
      for (const node of step.nodes) {
        assert.ok(node.id && node.label, `Node missing id/label in ${lesson.id} step ${sIdx}`);
        assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y), `Invalid coords for node ${node.id} in ${lesson.id}`);
      }
    }
  }
});

test('all 6 CASE_STUDIES include 3 architectural phases and non-functional SLAs', () => {
  for (const study of CASE_STUDIES) {
    assert.equal(study.steps.length, 3, `Case study ${study.id} should have 3 progressive phases`);
    assert.ok(study.requirements.nonFunctional.length >= 2, `Case study ${study.id} missing nonFunctional SLAs`);
  }
});
