'use client';

import { buildGoogleJobsUrl } from '@/data/interviewJobs';

export default function SetupStage({
  dark,
  toggleTheme,
  ollama,
  jobMode,
  setJobMode,
  keyword,
  setKeyword,
  filteredJobs,
  jobId,
  setJobId,
  jobTitle,
  setJobTitle,
  jdText,
  onChangeJd,
  pickSampleJob,
  cvFileName,
  handleCvUpload,
  cvText,
  onChangeCv,
  language,
  setLanguage,
  voiceName,
  setVoiceName,
  filteredVoices,
  localTtsUrl,
  setLocalTtsUrl,
  analyzing,
  handleAnalyze,
  joinCall,
  analysis,
}) {
  return (
    <div className="ed-page">
      <header className="ed-header">
        <div className="ed-container ed-header__inner">
          <a href="/" className="ed-brand">
            <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
            <div>
              <strong>Code to Scale</strong>
              <small>AI Voice &amp; Video Interview</small>
            </div>
          </a>

          <nav className="ed-nav" aria-label="Navigation">
            <a href="/">← Home</a>
            <a href="/courses/system-design/">System Design</a>
            <a href="/sandbox.html">2D/3D Lab</a>
            <a href="/interview/" className="is-active">
              AI Interview Call
            </a>
          </nav>

          <div className="ed-header__right">
            <span className={`iv-ollama-pill ${ollama.online ? 'is-online' : ''}`}>
              {ollama.online ? `● Ollama: ${ollama.model}` : '○ Ollama Offline'}
            </span>
            <button
              type="button"
              className="ed-icon-btn"
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              title="Toggle theme"
            >
              {dark ? '☀' : '☾'}
            </button>
          </div>
        </div>
      </header>

      <section className="ed-hero ed-hero--compact">
        <div className="ed-container">
          <span className="ed-hero__pill">● LIVE VOICE &amp; VIDEO INTERVIEW · POWERED BY LOCAL OLLAMA + TTS</span>
          <h1 className="ed-hero__title" style={{ maxWidth: 860 }}>
            120-Minute <span className="ed-underline-gold">AI Call Interview</span> Tailored to Your CV &amp; Target Job
          </h1>
          <p className="ed-hero__sub" style={{ maxWidth: 760 }}>
            Find a target job by keyword (or enter a Job ID &amp; JD), upload your CV, let local <strong>Qwen4</strong>{' '}
            score your CV–JD match and generate a full 120-minute 5-phase interview roadmap, then join a live voice/video
            call (Mic &amp; Camera off by default)!
          </p>
        </div>
      </section>

      <main className="iv-container">
        <div className="iv-setup-grid">
          <section className="iv-card">
            <div className="iv-card__head">
              <h2>1. Select Target Job (Search or Job ID)</h2>
              <div className="iv-seg">
                <button
                  type="button"
                  className={jobMode === 'search' ? 'is-active' : ''}
                  onClick={() => setJobMode('search')}
                >
                  🔍 Search Jobs
                </button>
                <button
                  type="button"
                  className={jobMode === 'direct' ? 'is-active' : ''}
                  onClick={() => setJobMode('direct')}
                >
                  # Job ID / Paste JD
                </button>
              </div>
            </div>

            {jobMode === 'search' ? (
              <>
                <div className="iv-search-row">
                  <input
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="Search keyword (e.g. Rails, AI Engineer, React, Backend)..."
                  />
                  <a
                    href={buildGoogleJobsUrl(keyword)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ed-btn ed-btn--teal"
                  >
                    Google Jobs ↗
                  </a>
                </div>
                <div className="iv-job-list">
                  {filteredJobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      className={`iv-job-item ${jobId === job.id ? 'is-active' : ''}`}
                      onClick={() => pickSampleJob(job)}
                    >
                      <div className="iv-job-item__top">
                        <strong>{job.title}</strong>
                        <span>{job.id}</span>
                      </div>
                      <small>
                        {job.company} · {job.location}
                      </small>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="iv-form-stack">
                <div className="iv-row-2">
                  <label className="iv-field">
                    <span>Job ID</span>
                    <input value={jobId} onChange={(e) => setJobId(e.target.value)} placeholder="e.g. JOB-2026-88" />
                  </label>
                  <label className="iv-field">
                    <span>Role Title</span>
                    <input
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="Senior Backend Engineer"
                    />
                  </label>
                </div>
              </div>
            )}

            <label className="iv-field" style={{ marginTop: 12 }}>
              <span>Active Job Description ({jobId}) — edit or paste from Google Jobs</span>
              <textarea rows={6} value={jdText} onChange={(e) => onChangeJd(e.target.value)} />
            </label>
          </section>

          <section className="iv-card">
            <div className="iv-card__head">
              <h2>2. Upload CV &amp; Voice Call Setup</h2>
              <label className="iv-upload-btn">
                ↑ Upload PDF / TXT CV
                <input type="file" accept=".pdf,.txt,.md" onChange={handleCvUpload} hidden />
              </label>
            </div>
            {cvFileName && (
              <div className="iv-file-note">
                Loaded file: <strong>{cvFileName}</strong>
              </div>
            )}

            <label className="iv-field">
              <span>Candidate CV / Resume Content (parsed automatically or paste here)</span>
              <textarea rows={7} value={cvText} onChange={(e) => onChangeCv(e.target.value)} />
            </label>

            <div className="iv-row-2" style={{ marginTop: 12 }}>
              <label className="iv-field">
                <span>Interview Language</span>
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="en">English (Global Tech)</option>
                  <option value="vi">Tiếng Việt</option>
                </select>
              </label>
              <label className="iv-field">
                <span>TTS Voice (Browser / macOS)</span>
                <select value={voiceName} onChange={(e) => setVoiceName(e.target.value)}>
                  <option value="">Auto-Select Best Natural Voice</option>
                  {filteredVoices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="iv-field" style={{ marginTop: 10 }}>
              <span>Optional Local Neural TTS Endpoint (Kokoro / Piper — leave blank for built-in TTS)</span>
              <input
                value={localTtsUrl}
                onChange={(e) => setLocalTtsUrl(e.target.value)}
                placeholder="e.g. http://127.0.0.1:8880/v1/audio/speech"
              />
            </label>

            <div className="iv-actions">
              <button
                type="button"
                className="ed-btn ed-btn--teal ed-btn--lg"
                onClick={handleAnalyze}
                disabled={analyzing}
              >
                {analyzing ? '⏳ Analyzing with Qwen4...' : '⚡ Analyze CV–JD Match & Build 120m Plan'}
              </button>
              <button
                type="button"
                className="ed-btn ed-btn--gold ed-btn--lg"
                onClick={joinCall}
                disabled={analyzing}
              >
                📞 Join 120-Min AI Call →
              </button>
            </div>
          </section>
        </div>

        {analysis && (
          <section className="iv-card iv-plan-card">
            <div className="iv-report-head">
              <div>
                <span className="ed-eyebrow-pill">AI CV–JD MATCH ANALYSIS · READY FOR CALL</span>
                <h2>
                  {jobTitle} ({jobId})
                </h2>
                <p>{analysis.summary}</p>
              </div>
              <div className="iv-score-badge">
                <strong>{analysis.matchScore}%</strong>
                <span>CV–JD Match</span>
              </div>
            </div>

            <div className="iv-two-col">
              <div className="iv-subbox">
                <h3>✓ Matched Strengths (Will Validate)</h3>
                <div className="iv-pills">
                  {analysis.strengths.map((s, i) => (
                    <span key={i} className="iv-pill iv-pill--good">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="iv-subbox">
                <h3>▲ Skill Gaps (AI Will Probe)</h3>
                <div className="iv-pills">
                  {analysis.gaps.map((g, i) => (
                    <span key={i} className="iv-pill iv-pill--warn">
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="iv-phases">
              {analysis.phases.map((p) => (
                <div key={p.phase} className="iv-phase-card">
                  <small>
                    PHASE {p.phase} · {p.mins} MIN
                  </small>
                  <h4>{p.title}</h4>
                  <p>{p.focus}</p>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
              <button type="button" className="ed-btn ed-btn--gold ed-btn--lg" onClick={joinCall}>
                📞 Start Live 120-Min Voice &amp; Video Call Now →
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
