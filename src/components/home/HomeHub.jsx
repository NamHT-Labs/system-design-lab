'use client';

import { useEffect, useState } from 'react';
import { COURSES } from '@/data/courses';
import { BRAND } from '@/lib/brand';
import { readStorage, writeStorage } from '@/lib/storage';

const PILLARS = [
  {
    icon: '⬡',
    title: '2.5D Visual Architecture',
    text: 'Every lesson pairs step-by-step animated isometric diagrams with real trade-offs instead of walls of text.',
  },
  {
    icon: '⚡',
    title: 'LeetCode-Style Load-Test Lab',
    text: 'Drag & drop components onto a blank 2D/3D canvas, ramp traffic from Smoke → Peak → Chaos, and get live local AI Architect reviews.',
  },
  {
    icon: '◈',
    title: 'Real-World Production Blueprints',
    text: 'Study modern systems engineers actually ship: Flash-Sale Engines, Real-Time Fraud Pipelines, LLM Gateways & CRDT Sync.',
  },
  {
    icon: '▶',
    title: 'Code to Scale YouTube Episodes',
    text: 'Deep-dive video walkthroughs embedded directly inside lessons so you can watch, diagram, and test in one place.',
  },
];

export default function HomeHub() {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const saved = readStorage('theme', 'dark');
    const isDark = saved !== 'light';
    setDark(isDark);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
      writeStorage('theme', next ? 'dark' : 'light');
      return next;
    });
  };

  return (
    <div className="home-shell">
      {/* Sticky Top Navigation */}
      <header className="home-nav">
        <div className="home-nav__inner">
          <a href="/" className="brand" style={{ textDecoration: 'none' }}>
            <img src="/logo.jpg" alt="Code to Scale" className="brand__logo-img" width={36} height={36} />
            <span className="brand__text">
              <span className="brand__name">CODE TO SCALE</span>
              <span className="brand__sub">Engineering Academy</span>
            </span>
          </a>

          <nav className="home-nav__links" aria-label="Primary navigation">
            <a href="#tracks">Tracks</a>
            <a href="/courses/system-design/">System Design</a>
            <a href="/sandbox.html">2D/3D Lab</a>
            <a href="/courses/ai-engineering/">AI Engineering</a>
          </nav>

          <div className="home-nav__actions">
            <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle Dark/Light mode">
              {dark ? '☀' : '☾'}
            </button>
            <a
              href={BRAND.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="yt-btn"
            >
              ▶ YouTube
            </a>
            <a href="/courses/system-design/" className="btn-pop btn-pop--primary home-nav__cta">
              Start Learning →
            </a>
          </div>
        </div>
      </header>

      <main className="home-main">
        {/* Hero Section */}
        <section className="home-hero">
          <div className="home-hero__badge">
            <span>●</span> CODE TO SCALE ACADEMY · INTERACTIVE ENGINEERING PLATFORM
          </div>
          <h1 className="home-hero__title">
            Master Production Engineering.
            <span className="home-hero__grad"> Visually &amp; Hands-On.</span>
          </h1>
          <p className="home-hero__sub">
            Interactive engineering tracks by <strong>Code to Scale</strong> — start with our complete 159-lesson System Design Studio &amp; 2D/3D Load-Test Lab, and explore our upcoming tracks in <strong>Ruby on Rails</strong>, <strong>ReactJS</strong>, <strong>Python</strong>, and <strong>AI Engineering</strong>.
          </p>

          <div className="home-hero__ctas">
            <a href="/courses/system-design/" className="btn-pop btn-pop--primary home-btn-lg">
              ▶ Launch System Design Studio
            </a>
            <a href="/sandbox.html" className="btn-pop home-btn-lg">
              ⚡ Open 2D/3D Load-Test Lab
            </a>
            <a href="#tracks" className="btn-pop home-btn-lg">
              Explore All 5 Tracks ↓
            </a>
          </div>

          <div className="home-stats">
            <div className="home-stat">
              <strong>5</strong>
              <span>Engineering Tracks</span>
            </div>
            <div className="home-stat">
              <strong>159+</strong>
              <span>Visual Lessons Live</span>
            </div>
            <div className="home-stat">
              <strong>6</strong>
              <span>Production Blueprints</span>
            </div>
            <div className="home-stat">
              <strong>AI Lab</strong>
              <span>2D/3D Ramp-Up + Ollama</span>
            </div>
          </div>
        </section>

        {/* 5 Learning Tracks Grid */}
        <section id="tracks" className="home-section">
          <div className="home-section__head">
            <div className="eyebrow">CURRICULUM ROADMAP · 5 CORE TRACKS</div>
            <h2>Choose Your Engineering Track</h2>
            <p>
              System Design is 100% live today. Ruby on Rails, ReactJS, Python, and AI Engineering each have a dedicated syllabus page with production modules and cross-linked architecture lessons.
            </p>
          </div>

          <div className="track-grid">
            {COURSES.map((course) => {
              const isLive = course.status === 'live';
              return (
                <a
                  key={course.id}
                  href={course.href}
                  className={`track-card ${isLive ? 'track-card--live' : ''}`}
                  style={{ '--track-accent': course.accent }}
                >
                  <div className="track-card__top">
                    <span className="track-card__icon">{course.icon}</span>
                    <span className={`track-card__status ${isLive ? 'is-live' : ''}`}>
                      {course.statusLabel}
                    </span>
                  </div>
                  <h3 className="track-card__title">{course.title}</h3>
                  <p className="track-card__desc">{course.tagline}</p>
                  <div className="track-card__stack">
                    {course.techStack.slice(0, 4).map((t) => (
                      <span key={t} className="track-pill">{t}</span>
                    ))}
                  </div>
                  <div className="track-card__foot">
                    <span>{course.level}</span>
                    <strong className="track-card__cta">
                      {isLive ? 'Launch Studio →' : 'View Syllabus →'}
                    </strong>
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        {/* Platform Pillars */}
        <section className="home-section">
          <div className="home-section__head">
            <div className="eyebrow">WHY CODE TO SCALE</div>
            <h2>Built Like Real Production Engineering</h2>
          </div>
          <div className="pillar-grid">
            {PILLARS.map((p) => (
              <div key={p.title} className="pillar-card">
                <span className="pillar-card__icon">{p.icon}</span>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* YouTube Banner */}
        <section className="home-yt-banner">
          <div className="home-yt-banner__left">
            <img src="/logo.jpg" alt="Code to Scale YouTube" width={56} height={56} className="brand__logo-img" />
            <div>
              <div className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>CODE TO SCALE · YOUTUBE CHANNEL</div>
              <h3>Watch Visual System Design &amp; Engineering Breakdowns</h3>
              <p>Subscribe for new episodes covering System Design, Ruby on Rails, ReactJS, Python, and AI Engineering.</p>
            </div>
          </div>
          <a
            href={BRAND.youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-pop btn-pop--primary home-btn-lg"
          >
            ▶ Subscribe on YouTube
          </a>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer__inner">
          <div>
            <strong>CODE TO SCALE</strong> — Interactive Engineering Academy
          </div>
          <div className="home-footer__links">
            {COURSES.map((c) => (
              <a key={c.id} href={c.href}>{c.shortTitle}</a>
            ))}
            <a href="/sandbox.html">2D/3D Lab</a>
            <a href={BRAND.youtubeUrl} target="_blank" rel="noopener noreferrer">YouTube</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
