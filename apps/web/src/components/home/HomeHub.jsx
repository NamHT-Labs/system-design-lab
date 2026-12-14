'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { COURSES } from '@/data/courses';
import { BRAND } from '@/lib/brand';
import { readStorage, writeStorage } from '@/lib/storage';
import { fetchDynamicCourses, fetchPublishedBlogPosts } from '@/lib/apiClient';
import { useAuth } from '@/providers/AuthProvider';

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
  const { user, isAdmin, logout } = useAuth();
  const [dark, setDark] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const { data: courses = COURSES } = useQuery({
    queryKey: ['courses'],
    queryFn: async () => (await fetchDynamicCourses()) ?? COURSES,
    placeholderData: COURSES,
    staleTime: 0,
  });

  const { data: featuredPosts = [] } = useQuery({
    queryKey: ['blog', 'featured'],
    queryFn: () => fetchPublishedBlogPosts({ featured: true }),
    staleTime: 0,
  });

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

    const mapped = courses.map((c) => {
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
  }, [courses]);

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
            <a href="/blog/">Blog &amp; News</a>
            <a href="/sandbox.html">2D/3D Lab</a>
            <a href="/interview/">AI Interview</a>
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
            {user ? (
              <>
                <a href="/profile/" className="ed-btn ed-btn--outline" style={{ padding: '10px 14px', fontSize: 12 }}>
                  Profile
                </a>
                {isAdmin && (
                  <a href="/admin/" className="ed-btn ed-btn--yellow" style={{ padding: '10px 14px', fontSize: 12 }}>
                    Admin
                  </a>
                )}
                <button
                  type="button"
                  className="ed-btn ed-btn--outline"
                  style={{ padding: '10px 14px', fontSize: 12 }}
                  onClick={() => void logout()}
                >
                  Sign Out
                </button>
              </>
            ) : (
              <a href="/login/" className="ed-btn ed-btn--outline" style={{ padding: '10px 14px', fontSize: 12 }}>
                Sign In
              </a>
            )}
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

      {/* 7.5 Featured Engineering Blog & Platform News (Live from PostgreSQL) */}
      <section className="ed-section" id="featured-news" style={{ paddingTop: 56, paddingBottom: 64 }}>
        <div className="ed-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
            <div>
              <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--ed-royal)' }}>
                FEATURED BLOG &amp; ENGINEERING NEWS
              </span>
              <h2 className="ed-sec-head__title" style={{ margin: '6px 0 0', textAlign: 'left' }}>
                Latest Architecture Deep Dives &amp; Releases
              </h2>
            </div>
            <a href="/blog/" className="ed-btn ed-btn--outline" style={{ padding: '10px 18px', fontSize: 12 }}>
              VIEW ALL ARTICLES →
            </a>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 22 }}>
            {featuredPosts.slice(0, 3).map((post) => (
              <article
                key={post.slug}
                className="iv-card"
                style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
              >
                <div
                  style={{
                    height: 110,
                    background: post.coverGradient,
                    padding: 18,
                    color: '#fff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <span style={{ background: 'rgba(255,255,255,0.22)', padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                    {post.category}
                  </span>
                  <span style={{ fontSize: 11.5, opacity: 0.92 }}>{post.readTime}</span>
                </div>
                <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0, lineHeight: 1.25 }}>
                    <a href={`/blog/?post=${encodeURIComponent(post.slug)}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      {post.title}
                    </a>
                  </h3>
                  <p style={{ color: 'var(--ed-body)', fontSize: 14, lineHeight: 1.6, margin: 0, flex: 1 }}>
                    {post.excerpt}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--ed-border)', fontSize: 12.5 }}>
                    <a href={`/profile/?u=${encodeURIComponent(post.authorUsername)}`} style={{ color: 'var(--ed-royal)', fontWeight: 700 }}>
                      By {post.authorName}
                    </a>
                    <a href={`/blog/?post=${encodeURIComponent(post.slug)}`} style={{ color: '#ff0844', fontWeight: 700 }}>
                      Read Article →
                    </a>
                  </div>
                </div>
              </article>
            ))}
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
              <li><a href="/blog/">Engineering Blog &amp; News</a></li>
              <li><a href="/profile/?u=admin">Founder Profile (@admin)</a></li>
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
