'use client';

import { useEffect, useState } from 'react';
import { COURSES } from '@/data/courses';
import { LESSONS } from '@/data/curriculum';
import { BRAND } from '@/lib/brand';
import { readStorage, writeStorage } from '@/lib/storage';

export default function CourseTrackView({ course }) {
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

  const relatedLessons = (course.relatedLessonIds || [])
    .map((id) => LESSONS.find((l) => l.id === id))
    .filter(Boolean);

  return (
    <div className="home-shell" style={{ '--track-accent': course.accent }}>
      <header className="home-nav">
        <div className="home-nav__inner">
          <a href="/" className="brand" style={{ textDecoration: 'none' }}>
            <img src="/logo.jpg" alt="Code to Scale" className="brand__logo-img" width={36} height={36} />
            <span className="brand__text">
              <span className="brand__name">CODE TO SCALE</span>
              <span className="brand__sub">{course.shortTitle} Track</span>
            </span>
          </a>

          <nav className="home-nav__links" aria-label="Course tracks">
            <a href="/">← Home</a>
            {COURSES.map((c) => (
              <a
                key={c.id}
                href={c.href}
                className={c.id === course.id ? 'is-active' : ''}
              >
                {c.shortTitle}
              </a>
            ))}
          </nav>

          <div className="home-nav__actions">
            <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
              {dark ? '☀' : '☾'}
            </button>
            <a href="/courses/system-design/" className="btn-pop btn-pop--primary home-nav__cta">
              System Design Studio →
            </a>
          </div>
        </div>
      </header>

      <main className="home-main">
        {/* Course Hero */}
        <section className="course-hero">
          <div className="course-hero__meta">
            <a href="/" className="track-pill" style={{ textDecoration: 'none' }}>← All Tracks</a>
            <span className="track-card__status">{course.statusLabel}</span>
            <span className="track-pill">{course.level}</span>
          </div>
          <h1 className="course-hero__title">
            <span style={{ color: course.accent }}>{course.icon}</span> {course.title}
          </h1>
          <p className="course-hero__sub">{course.tagline}</p>

          <div className="track-card__stack" style={{ marginTop: 14 }}>
            {course.techStack.map((t) => (
              <span key={t} className="track-pill">{t}</span>
            ))}
          </div>

          <div className="course-capstone">
            <div className="eyebrow" style={{ color: course.accent }}>CAPSTONE PRODUCTION PROJECT</div>
            <p>{course.capstone}</p>
          </div>
        </section>

        {/* 8-Module Syllabus */}
        <section className="home-section">
          <div className="home-section__head">
            <div className="eyebrow">COURSE SYLLABUS · {course.modules.length} MODULES</div>
            <h2>Structured Production Curriculum</h2>
            <p>Each module will ship with interactive architecture diagrams, code walkthroughs, quizzes, and YouTube episodes.</p>
          </div>

          <div className="syllabus-grid">
            {course.modules.map((mod) => (
              <article key={mod.title} className="syllabus-card">
                <h3>{mod.title}</h3>
                <p>{mod.topics}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Start Today: Cross-Linked Live System Design Lessons */}
        {relatedLessons.length > 0 && (
          <section className="home-section">
            <div className="home-section__head">
              <div className="eyebrow">START LEARNING TODAY · LIVE PREREQUISITES</div>
              <h2>Related Interactive Lessons Already Live</h2>
              <p>Master these core architecture concepts now while full {course.shortTitle} modules are being published.</p>
            </div>

            <div className="related-grid">
              {relatedLessons.map((lesson) => (
                <a key={lesson.id} href={`/learn/${lesson.id}/`} className="related-card">
                  <span className="track-pill">{lesson.difficulty} · {lesson.duration}</span>
                  <h3>{lesson.title}</h3>
                  <p>{lesson.subtitle}</p>
                  <strong className="track-card__cta">Open Lesson →</strong>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* CTA Banner */}
        <section className="home-yt-banner">
          <div className="home-yt-banner__left">
            <img src="/logo.jpg" alt="Code to Scale" width={52} height={52} className="brand__logo-img" />
            <div>
              <div className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>HANDS-ON PRACTICE</div>
              <h3>Ready to test your architecture skills right now?</h3>
              <p>Jump into our 2D/3D Load-Test Lab with local Ollama AI reviews or subscribe on YouTube for new {course.shortTitle} drops.</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/sandbox.html" className="btn-pop btn-pop--primary home-btn-lg">
              ⚡ Open 2D/3D Lab
            </a>
            <a href={BRAND.youtubeUrl} target="_blank" rel="noopener noreferrer" className="btn-pop home-btn-lg">
              ▶ YouTube Channel
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
