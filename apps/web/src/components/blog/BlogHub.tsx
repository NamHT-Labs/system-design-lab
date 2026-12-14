'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { BlogPostDto } from '@codetoscale/contracts';
import { fetchBlogPostBySlug, fetchPublishedBlogPosts } from '@/lib/apiClient';
import { useAuth } from '@/providers/AuthProvider';
import { Badge } from '@/components/ui/badge';
import MarkdownRenderer from '@/components/common/MarkdownRenderer';

const CATEGORIES = ['All', 'System Design', 'Architecture', 'AI Engineering', 'Release News'];

export default function BlogHub() {
  const { user, isAdmin, logout } = useAuth();
  const [category, setCategory] = useState('All');
  const [activeSlug, setActiveSlug] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    setActiveSlug(params.get('post'));
  }, []);

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ['blog', 'list', category],
    queryFn: () => fetchPublishedBlogPosts({ category }),
    staleTime: 0,
  });

  const { data: singlePostRes } = useQuery({
    queryKey: ['blog', 'detail', activeSlug],
    queryFn: () => (activeSlug ? fetchBlogPostBySlug(activeSlug) : null),
    enabled: Boolean(activeSlug),
  });

  const activePost: BlogPostDto | undefined = singlePostRes?.ok ? singlePostRes.data?.post : undefined;

  const featuredHero = useMemo(
    () => posts.find((p) => p.isFeatured) ?? posts[0],
    [posts]
  );

  function openPost(slug: string) {
    setActiveSlug(slug);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', `/blog/?post=${encodeURIComponent(slug)}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function closePost() {
    setActiveSlug(null);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/blog/');
    }
  }

  return (
    <div className="ed-page">
      <header className="ed-header">
        <div className="ed-container ed-header__inner">
          <a href="/" className="ed-brand">
            <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
            <div>
              <strong>Code to Scale</strong>
              <small>Engineering Blog &amp; News</small>
            </div>
          </a>

          <nav className="ed-nav" aria-label="Primary Navigation">
            <a href="/">Home</a>
            <a href="/courses/system-design/">Courses</a>
            <a href="/blog/" className="is-active">Blog</a>
            <a href="/sandbox.html">Design Lab</a>
            <a href="/interview/">AI Interview</a>
            {user && <a href="/profile/">Profile</a>}
          </nav>

          <div className="ed-header__right">
            {user ? (
              <>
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
              <a href="/login/" className="ed-btn ed-btn--coral" style={{ padding: '10px 14px', fontSize: 12 }}>
                Sign In
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="ed-container" style={{ padding: '44px 24px 80px' }}>
        {activeSlug && activePost ? (
          <article style={{ maxWidth: 820, margin: '0 auto' }}>
            <button
              type="button"
              className="ed-btn ed-btn--outline"
              style={{ marginBottom: 20, padding: '8px 14px', fontSize: 12 }}
              onClick={closePost}
            >
              ← Back to Blog &amp; News
            </button>

            <div className="iv-card" style={{ overflow: 'hidden', padding: 0 }}>
              <div
                style={{
                  background: activePost.coverGradient,
                  padding: '38px 34px',
                  color: '#fff',
                }}
              >
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
                  <span style={{ background: 'rgba(255,255,255,0.2)', padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                    {activePost.category}
                  </span>
                  {activePost.isFeatured && (
                    <span style={{ background: '#fcc43e', color: '#303972', padding: '4px 12px', borderRadius: 999, fontSize: 11, fontWeight: 800 }}>
                      ★ FEATURED
                    </span>
                  )}
                  <span style={{ fontSize: 12.5, opacity: 0.9 }}>{activePost.readTime}</span>
                </div>
                <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 38, margin: '0 0 12px', color: '#fff', lineHeight: 1.15 }}>
                  {activePost.title}
                </h1>
                <div style={{ fontSize: 13.5, opacity: 0.92 }}>
                  By{' '}
                  <a
                    href={`/profile/?u=${encodeURIComponent(activePost.authorUsername)}`}
                    style={{ color: '#fff', fontWeight: 700, textDecoration: 'underline' }}
                  >
                    {activePost.authorName} (@{activePost.authorUsername})
                  </a>{' '}
                  · {new Date(activePost.publishedAt).toLocaleDateString()}
                </div>
              </div>

              <div style={{ padding: '32px 34px' }}>
                <p style={{ fontSize: 17, fontWeight: 600, color: 'var(--ed-ink)', marginTop: 0, marginBottom: 22 }}>
                  {activePost.excerpt}
                </p>
                <MarkdownRenderer content={activePost.contentMd} />
              </div>
            </div>
          </article>
        ) : (
          <div style={{ display: 'grid', gap: 32 }}>
            <div style={{ textAlign: 'center', maxWidth: 720, margin: '0 auto' }}>
              <Badge tone="brand">POSTGRESQL LIVE EDITORIAL</Badge>
              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 44, margin: '12px 0 10px' }}>
                Engineering Blog &amp; Featured News
              </h1>
              <p style={{ color: 'var(--ed-body)', fontSize: 16, margin: 0 }}>
                Production post-mortems, distributed architecture deep dives, AI interview engineering notes, and Code to Scale releases.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`ed-btn ${category === cat ? 'ed-btn--coral' : 'ed-btn--outline'}`}
                  style={{ padding: '8px 16px', fontSize: 12 }}
                >
                  {cat}
                </button>
              ))}
            </div>

            {isLoading ? (
              <div className="iv-card" style={{ textAlign: 'center', padding: 48 }}>
                Loading articles from PostgreSQL...
              </div>
            ) : posts.length === 0 ? (
              <div className="iv-card" style={{ textAlign: 'center', padding: 48 }}>
                No articles published in this category yet.
              </div>
            ) : (
              <>
                {/* Featured Spotlight */}
                {featuredHero && (
                  <section
                    className="iv-card"
                    style={{
                      padding: 0,
                      overflow: 'hidden',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    }}
                  >
                    <div
                      style={{
                        background: featuredHero.coverGradient,
                        padding: 36,
                        color: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        minHeight: 240,
                      }}
                    >
                      <span style={{ alignSelf: 'flex-start', background: '#fcc43e', color: '#303972', padding: '5px 12px', borderRadius: 999, fontSize: 11, fontWeight: 800 }}>
                        ★ FEATURED STORY · {featuredHero.category.toUpperCase()}
                      </span>
                      <div style={{ fontSize: 13, opacity: 0.92 }}>
                        {featuredHero.readTime} · {new Date(featuredHero.publishedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div style={{ padding: 32, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
                      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 30, margin: 0, lineHeight: 1.2 }}>
                        {featuredHero.title}
                      </h2>
                      <p style={{ color: 'var(--ed-body)', margin: 0, lineHeight: 1.65 }}>
                        {featuredHero.excerpt}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginTop: 6 }}>
                        <a
                          href={`/profile/?u=${encodeURIComponent(featuredHero.authorUsername)}`}
                          style={{ fontSize: 13, fontWeight: 700, color: 'var(--ed-royal)' }}
                        >
                          By {featuredHero.authorName}
                        </a>
                        <button
                          type="button"
                          className="ed-btn ed-btn--coral"
                          style={{ padding: '10px 18px', fontSize: 12 }}
                          onClick={() => openPost(featuredHero.slug)}
                        >
                          Read Featured Article →
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* All Articles Grid */}
                <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 22 }}>
                  {posts.map((post) => (
                    <article key={post.slug} className="iv-card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                      <div
                        style={{
                          height: 112,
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
                        {post.isFeatured && (
                          <span style={{ background: '#fcc43e', color: '#303972', padding: '3px 9px', borderRadius: 999, fontSize: 10.5, fontWeight: 800 }}>
                            FEATURED
                          </span>
                        )}
                      </div>
                      <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0, lineHeight: 1.25 }}>
                          {post.title}
                        </h3>
                        <p style={{ color: 'var(--ed-body)', fontSize: 14, lineHeight: 1.6, margin: 0, flex: 1 }}>
                          {post.excerpt}
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--ed-border)', fontSize: 12.5 }}>
                          <a href={`/profile/?u=${encodeURIComponent(post.authorUsername)}`} style={{ color: 'var(--ed-royal)', fontWeight: 700 }}>
                            @{post.authorUsername}
                          </a>
                          <button
                            type="button"
                            className="ed-btn ed-btn--outline"
                            style={{ padding: '6px 12px', fontSize: 11.5 }}
                            onClick={() => openPost(post.slug)}
                          >
                            Read →
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </section>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
