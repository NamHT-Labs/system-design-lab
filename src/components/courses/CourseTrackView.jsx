'use client';

import { useEffect, useState } from 'react';
import { COURSES } from '@/data/courses';
import { LESSONS } from '@/data/curriculum';
import { BRAND } from '@/lib/brand';
import { readStorage, writeStorage } from '@/lib/storage';

export default function CourseTrackView({ course }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = readStorage('home-theme', 'light');
    const isDark = saved === 'dark';
    setDark(isDark);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
      writeStorage('home-theme', next ? 'dark' : 'light');
      return next;
    });
  };

  const relatedLessons = (course.relatedLessonIds || [])
    .map((id) => LESSONS.find((l) => l.id === id))
    .filter(Boolean);

  return (
    <div className="ed-page">
      {/* Sticky Header */}
      <header className="ed-header">
        <div className="ed-container ed-header__inner">
          <a href="/" className="ed-brand">
            <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
            <div>
              <strong>Code to Scale</strong>
              <small>{course.shortTitle} Track</small>
            </div>
          </a>

          <nav className="ed-nav" aria-label="Course tracks">
            <a href="/">← Home</a>
            {COURSES.map((c) => (
              <a key={c.id} href={c.href} className={c.id === course.id ? 'is-active' : ''}>
                {c.shortTitle}
              </a>
            ))}
          </nav>

          <div className="ed-header__right">
            <button type="button" className="ed-theme-btn" onClick={toggleTheme} aria-label="Toggle theme">
              {dark ? '☀' : '☾'}
            </button>
            <a href="/courses/system-design/" className="ed-btn ed-btn--gold">
              System Design Studio →
            </a>
          </div>
        </div>
      </header>

      {/* Deep Forest-Teal Course Hero */}
      <section className="ed-hero ed-hero--compact">
        <div className="ed-container">
          <div className="ed-track-meta">
            <a href="/" className="ed-hero__pill" style={{ textDecoration: 'none' }}>← All Tracks</a>
            <span className="ed-hero__pill">{course.statusLabel}</span>
            <span className="ed-hero__pill">{course.level}</span>
          </div>
          <h1 className="ed-hero__title" style={{ maxWidth: 880 }}>
            {course.title}
          </h1>
          <p className="ed-hero__sub" style={{ maxWidth: 780 }}>{course.tagline}</p>

          <div className="ed-stack-row">
            {course.techStack.map((t) => (
              <span key={t} className="ed-stack-pill">{t}</span>
            ))}
          </div>

          <div className="ed-capstone-box">
            <small>CAPSTONE PRODUCTION PROJECT</small>
            <p>{course.capstone}</p>
          </div>
        </div>
      </section>

      {/* 8-Module Syllabus on Crisp White */}
      <section className="ed-section ed-section--white">
        <div className="ed-container">
          <div className="ed-section-head">
            <span className="ed-eyebrow-pill">COURSE SYLLABUS · {course.modules.length} MODULES</span>
            <h2>
              Structured <span className="ed-underline-gold">Production</span> Curriculum
            </h2>
          </div>

          <div className="ed-syllabus-grid">
            {course.modules.map((mod) => (
              <article key={mod.title} className="ed-syllabus-card">
                <h3>{mod.title}</h3>
                <p>{mod.topics}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Related Live Lessons on Mist Gray */}
      {relatedLessons.length > 0 && (
        <section className="ed-section ed-section--mist">
          <div className="ed-container">
            <div className="ed-section-head">
              <span className="ed-eyebrow-pill">START LEARNING TODAY</span>
              <h2>
                Related <span className="ed-underline-gold">Interactive Lessons</span> Already Live
              </h2>
            </div>

            <div className="ed-related-grid">
              {relatedLessons.map((lesson) => (
                <a key={lesson.id} href={`/learn/${lesson.id}/`} className="ed-related-card">
                  <span className="ed-related-card__meta">{lesson.difficulty} · {lesson.duration}</span>
                  <h3>{lesson.title}</h3>
                  <p>{lesson.subtitle}</p>
                  <strong className="ed-related-card__cta">Open Interactive Lesson →</strong>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA Banner */}
      <section className="ed-cta-banner">
        <div className="ed-container ed-cta-banner__inner">
          <div>
            <span className="ed-hero__pill">PRACTICE LIVE RIGHT NOW</span>
            <h2>Test Your Architecture Skills in the 2D/3D Lab</h2>
            <p>Build systems from scratch across 20 real company scaling incidents or subscribe on YouTube for new {course.shortTitle} releases.</p>
          </div>
          <div className="ed-cta-banner__btns">
            <a href="/sandbox.html" className="ed-btn ed-btn--white ed-btn--lg">⚡ Open 2D/3D Lab</a>
            <a href={BRAND.youtubeUrl} target="_blank" rel="noopener noreferrer" className="ed-btn ed-btn--gold ed-btn--lg">
              ▶ YouTube Channel
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
