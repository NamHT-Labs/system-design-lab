'use client';

import { useEffect, useMemo, useState } from 'react';
import { COURSES } from '@/data/courses';
import { BRAND } from '@/lib/brand';
import { readStorage, writeStorage } from '@/lib/storage';

const SKILL_CARDS = [
  { icon: '⬡', title: 'Distributed Systems', sub: '20 Modules · 159 Lessons', href: '/courses/system-design/' },
  { icon: '⚡', title: '2D/3D Load-Test Lab', sub: '20 Company Incidents', href: '/sandbox.html' },
  { icon: '◆', title: 'Ruby on Rails', sub: '8 Production Modules', href: '/courses/ruby-on-rails/' },
  { icon: '⚛', title: 'ReactJS & Next.js', sub: '8 Frontend Modules', href: '/courses/reactjs/' },
  { icon: '◈', title: 'Python Backend', sub: '8 Async & Data Modules', href: '/courses/python/' },
  { icon: '✦', title: 'AI Engineering', sub: 'LLMs, RAG & Agents', href: '/courses/ai-engineering/' },
];

const FILTER_TABS = [
  { id: 'all', label: 'All Programs' },
  { id: 'live', label: 'Live Now' },
  { id: 'backend', label: 'Backend & Scale' },
  { id: 'frontend-ai', label: 'Frontend & AI' },
];

function CourseCardVisual({ id, accent }) {
  // Crisp flat-color bespoke architectural thumbnail artwork (zero gradients)
  switch (id) {
    case 'system-design':
      return (
        <svg viewBox="0 0 400 210" className="ed-thumb-svg" aria-hidden="true">
          <rect width="400" height="210" fill="#0B3B34" />
          <circle cx="330" cy="40" r="68" fill="#0F4E45" />
          <circle cx="65" cy="175" r="52" fill="#0F4E45" />
          <g stroke="#2DD4BF" strokeWidth="2" fill="none" strokeDasharray="5 4">
            <path d="M96 108 H162 M238 108 L295 72 M238 108 L295 146" />
          </g>
          <rect x="34" y="84" width="64" height="48" rx="10" fill="#FFFFFF" />
          <text x="66" y="112" textAnchor="middle" fontSize="12" fontWeight="800" fill="#03594E">CLIENT</text>
          <rect x="162" y="80" width="76" height="56" rx="12" fill="#F8C62F" />
          <text x="200" y="106" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1F2432">LOAD</text>
          <text x="200" y="121" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1F2432">BALANCER</text>
          <rect x="295" y="48" width="74" height="46" rx="10" fill="#FFFFFF" />
          <text x="332" y="75" textAnchor="middle" fontSize="11" fontWeight="800" fill="#03594E">REDIS</text>
          <rect x="295" y="122" width="74" height="46" rx="10" fill="#1AB69D" />
          <text x="332" y="149" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">SQL DB</text>
        </svg>
      );
    case 'design-lab':
      return (
        <svg viewBox="0 0 400 210" className="ed-thumb-svg" aria-hidden="true">
          <rect width="400" height="210" fill="#1F2432" />
          <path d="M0 35 H400 M0 70 H400 M0 105 H400 M0 140 H400 M0 175 H400 M80 0 V210 M160 0 V210 M240 0 V210 M320 0 V210" stroke="#2D3548" strokeWidth="1" />
          <path d="M108 110 C145 110 155 75 185 75 M108 110 C145 110 155 145 185 145 M262 75 H305 M262 145 H305" stroke="#F8C62F" strokeWidth="2.5" fill="none" />
          <circle cx="146" cy="92" r="5" fill="#F8C62F" />
          <circle cx="284" cy="75" r="5" fill="#1AB69D" />
          <rect x="38" y="88" width="70" height="44" rx="10" fill="#03594E" stroke="#1AB69D" strokeWidth="2" />
          <text x="73" y="114" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">24k RPS</text>
          <rect x="185" y="53" width="78" height="44" rx="10" fill="#FFFFFF" />
          <text x="224" y="79" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1F2432">API #1 · 62%</text>
          <rect x="185" y="123" width="78" height="44" rx="10" fill="#FFFFFF" />
          <text x="224" y="149" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1F2432">API #2 · 62%</text>
          <rect x="305" y="53" width="66" height="44" rx="10" fill="#F8C62F" />
          <text x="338" y="79" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1F2432">PASS 4/4</text>
          <rect x="305" y="123" width="66" height="44" rx="10" fill="#1AB69D" />
          <text x="338" y="149" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">QWEN4 AI</text>
        </svg>
      );
    default: {
      const bgMap = {
        'ruby-on-rails': '#3A1420',
        reactjs: '#0E2A3D',
        python: '#2A2310',
        'ai-engineering': '#1E1A3A',
      };
      const labelMap = {
        'ruby-on-rails': ['RAILS 8', 'SIDEKIQ', 'POSTGRES'],
        reactjs: ['REACT 19', 'NEXT.JS', 'RSC'],
        python: ['FASTAPI', 'ASYNCIO', 'KAFKA'],
        'ai-engineering': ['RAG', 'OLLAMA', 'AGENTS'],
      };
      const bg = bgMap[id] || '#0B3B34';
      const tags = labelMap[id] || ['CORE', 'SCALE', 'PROD'];
      return (
        <svg viewBox="0 0 400 210" className="ed-thumb-svg" aria-hidden="true">
          <rect width="400" height="210" fill={bg} />
          <circle cx="340" cy="45" r="72" fill="#FFFFFF" fillOpacity="0.06" />
          <circle cx="55" cy="175" r="56" fill="#FFFFFF" fillOpacity="0.06" />
          <rect x="42" y="64" width="94" height="82" rx="14" fill="#FFFFFF" />
          <text x="89" y="110" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1F2432">{tags[0]}</text>
          <rect x="154" y="64" width="94" height="82" rx="14" fill={accent || '#F8C62F'} />
          <text x="201" y="110" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1F2432">{tags[1]}</text>
          <rect x="266" y="64" width="94" height="82" rx="14" fill="#FFFFFF" fillOpacity="0.14" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
          <text x="313" y="110" textAnchor="middle" fontSize="13" fontWeight="800" fill="#FFFFFF">{tags[2]}</text>
        </svg>
      );
    }
  }
}

export default function HomeHub() {
  const [dark, setDark] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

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

  // Combine 5 Academy Courses + the flagship 2D/3D Load-Test Lab as a 6th featured card (balanced 3×2 grid)
  const programs = useMemo(() => {
    const labCard = {
      id: 'design-lab',
      category: 'Interactive Lab',
      filterGroup: 'live',
      title: '2D/3D Load-Test Challenge Arena (20 Incidents)',
      shortTitle: 'Design Lab',
      tagline: 'Drag-and-drop production components from scratch, ramp traffic Low → Peak → Chaos, and get live Ollama Qwen4 feedback.',
      status: 'live',
      statusLabel: 'LIVE · 20 LABS',
      accent: '#F8C62F',
      level: 'All Levels',
      lessonsLabel: '20 Challenges',
      modulesLabel: 'Local AI Coach',
      rating: '4.9',
      href: '/sandbox.html',
      cta: 'Open Challenge Arena',
    };

    const mapped = COURSES.map((c) => ({
      ...c,
      category: c.id === 'system-design' ? 'Architecture' : c.id === 'ai-engineering' ? 'AI & LLMs' : c.id === 'reactjs' ? 'Frontend' : 'Backend',
      filterGroup: c.status === 'live' ? 'live' : c.id === 'reactjs' || c.id === 'ai-engineering' ? 'frontend-ai' : 'backend',
      lessonsLabel: c.id === 'system-design' ? '159 Lessons' : `${c.modules.length} Modules`,
      modulesLabel: c.id === 'system-design' ? '20 Modules' : c.level,
      rating: c.id === 'system-design' ? '4.9' : '4.8',
      cta: c.status === 'live' ? 'Launch Studio' : 'Preview Syllabus',
    }));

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
      {/* 1. Top Charcoal Utility Bar */}
      <div className="ed-topbar">
        <div className="ed-container ed-topbar__inner">
          <div className="ed-topbar__left">
            <span><b className="ed-gold">✦</b> 100% Free Interactive System Design &amp; Engineering Labs</span>
            <span className="ed-topbar__sep">|</span>
            <span><b className="ed-gold">▶</b> New episodes weekly on Code to Scale YouTube</span>
          </div>
          <div className="ed-topbar__right">
            <a href="/courses/system-design/">System Design Studio</a>
            <span className="ed-topbar__sep">/</span>
            <a href="/sandbox.html">2D/3D Lab</a>
            <span className="ed-topbar__sep">|</span>
            <a href={BRAND.youtubeUrl} target="_blank" rel="noopener noreferrer">YouTube Channel ↗</a>
          </div>
        </div>
      </div>

      {/* 2. Crisp Sticky White Header */}
      <header className="ed-header">
        <div className="ed-container ed-header__inner">
          <a href="/" className="ed-brand">
            <img src="/logo.jpg" alt="Code to Scale" width={40} height={40} className="ed-brand__logo" />
            <div>
              <strong>Code to Scale</strong>
              <small>Engineering Academy</small>
            </div>
          </a>

          <nav className="ed-nav" aria-label="Primary navigation">
            <a href="/" className="is-active">Home</a>
            <a href="#programs">Courses</a>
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
                placeholder="Search tracks..."
                aria-label="Search tracks"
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
            <a href="/courses/system-design/" className="ed-btn ed-btn--gold">
              Start Learning →
            </a>
          </div>
        </div>
      </header>

      {/* 3. Full-Bleed Forest-Teal Hero (2-Column Split + Floating KPI Cards) */}
      <section className="ed-hero">
        <div className="ed-container ed-hero__grid">
          <div className="ed-hero__left">
            <span className="ed-hero__pill">● CODE TO SCALE ENGINEERING ACADEMY</span>
            <h1 className="ed-hero__title">
              Discover, Build, and{' '}
              <span className="ed-underline-gold">Scale Smarter</span> with Code to Scale
            </h1>
            <p className="ed-hero__sub">
              Master distributed System Design visually with 159 interactive 2.5D lessons, 20 real-world company load-test labs powered by local AI, and upcoming tracks in Ruby on Rails, ReactJS, Python &amp; AI Engineering.
            </p>
            <div className="ed-hero__actions">
              <a href="/courses/system-design/" className="ed-btn ed-btn--gold ed-btn--lg">
                Find Courses →
              </a>
              <a href="/interview/" className="ed-btn ed-btn--white ed-btn--lg">
                📞 AI Call Interview
              </a>
              <a href="/sandbox.html" className="ed-btn ed-btn--ghost ed-btn--lg">
                ⚡ 2D/3D Lab
              </a>
            </div>
          </div>

          <div className="ed-hero__right">
            {/* Decorative circle + gold stripe motif */}
            <div className="ed-hero__art">
              <div className="ed-hero__circle" aria-hidden="true" />
              <div className="ed-hero__blueprint">
                <div className="ed-bp__head">
                  <span className="ed-bp__dot" />
                  <span className="ed-bp__dot ed-bp__dot--gold" />
                  <span className="ed-bp__dot ed-bp__dot--mint" />
                  <code>production-architecture.live</code>
                </div>
                <svg viewBox="0 0 420 260" className="ed-bp__svg" aria-label="Interactive System Architecture Preview">
                  <path d="M92 130 H156 M246 130 C272 130 278 72 304 72 M246 130 C272 130 278 188 304 188" stroke="#1AB69D" strokeWidth="2.5" fill="none" />
                  <circle cx="124" cy="130" r="4.5" fill="#F8C62F" />
                  <circle cx="276" cy="96" r="4.5" fill="#F8C62F" />
                  <circle cx="276" cy="164" r="4.5" fill="#1AB69D" />

                  <rect x="20" y="98" width="72" height="64" rx="12" fill="#0B3B34" stroke="#1AB69D" strokeWidth="1.8" />
                  <text x="56" y="126" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">24k RPS</text>
                  <text x="56" y="144" textAnchor="middle" fontSize="9.5" fill="#99F6E4">Shoppers</text>

                  <rect x="156" y="94" width="90" height="72" rx="14" fill="#F8C62F" />
                  <text x="201" y="126" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#1F2432">Edge LB</text>
                  <text x="201" y="144" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#03594E">Zero SPOF</text>

                  <rect x="304" y="40" width="96" height="62" rx="12" fill="#FFFFFF" />
                  <text x="352" y="68" textAnchor="middle" fontSize="11" fontWeight="800" fill="#03594E">Redis Cache</text>
                  <text x="352" y="84" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1AB69D">92% HIT · 2ms</text>

                  <rect x="304" y="156" width="96" height="62" rx="12" fill="#FFFFFF" />
                  <text x="352" y="184" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1F2432">Primary SQL</text>
                  <text x="352" y="200" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#03594E">+ Async Queue</text>
                </svg>
              </div>

              {/* Floating White KPI Card 1 */}
              <div className="ed-float-card ed-float-card--bl">
                <span className="ed-float-card__icon ed-float-card__icon--gold">◫</span>
                <div>
                  <small>Visual Lessons</small>
                  <strong>159<b className="ed-teal">+</b></strong>
                </div>
              </div>

              {/* Floating White KPI Card 2 */}
              <div className="ed-float-card ed-float-card--mr">
                <span className="ed-float-card__icon ed-float-card__icon--teal">⚡</span>
                <div>
                  <small>Company Labs</small>
                  <strong>20<b className="ed-gold">+</b></strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. White Section — Core Engineering Categories */}
      <section className="ed-section ed-section--white">
        <div className="ed-container">
          <div className="ed-section-head">
            <span className="ed-eyebrow-pill">CORE ENGINEERING DOMAINS</span>
            <h2>
              Explore Top <span className="ed-underline-gold">Skill Tracks</span>
            </h2>
          </div>

          <div className="ed-cat-grid">
            {SKILL_CARDS.map((item) => (
              <a key={item.title} href={item.href} className="ed-cat-card">
                <span className="ed-cat-card__icon">{item.icon}</span>
                <div>
                  <h3>{item.title}</h3>
                  <span>{item.sub}</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Deep Forest-Teal Funfact KPI Strip */}
      <section className="ed-kpi-strip">
        <div className="ed-container ed-kpi-strip__grid">
          <div className="ed-kpi-item">
            <strong>159<b className="ed-gold">+</b></strong>
            <span>Interactive Visual Lessons</span>
          </div>
          <div className="ed-kpi-item">
            <strong>20<b className="ed-gold">+</b></strong>
            <span>Real-World Company Labs</span>
          </div>
          <div className="ed-kpi-item">
            <strong>6</strong>
            <span>Production Blueprints</span>
          </div>
          <div className="ed-kpi-item">
            <strong>5</strong>
            <span>Engineering Tracks</span>
          </div>
        </div>
      </section>

      {/* 6. Soft Mist-Gray Section — Filterable 3-Column Course Grid */}
      <section id="programs" className="ed-section ed-section--mist">
        <div className="ed-container">
          <div className="ed-section-head">
            <span className="ed-eyebrow-pill">ENGINEERING PROGRAMS</span>
            <h2>
              Highly Rated <span className="ed-underline-gold">Learning</span> Programs Today
            </h2>
          </div>

          <div className="ed-filter-tabs" role="tablist" aria-label="Filter programs">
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
            {visiblePrograms.map((course) => {
              const isLive = course.status === 'live';
              return (
                <article key={course.id} className="ed-course-card">
                  <a href={course.href} className="ed-course-card__thumb">
                    <CourseCardVisual id={course.id} accent={course.accent} />
                    <span className="ed-course-card__cat">{course.category}</span>
                    <span className={`ed-course-card__badge ${isLive ? 'is-live' : ''}`}>
                      {isLive ? '● LIVE' : 'ROADMAP'}
                    </span>
                  </a>

                  <div className="ed-course-card__body">
                    <div className="ed-course-card__meta">
                      <span className="ed-author">
                        <img src="/logo.jpg" alt="Code to Scale" width={26} height={26} />
                        <span>Code to Scale</span>
                      </span>
                      <span className="ed-price">{isLive ? 'FREE' : 'SOON'}</span>
                    </div>

                    <h3 className="ed-course-card__title">
                      <a href={course.href}>{course.title}</a>
                    </h3>

                    <div className="ed-rating" aria-label={`Rated ${course.rating} out of 5`}>
                      <span className="ed-stars">★★★★★</span>
                      <span>({course.rating}/5 Learner Rating)</span>
                    </div>

                    <div className="ed-course-card__stats">
                      <span>◫ {course.lessonsLabel}</span>
                      <span className="ed-stat-sep">|</span>
                      <span>◈ {course.modulesLabel}</span>
                    </div>

                    <a href={course.href} className="ed-course-card__btn">
                      {course.cta} →
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Full-Bleed Forest-Teal CTA Banner */}
      <section className="ed-cta-banner">
        <div className="ed-container ed-cta-banner__inner">
          <div>
            <span className="ed-hero__pill">HANDS-ON SYSTEM DESIGN ARENA</span>
            <h2>Ready to Design &amp; Load-Test Real Production Systems?</h2>
            <p>
              Practice 20 real company scaling incidents from scratch in our 2D/3D canvas with automated Smoke → Peak → Chaos test suites and live local Ollama Qwen4 feedback.
            </p>
          </div>
          <div className="ed-cta-banner__btns">
            <a href="/sandbox.html" className="ed-btn ed-btn--white ed-btn--lg">
              Start Learning Now →
            </a>
            <a
              href={BRAND.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ed-btn ed-btn--gold ed-btn--lg"
            >
              ▶ Subscribe YouTube
            </a>
          </div>
        </div>
      </section>

      {/* 8. Editorial 4-Column Footer + Split Gold/Teal Bottom Bar */}
      <footer className="ed-footer">
        <div className="ed-container ed-footer__grid">
          <div className="ed-footer__col">
            <a href="/" className="ed-brand" style={{ marginBottom: 14 }}>
              <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
              <div>
                <strong>Code to Scale</strong>
                <small>Engineering Academy</small>
              </div>
            </a>
            <p>
              Visual engineering courses, interactive architecture labs, and real-world scaling breakdowns built for modern software engineers.
            </p>
            <a href="/courses/system-design/" className="ed-btn ed-btn--teal" style={{ marginTop: 14 }}>
              Explore Studio →
            </a>
          </div>

          <div className="ed-footer__col">
            <h4>Engineering Tracks</h4>
            <ul>
              {COURSES.map((c) => (
                <li key={c.id}><a href={c.href}>{c.shortTitle}</a></li>
              ))}
            </ul>
          </div>

          <div className="ed-footer__col">
            <h4>Interactive Tools</h4>
            <ul>
              <li><a href="/interview/">45-Min AI Video Call Interview</a></li>
              <li><a href="/sandbox.html">2D/3D Load-Test Arena</a></li>
              <li><a href="/courses/system-design/">6 Production Blueprints</a></li>
              <li><a href="/courses/system-design/">Capacity Estimator</a></li>
            </ul>
          </div>

          <div className="ed-footer__col">
            <h4>Community</h4>
            <ul>
              <li><a href={BRAND.youtubeUrl} target="_blank" rel="noopener noreferrer">Code to Scale YouTube ↗</a></li>
              <li><a href="/learn/course-introduction/">Course Introduction</a></li>
              <li><a href="/learn/load-balancing/">Load Balancing Guide</a></li>
              <li><a href="/learn/raft-algorithm/">Raft Consensus Deep Dive</a></li>
            </ul>
          </div>
        </div>

        {/* Signature EduCeeT Split Diagonal Copyright Bar */}
        <div className="ed-footer__bottom">
          <div className="ed-footer__bar-gold">
            <span>Copyright © {new Date().getFullYear()} <b>Code to Scale</b> · All Rights Reserved</span>
          </div>
          <div className="ed-footer__bar-teal">
            <a href="/courses/system-design/">System Design</a>
            <span>·</span>
            <a href="/sandbox.html">2D/3D Lab</a>
            <span>·</span>
            <a href={BRAND.youtubeUrl} target="_blank" rel="noopener noreferrer">YouTube</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
