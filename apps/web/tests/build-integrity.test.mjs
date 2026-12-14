import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { LESSONS } from '../src/data/curriculum.js';
import { COURSES } from '../src/data/courses.js';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'out');

function walkFiles(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (!exts || exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

test('codebase contains zero leftover AlgoMaster branding references in src/ and app/', () => {
  const files = [
    ...walkFiles(path.join(ROOT, 'src'), ['.js', '.jsx', '.css']),
    ...walkFiles(path.join(ROOT, 'app'), ['.js', '.jsx', '.css']),
  ];
  assert.ok(files.length > 20, 'Expected to scan source files');
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(
      !/algomaster/i.test(content),
      `Found forbidden "algomaster" reference in ${path.relative(ROOT, file)}`
    );
  }
});

test('Edison design system tokens are consistently configured across styles, lab, and playground CSS', () => {
  const stylesDir = path.join(ROOT, 'src/styles');
  const styleFiles = ['tokens.css', 'studio.css', 'academy.css', 'interview.css'];
  for (const f of styleFiles) {
    assert.ok(fs.existsSync(path.join(stylesDir, f)), `Missing modular stylesheet src/styles/${f}`);
  }
  const globalsCss = styleFiles.map((f) => fs.readFileSync(path.join(stylesDir, f), 'utf8')).join('\n');
  const labCss = fs.readFileSync(path.join(ROOT, 'src/components/lab/lab.css'), 'utf8');
  const playgroundCss = fs.readFileSync(path.join(ROOT, 'src/components/playground/playground.css'), 'utf8');

  for (const [name, css] of [
    ['globals.css', globalsCss],
    ['lab.css', labCss],
    ['playground.css', playgroundCss],
  ]) {
    assert.ok(css.includes('#6a11cb') && css.includes('#2575fc'), `${name} missing Edison brand purple/blue`);
    assert.ok(css.includes('#fbf8fe'), `${name} missing Edison Light background #fbf8fe`);
    assert.ok(css.includes(":root[data-theme='dark']"), `${name} missing synced Dark mode support`);
    assert.ok(!/#03594e|#1ab69d|#f8c62f|Space Grotesk/i.test(css), `${name} contains legacy non-Edison color/font`);
  }

  assert.ok(globalsCss.includes('#ff0844'), 'globals.css missing Edison coral #ff0844');
  assert.ok(globalsCss.includes('Barlow Semi Condensed'), 'globals.css missing Barlow Semi Condensed display font');

  // Verify every standalone route page syncs the unified 'theme' (sd-theme) storage key
  const themeSyncFiles = [
    'src/components/home/HomeHub.jsx',
    'src/components/courses/CourseTrackView.jsx',
    'src/components/interview/AiInterviewApp.jsx',
    'src/components/lab/DesignLab.jsx',
    'src/components/playground/Playground.jsx',
    'src/hooks/useStudioState.js',
  ];
  for (const rel of themeSyncFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes("'theme'"), `${rel} must sync unified sd-theme key`);
  }
});

test('static export out/ contains all core routes, assets, 5 courses, and all 159 lessons', () => {
  assert.ok(fs.existsSync(OUT_DIR), 'out/ directory missing — run npm run build first');

  const requiredFiles = [
    'index.html',
    'robots.txt',
    'favicon.ico',
    'favicon.png',
    'logo.jpg',
    'interview/index.html',
    'lab/index.html',
    'playground/index.html',
    'sandbox.html/index.html',
    'login/index.html',
    'register/index.html',
    'admin/index.html',
  ];
  for (const rel of requiredFiles) {
    const full = path.join(OUT_DIR, rel);
    assert.ok(fs.existsSync(full), `Missing exported file: out/${rel}`);
  }

  for (const course of COURSES) {
    const rel = `courses/${course.id}/index.html`;
    const full = path.join(OUT_DIR, rel);
    assert.ok(fs.existsSync(full), `Missing exported course page: out/${rel}`);
    const html = fs.readFileSync(full, 'utf8');
    assert.ok(!html.includes('href="undefined"'), `Found broken href="undefined" in out/${rel}`);
    if (course.id !== 'system-design') {
      assert.ok(
        html.includes('https://www.youtube.com/channel/UCj5HIAuPvrH0UJg0TLys5_w'),
        `Missing YouTube channel CTA link in out/${rel}`
      );
    }
  }

  for (const lesson of LESSONS) {
    const rel = `learn/${lesson.id}/index.html`;
    assert.ok(fs.existsSync(path.join(OUT_DIR, rel)), `Missing exported lesson page: out/${rel}`);
  }
});

test('exported HTML uses unified default light theme and loads Barlow Semi Condensed, Lato, and JetBrains Mono', () => {
  const homeHtml = fs.readFileSync(path.join(OUT_DIR, 'index.html'), 'utf8');
  assert.ok(homeHtml.includes('data-theme="light"'), 'Default HTML theme should be light');
  assert.ok(homeHtml.includes('Barlow+Semi+Condensed') || homeHtml.includes('Barlow Semi Condensed'), 'Missing Barlow Semi Condensed font');
  assert.ok(homeHtml.includes('Lato'), 'Missing Lato font');
  assert.ok(homeHtml.includes('JetBrains+Mono') || homeHtml.includes('JetBrains Mono'), 'Missing JetBrains Mono font');
});
