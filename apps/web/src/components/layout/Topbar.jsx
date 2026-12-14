'use client';

import { BRAND } from '@/lib/brand';

const NAV_TABS = [
  { id: 'learn', label: 'Learn', icon: '◫' },
  { id: 'cases', label: 'Case Studies', icon: '◈' },
  { id: 'practice', label: 'Practice', icon: '✦' },
  { id: 'lab', label: 'Design Lab', icon: '⬡' },
  { id: 'tools', label: 'Tools', icon: '⊞' },
];

export default function Topbar({
  tab,
  onSwitchTab,
  dark,
  onToggleTheme,
  sidebarHidden,
  onToggleSidebar,
  onToggleMobileMenu,
  onOpenSearch,
}) {
  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          className="mobile-menu-btn"
          aria-label="Open course menu"
          onClick={onToggleMobileMenu}
        >
          ☰
        </button>
        <button
          className="icon-btn desktop-sidebar-toggle"
          aria-label={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
          title={sidebarHidden ? 'Show sidebar' : 'Hide sidebar for wider canvas'}
          onClick={onToggleSidebar}
        >
          ◧
        </button>
        <a href="/" className="brand" title="Back to Code to Scale Academy Home" style={{ textDecoration: 'none' }}>
          <img
            src="/logo.jpg"
            alt="Code to Scale"
            className="brand__logo-img"
            width={36}
            height={36}
          />
          <span className="brand__text">
            <span className="brand__name">CODE TO SCALE</span>
            <span className="brand__sub">System Design Studio</span>
          </span>
        </a>
      </div>

      <nav className="topnav" aria-label="Learning modes">
        {NAV_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              className={`topnav__btn ${active ? 'btn-pop is-active' : ''}`}
              aria-pressed={active}
              onClick={() => onSwitchTab(item.id)}
            >
              <span aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="topbar__right">
        <button className="search-trigger" onClick={onOpenSearch}>
          <span className="search-trigger__left">
            <span aria-hidden="true">⌕</span>
            <span>Search lessons &amp; concepts...</span>
          </span>
          <span className="kbd">⌘K</span>
        </button>

        <button
          className="icon-btn"
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={dark ? 'Light Mode (Ice Blueprint)' : 'Dark Mode (Carbon Tech)'}
          onClick={onToggleTheme}
        >
          {dark ? '☀' : '☾'}
        </button>

        <a
          className="source-pill"
          href={BRAND.youtubeChannelUrl}
          target="_blank"
          rel="noreferrer"
        >
          <span style={{ color: '#fb7185' }}>▶</span>
          <strong>YouTube</strong>
        </a>
      </div>
    </header>
  );
}
