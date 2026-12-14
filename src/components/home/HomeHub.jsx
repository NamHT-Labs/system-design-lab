'use client';

import { useEffect, useMemo, useState } from 'react';
import { COURSES } from '@/data/courses';
import { BRAND } from '@/lib/brand';
import { readStorage, writeStorage } from '@/lib/storage';

const EDISON_FEATURES = [
  {
    icon: '⬡',
    title: '159 Visual 2.5D Lessons',
    desc: 'Learn distributed architecture step by step with animated traffic diagrams, real failure modes, and interactive quizzes.',
  },
  {
    icon: '⚡',
    title: '20 Real-World Load-Test Labs',
    desc: 'Drag-and-drop production nodes from scratch, ramp Smoke → Peak → Chaos traffic, and get instant local Ollama Qwen4 feedback.',
  },
  {
    icon: '🎙',
    title: '120-Min AI Voice Interview',
    desc: 'Upload your CV and target JD for a live hands-free call interview with 3-strike answer verification and a Hiring Committee scorecard.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    title: 'Choose Your Engineering Track',
    desc: 'Start with our flagship 20-module System Design Studio or preview upcoming tracks in Rails, ReactJS, Python & AI Engineering.',
  },
  {
    title: 'Master Interactive Visual Blueprints',
    desc: 'Trace packets across Load Balancers, Redis Caches, Sharded Databases, Kafka Queues, and 6 real-world production case studies.',
  },
  {
    title: 'Stress-Test Systems in 2D/3D Arena',
    desc: 'Solve 20 company scaling incidents from blank canvas to passing 4/4 progressive load & chaos failover suites.',
  },
  {
    title: 'Ace Your Real Technical Interview',
    desc: 'Run a 120-minute voice/video call interview tailored to your CV and receive an actionable improvement roadmap.',
  },
];

const FILTER_TABS = [
  { id: 'all', label: 'all programs' },
  { id: 'live', label: 'live now' },
  { id: 'backend', label: 'backend & scale' },
  { id: 'frontend-ai', label: 'frontend & ai' },
];

const ICON_TONES = ['purple', 'orange', 'cyan'];

export default function HomeHub() {
  const [dark, setDark] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const saved = readStorage('theme', 'light');
    const isDark = saved === 'dark';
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

  // Combine 5 Academy Courses + the flagship 2D/3D Load-Test Lab (balanced 3×2 grid)
  const programs = useMemo(() => {
    const labCard = {
      id: 'design-lab',
      icon: '⚡',
      category: 'Interactive Lab',
      title: '2D/3D Load-Test Challenge Arena',
      shortTitle: 'Design Lab',
      tagline: 'Drag-and-drop production components from scratch, ramp traffic Low → Peak → Chaos, and get live Ollama Qwen4 feedback.',
      status: 'live',
      priceBand: '100% Free · 20 Company Incidents',
      lessonsLabel: '20 Challenges (Local AI Coach)',
      bullets: [
        'Progressive 4-stage load & chaos failover test suites',
        'Live Ollama Qwen4 architecture review & bottleneck diagnostics',
      ],
      href: '/sandbox.html',
      cta: 'OPEN CHALLENGE ARENA',
    };

    const mapped = COURSES.map((c) => {
      const iconMap = {
        'system-design': '⬡',
        'ruby-on-rails': '◆',
        reactjs: '⚛',
        python: '◈',
        'ai-engineering': '✦',
      };
      const isLive = c.status === 'live';
      return {
        ...c,
        icon: iconMap[c.id] || '⬡',
        category:
          c.id === 'system-design'
            ? 'Architecture'
            : c.id === 'ai-engineering'
              ? 'AI & LLMs'
              : c.id === 'reactjs'
                ? 'Frontend'
                : 'Backend',
        priceBand: isLive ? '100% Free · Live Interactive Studio' : `100% Free · ${c.statusLabel}`,
        lessonsLabel:
          c.id === 'system-design'
            ? '159 Lessons (20 Modules)'
            : `${c.modules.length} Modules (${c.level})`,
        bullets: [
          c.tagline,
          c.capstone ? `Capstone: ${c.capstone}` : `Hands-on production labs & interactive quizzes`,
        ],
        cta: isLive ? 'LAUNCH STUDIO' : 'PREVIEW SYLLABUS',
      };
    });

    return [mapped[0], labCard, ...mapped.slice(1)];
  }, []);

  const visiblePrograms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return programs.filter((p) => {
      const matchTab =
        filter === 'all' ||
        (filter === 'live' && p.status === 'live') ||
        (filter === 'backend' && (p.id === 'system-design' || p.id === 'ruby-on-rails' || p.id === 'python')) ||
        (filter === 'frontend-ai' && (p.id === 'reactjs' || p.id === 'ai-engineering' || p.id === 'design-lab'));
      const matchQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchTab && matchQ;
    });
  }, [programs, filter, query]);

  return (
    <div className="ed-page">
      {/* 1. Edison Signature Purple→Blue Top Promo Bar */}
      <div className="ed-topbar">
        <div className="ed-container ed-topbar__inner">
          <div className="ed-topbar__left">
            <a href={BRAND.youtubeChannelUrl} target="_blank" rel="noopener noreferrer">YouTube ↗</a>
            <span className="ed-topbar__sep">·</span>
            <a href="/courses/system-design/">System Design Studio</a>
            <span className="ed-topbar__sep">·</span>
            <a href="/playground/">Playground</a>
          </div>
          <div className="ed-topbar__right">
            <span>100% Free! 159 Visual Lessons, 20 Company Labs &amp; AI Call Interview</span>
            <a href="/courses/system-design/" className="ed-promo-btn">
              START FREE
            </a>
          </div>
        </div>
      </div>

      {/* 2. Edison Crisp Sticky White Header */}
      <header className="ed-header">
        <div className="ed-container ed-header__inner">
          <a href="/" className="ed-brand">
            <img src="/logo.jpg" alt="Code to Scale" width={40} height={40} className="ed-brand__logo" />
            <div>
              <strong>Code to Scale</strong>
              <small>Engineering Courses</small>
            </div>
          </a>

          <nav className="ed-nav" aria-label="Primary navigation">
            <a href="/" className="is-active">Home</a>
            <a href="#programs">All Courses</a>
            <a href="/courses/system-design/">System Design</a>
            <a href="/sandbox.html">2D/3D Lab</a>
            <a href="/interview/">AI Interview Call</a>
          </nav>

          <div className="ed-header__right">
            <div className="ed-search">
              <span className="ed-search__icon">⌕</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search courses..."
                aria-label="Search courses"
              />
            </div>
            <button
              type="button"
              className="ed-theme-btn"
              onClick={toggleTheme}
              aria-label="Toggle Light/Dark theme"
              title="Switch Light / Dark mode"
            >
              {dark ? '☀' : '☾'}
            </button>
          </div>
        </div>
      </header>

      {/* 3. Edison Hero Section (Soft Lavender Backdrop + Coral CTA + Interactive Visual) */}
      <section className="ed-hero">
        <div className="ed-container ed-hero__grid">
          <div className="ed-hero__left">
            <h1 className="ed-hero__title">
              Large engineering programs built for real scale
            </h1>
            <div className="ed-hero__rating">
              <span>Rated excellent across 159 visual lessons &amp; 20 company labs</span>
              <span className="ed-coral-stars" aria-label="5 out of 5 stars">★★★★★</span>
            </div>
            <p className="ed-hero__sub">
              Master distributed System Design visually with interactive 2.5D diagrams, stress-test 20 real-world production incidents with local Ollama Qwen4, and practice 120-minute live AI voice interviews.
            </p>
            <div className="ed-hero__actions">
              <a href="/courses/system-design/" className="ed-btn ed-btn--coral ed-btn--lg">
                TRY FOR FREE
              </a>
              <a href="/interview/" className="ed-btn ed-btn--outline ed-btn--lg">
                AI CALL INTERVIEW
              </a>
            </div>
          </div>

          <div className="ed-hero__right">
            <div className="ed-hero__art">
              <div className="ed-hero__blueprint">
                <div className="ed-bp__head">
                  <span className="ed-bp__dot" />
                  <span className="ed-bp__dot ed-bp__dot--gold" />
                  <span className="ed-bp__dot ed-bp__dot--blue" />
                  <code>production-architecture.live</code>
                </div>
                <svg viewBox="0 0 420 260" className="ed-bp__svg" aria-label="Interactive System Architecture Preview">
                  <path d="M92 130 H156 M246 130 C272 130 278 72 304 72 M246 130 C272 130 278 188 304 188" stroke="#6A11CB" strokeWidth="2.5" fill="none" />
                  <circle cx="124" cy="130" r="4.5" fill="#FF0844" />
                  <circle cx="276" cy="96" r="4.5" fill="#2575FC" />
                  <circle cx="276" cy="164" r="4.5" fill="#F9D423" />

                  <rect x="20" y="98" width="72" height="64" rx="12" fill="#2575FC" />
                  <text x="56" y="126" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">24k RPS</text>
                  <text x="56" y="144" textAnchor="middle" fontSize="9.5" fill="#E9F1FE">Shoppers</text>

                  <rect x="156" y="94" width="90" height="72" rx="12" fill="#6A11CB" />
                  <text x="201" y="126" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#FFFFFF">Edge LB</text>
                  <text x="201" y="144" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#F9D423">Zero SPOF</text>

                  <rect x="304" y="40" width="96" height="62" rx="12" fill="#FFFFFF" stroke="#D8D9FF" strokeWidth="1.5" />
                  <text x="352" y="68" textAnchor="middle" fontSize="11" fontWeight="800" fill="#2B3543">Redis Cache</text>
                  <text x="352" y="84" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#3D53EB">92% HIT · 2ms</text>

                  <rect x="304" y="156" width="96" height="62" rx="12" fill="#FFFFFF" stroke="#D8D9FF" strokeWidth="1.5" />
                  <text x="352" y="184" textAnchor="middle" fontSize="11" fontWeight="800" fill="#2B3543">Primary SQL</text>
                  <text x="352" y="200" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#FF0844">+ Async Queue</text>
                </svg>
              </div>

              <div className="ed-float-card ed-float-card--bl">
                <span className="ed-float-card__icon ed-float-card__icon--purple">◫</span>
                <div>
                  <small>Visual Lessons</small>
                  <strong>159<b className="ed-coral">+</b></strong>
                </div>
              </div>

              <div className="ed-float-card ed-float-card--mr">
                <span className="ed-float-card__icon ed-float-card__icon--coral">⚡</span>
                <div>
                  <small>Company Labs</small>
                  <strong>20<b className="ed-blue">+</b></strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Edison 3-Column Elevated Feature Cards */}
      <section className="ed-features-wrap">
        <div className="ed-container">
          <div className="ed-features-grid">
            {EDISON_FEATURES.map((feat) => (
              <article key={feat.title} className="ed-feature-card">
                <div className="ed-feature-card__icon">{feat.icon}</div>
                <h3>{feat.title}</h3>
                <p>{feat.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Edison "How does it work?" Gradient Card + Academy Spotlight */}
      <section className="ed-section ed-about-section">
        <div className="ed-container ed-about-grid">
          <div className="ed-about-card">
            <h2>How does it work?</h2>
            <ul className="ed-about-list">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <li key={step.title}>
                  <span className="ed-about-check" aria-hidden="true">✓</span>
                  <div>
                    <h4>{step.title}</h4>
                    <p>{step.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="ed-about-side">
            <div className="ed-review-card">
              <img src="/logo.jpg" alt="Code to Scale Academy" width={96} height={96} className="ed-review-avatar" />
              <h3>Code to Scale Academy</h3>
              <p className="ed-review-quote">
                “Built for engineers who want to move beyond textbook theory — inspect live traffic flows, break production systems safely in our 2D/3D Lab, and practice realistic 120-minute AI voice interviews.”
              </p>
              <div className="ed-mini-kpis">
                <div><strong>159+</strong><span>Visual Lessons</span></div>
                <div><strong>20+</strong><span>Company Labs</span></div>
                <div><strong>6</strong><span>Case Studies</span></div>
                <div><strong>5</strong><span>Tech Tracks</span></div>
              </div>
              <a href="/sandbox.html" className="ed-btn ed-btn--coral" style={{ marginTop: 18 }}>
                LAUNCH 2D/3D LAB
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Edison Popular Courses Grid (Tag Pills + 3-Column Cards + #E9F1FE Band) */}
      <section id="programs" className="ed-section ed-popular-section">
        <div className="ed-container">
          <div className="ed-section-head">
            <h2>Popular courses</h2>
            <p>
              Structured engineering programs combining interactive 2.5D lessons, real-world architecture blueprints, and hands-on load-testing labs.
            </p>
          </div>

          <div className="ed-filter-tabs" role="tablist" aria-label="Filter courses">
            {FILTER_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={filter === t.id}
                className={`ed-filter-tab ${filter === t.id ? 'is-active' : ''}`}
                onClick={() => setFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="ed-course-grid">
            {visiblePrograms.map((course, idx) => {
              const tone = ICON_TONES[idx % ICON_TONES.length];
              return (
                <article key={course.id} className="ed-course-card">
                  <div className="ed-course-card__top">
                    <div className={`ed-course-icon ed-course-icon--${tone}`} aria-hidden="true">
                      {course.icon}
                    </div>
                    <div className="ed-course-card__headinfo">
                      <h3 className="ed-course-card__title">
                        <a href={course.href}>{course.title}</a>
                      </h3>
                      <div className="ed-coral-stars" aria-label="5 out of 5 stars">★★★★★</div>
                      <div className="ed-course-card__author">by Code to Scale Academy</div>
                      <div className="ed-course-card__lectures">{course.lessonsLabel}</div>
                    </div>
                  </div>

                  <div className="ed-course-card__pricing">
                    {course.priceBand}
                  </div>

                  <div className="ed-course-card__bottom">
                    <ul className="ed-course-card__bullets">
                      {course.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                    <a href={course.href} className="ed-course-card__btn">
                      {course.cta} →
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="ed-popular-more">
            <a href="/courses/system-design/" className="ed-btn ed-btn--coral ed-btn--lg">
              EXPLORE ALL 159 LESSONS
            </a>
          </div>
        </div>
      </section>

      {/* 7. Edison Full-Width Purple→Blue CTA Banner + Yellow Button */}
      <section className="ed-cta-banner">
        <div className="ed-container ed-cta-banner__inner">
          <div>
            <h2>Unlimited free access to visual lessons, 20 load-test labs &amp; AI interviews</h2>
            <p>
              Practice real production scaling incidents in 2D/3D or jump straight into a 120-minute AI voice call interview powered by your local Ollama Qwen4.
            </p>
          </div>
          <div className="ed-cta-banner__btns">
            <a href="/interview/" className="ed-btn ed-btn--yellow ed-btn--lg">
              START AI INTERVIEW
            </a>
            <a href="/sandbox.html" className="ed-btn ed-btn--white ed-btn--lg">
              OPEN 2D/3D LAB
            </a>
          </div>
        </div>
      </section>

      {/* 8. Edison Light Lavender 4-Column Footer */}
      <footer className="ed-footer">
        <div className="ed-container ed-footer__grid">
          <div className="ed-footer__col">
            <a href="/" className="ed-brand" style={{ marginBottom: 14 }}>
              <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
              <div>
                <strong>Code to Scale</strong>
                <small>Engineering Courses</small>
              </div>
            </a>
            <p>
              Visual engineering programs, interactive architecture labs, and AI voice interviews built to help software engineers master real-world scale.
            </p>
          </div>

          <div className="ed-footer__col">
            <h4>Information:</h4>
            <ul>
              <li><a href="/">Home</a></li>
              <li><a href="/courses/system-design/">System Design Studio</a></li>
              <li><a href="/sandbox.html">2D/3D Load-Test Lab</a></li>
              <li><a href="/playground/">Architecture Playground</a></li>
              <li><a href="/interview/">AI Call Interview</a></li>
            </ul>
          </div>

          <div className="ed-footer__col">
            <h4>Popular Courses:</h4>
            <ul>
              {COURSES.map((c) => (
                <li key={c.id}><a href={c.href}>{c.shortTitle}</a></li>
              ))}
            </ul>
          </div>

          <div className="ed-footer__col">
            <h4>Quick Lessons:</h4>
            <ul>
              <li><a href="/learn/course-introduction/">Course Introduction</a></li>
              <li><a href="/learn/load-balancing/">Load Balancing Algorithms</a></li>
              <li><a href="/learn/caching-strategies/">Caching Strategies</a></li>
              <li><a href="/learn/raft-algorithm/">Raft Consensus Algorithm</a></li>
              <li><a href={BRAND.youtubeChannelUrl} target="_blank" rel="noopener noreferrer">YouTube Channel ↗</a></li>
            </ul>
          </div>
        </div>

        <div className="ed-container ed-footer__bottom">
          <span>Copyright © {new Date().getFullYear()} Code to Scale Engineering Academy</span>
          <div className="ed-footer__links">
            <a href="/courses/system-design/">Studio</a>
            <span>·</span>
            <a href="/sandbox.html">2D/3D Lab</a>
            <span>·</span>
            <a href="/interview/">AI Interview</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
