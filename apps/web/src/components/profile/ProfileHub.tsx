'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserProfileDto } from '@codetoscale/contracts';
import { useAuth } from '@/providers/AuthProvider';
import { fetchMyProfile, fetchPublicProfile, updateMyProfile } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const INPUT_STYLE: React.CSSProperties = {
  width: '100%',
  padding: '10px 13px',
  borderRadius: 10,
  border: '1px solid var(--ed-border)',
  background: 'var(--ed-surface)',
  color: 'var(--ed-ink)',
  fontSize: 14,
  outline: 'none',
};

export default function ProfileHub() {
  const { user, isAdmin, logout } = useAuth();
  const queryClient = useQueryClient();
  const [targetUsername, setTargetUsername] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    headline: '',
    location: '',
    bio: '',
    githubUrl: '',
    linkedinUrl: '',
    websiteUrl: '',
    skillsText: '',
    isPublic: true,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const u = params.get('u');
    setTargetUsername(u ? u.trim().toLowerCase() : null);
  }, []);

  const isViewingSpecificUser = Boolean(targetUsername);

  const {
    data: profileRes,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['profile', targetUsername ?? 'me', user?.id ?? 'anon'],
    queryFn: async () => {
      if (targetUsername) {
        return fetchPublicProfile(targetUsername);
      }
      if (!user) return null;
      return fetchMyProfile();
    },
    enabled: isViewingSpecificUser || Boolean(user),
  });

  const profile: UserProfileDto | undefined = profileRes?.ok ? profileRes.data?.profile : undefined;
  const isOwner = Boolean(user && profile && user.id === profile.userId);

  function startEditing(p: UserProfileDto) {
    setForm({
      fullName: p.fullName,
      username: p.username,
      headline: p.headline,
      location: p.location,
      bio: p.bio,
      githubUrl: p.githubUrl,
      linkedinUrl: p.linkedinUrl,
      websiteUrl: p.websiteUrl,
      skillsText: p.skills.join(', '),
      isPublic: p.isPublic,
    });
    setEditing(true);
    setSaveMsg('');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    const skills = form.skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await updateMyProfile({
      fullName: form.fullName,
      username: form.username,
      headline: form.headline,
      location: form.location,
      bio: form.bio,
      githubUrl: form.githubUrl,
      linkedinUrl: form.linkedinUrl,
      websiteUrl: form.websiteUrl,
      skills,
      isPublic: form.isPublic,
    });
    setSaving(false);
    if (!res.ok) {
      setSaveMsg(`Error: ${res.error}`);
      return;
    }
    setSaveMsg('Profile saved to PostgreSQL!');
    setEditing(false);
    await queryClient.invalidateQueries({ queryKey: ['profile'] });
  }

  return (
    <div className="ed-page">
      <header className="ed-header">
        <div className="ed-container ed-header__inner">
          <a href="/" className="ed-brand">
            <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
            <div>
              <strong>Code to Scale</strong>
              <small>Engineering Profiles</small>
            </div>
          </a>

          <nav className="ed-nav" aria-label="Primary Navigation">
            <a href="/">Home</a>
            <a href="/courses/system-design/">Courses</a>
            <a href="/blog/">Blog</a>
            <a href="/sandbox.html">Design Lab</a>
            <a href="/interview/">AI Interview</a>
            <a href="/profile/" className="is-active">Profile</a>
          </nav>

          <div className="ed-header__right">
            {user ? (
              <>
                {isAdmin && (
                  <a href="/admin/" className="ed-btn ed-btn--yellow" style={{ padding: '10px 14px', fontSize: 12 }}>
                    Admin
                  </a>
                )}
                <Button variant="outline" size="sm" onClick={() => void logout()}>
                  Sign Out
                </Button>
              </>
            ) : (
              <a href="/login/" className="ed-btn ed-btn--coral" style={{ padding: '10px 14px', fontSize: 12 }}>
                Sign In
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="ed-container" style={{ padding: '44px 24px 80px', maxWidth: 960 }}>
        {!isViewingSpecificUser && !user ? (
          <div className="iv-card" style={{ textAlign: 'center', padding: 48 }}>
            <Badge tone="brand">PUBLIC LEARNER PROFILES</Badge>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 36, margin: '14px 0 10px' }}>
              Sign in to create &amp; share your Engineering Profile
            </h1>
            <p style={{ color: 'var(--ed-body)', maxWidth: 560, margin: '0 auto 24px' }}>
              Showcase your System Design progress, solved 2D/3D load-test labs, AI interview milestones, and engineering bio.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <a href="/login/" className="ed-btn ed-btn--coral">Sign In / Register</a>
              <a href="/profile/?u=admin" className="ed-btn ed-btn--outline">View Founder Profile (@admin)</a>
            </div>
          </div>
        ) : isLoading ? (
          <div className="iv-card" style={{ textAlign: 'center', padding: 48 }}>
            <h2>Loading profile from PostgreSQL...</h2>
          </div>
        ) : !profile || error ? (
          <div className="iv-card" style={{ textAlign: 'center', padding: 48 }}>
            <Badge tone="warning">PROFILE UNAVAILABLE</Badge>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, margin: '12px 0 8px' }}>
              {profileRes?.error || 'Profile not found or set to private'}
            </h1>
            <a href="/profile/?u=admin" className="ed-btn ed-btn--coral" style={{ marginTop: 12 }}>
              View Public Example (@admin)
            </a>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 24 }}>
            {/* Profile Hero Card */}
            <section className="iv-card" style={{ padding: 32 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 }}>
                <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: 22,
                      background: 'linear-gradient(135deg, #4d44b5, #fb7d5b)',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 30,
                      fontWeight: 800,
                      overflow: 'hidden',
                    }}
                  >
                    {profile.avatarUrl ? (
                      <img src={profile.avatarUrl} alt={profile.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      profile.fullName.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 34, margin: 0 }}>
                        {profile.fullName}
                      </h1>
                      <Badge tone={profile.role === 'admin' ? 'brand' : 'ice'}>
                        {profile.role.toUpperCase()}
                      </Badge>
                      {!profile.isPublic && <Badge tone="warning">PRIVATE</Badge>}
                    </div>
                    <div style={{ color: 'var(--ed-royal)', fontFamily: 'var(--font-mono)', fontSize: 13.5, marginTop: 4 }}>
                      @{profile.username} {profile.location ? `· ${profile.location}` : ''}
                    </div>
                    <p style={{ color: 'var(--ed-body)', margin: '8px 0 0', fontSize: 15 }}>
                      {profile.headline}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <a
                    href={`/profile/?u=${encodeURIComponent(profile.username)}`}
                    className="ed-btn ed-btn--outline"
                    style={{ padding: '9px 14px', fontSize: 12 }}
                  >
                    Public Link ↗
                  </a>
                  {isOwner && (
                    <Button
                      variant="coral"
                      size="sm"
                      onClick={() => (editing ? setEditing(false) : startEditing(profile))}
                    >
                      {editing ? 'Cancel Edit' : 'Edit Profile'}
                    </Button>
                  )}
                </div>
              </div>

              {saveMsg && (
                <div style={{ marginTop: 16, padding: '10px 14px', borderRadius: 10, background: 'rgba(61,83,235,0.08)', color: 'var(--ed-royal)', fontWeight: 700 }}>
                  {saveMsg}
                </div>
              )}

              {/* PostgreSQL Learning Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginTop: 24 }}>
                <div style={{ padding: 16, borderRadius: 12, border: '1px solid var(--ed-border)', background: 'var(--ed-surface)' }}>
                  <small style={{ color: 'var(--ed-body)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}>Completed Lessons</small>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 700, color: 'var(--ed-royal)' }}>
                    {profile.stats?.completedLessons ?? 0} / 159
                  </div>
                </div>
                <div style={{ padding: 16, borderRadius: 12, border: '1px solid var(--ed-border)', background: 'var(--ed-surface)' }}>
                  <small style={{ color: 'var(--ed-body)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}>Solved Design Labs</small>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 700, color: '#fb7d5b' }}>
                    {profile.stats?.solvedLabs ?? 0} / 20
                  </div>
                </div>
                <div style={{ padding: 16, borderRadius: 12, border: '1px solid var(--ed-border)', background: 'var(--ed-surface)' }}>
                  <small style={{ color: 'var(--ed-body)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}>AI Voice Interviews</small>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 700, color: '#1eba62' }}>
                    {profile.stats?.interviewCalls ?? 0}
                  </div>
                </div>
              </div>

              {profile.bio && (
                <div style={{ marginTop: 22 }}>
                  <h2 style={{ fontSize: 16, marginBottom: 6 }}>About</h2>
                  <p style={{ color: 'var(--ed-body)', lineHeight: 1.7, margin: 0 }}>{profile.bio}</p>
                </div>
              )}

              {profile.skills.length > 0 && (
                <div style={{ marginTop: 20 }}>
                  <h2 style={{ fontSize: 16, marginBottom: 8 }}>Engineering Stack &amp; Skills</h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {profile.skills.map((skill) => (
                      <Badge key={skill} tone="ice">{skill}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {(profile.githubUrl || profile.linkedinUrl || profile.websiteUrl) && (
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 20 }}>
                  {profile.githubUrl && (
                    <a href={profile.githubUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--ed-royal)', fontWeight: 700 }}>
                      GitHub ↗
                    </a>
                  )}
                  {profile.linkedinUrl && (
                    <a href={profile.linkedinUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--ed-royal)', fontWeight: 700 }}>
                      YouTube / Social ↗
                    </a>
                  )}
                  {profile.websiteUrl && (
                    <a href={profile.websiteUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--ed-royal)', fontWeight: 700 }}>
                      Website ↗
                    </a>
                  )}
                </div>
              )}
            </section>

            {/* Self-Service Profile Editor */}
            {editing && isOwner && (
              <section className="iv-card" style={{ padding: 28 }}>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, marginTop: 0 }}>
                  Edit Public Profile
                </h2>
                <form onSubmit={handleSave} style={{ display: 'grid', gap: 14 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Full Name</label>
                      <input style={INPUT_STYLE} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Public Username (@slug)</label>
                      <input style={INPUT_STYLE} required pattern="[a-z0-9-]+" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Headline</label>
                      <input style={INPUT_STYLE} value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Location</label>
                      <input style={INPUT_STYLE} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Bio</label>
                    <textarea style={INPUT_STYLE} rows={4} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Skills (comma-separated)</label>
                    <input style={INPUT_STYLE} value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} placeholder="System Design, PostgreSQL, Go, Kubernetes" />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>GitHub URL</label>
                      <input style={INPUT_STYLE} value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>LinkedIn / YouTube URL</label>
                      <input style={INPUT_STYLE} value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Website URL</label>
                      <input style={INPUT_STYLE} value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} />
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
                    <input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />
                    Make my profile publicly visible at /profile/?u={form.username}
                  </label>
                  <div>
                    <Button type="submit" variant="coral" disabled={saving}>
                      {saving ? 'Saving...' : 'Save Profile to PostgreSQL'}
                    </Button>
                  </div>
                </form>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
