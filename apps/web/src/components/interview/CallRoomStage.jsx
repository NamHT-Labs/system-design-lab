'use client';

export default function CallRoomStage({
  jobId,
  jobTitle,
  analysis,
  phaseIdx,
  activePhase,
  lastTurnBadge,
  clockStr,
  ollama,
  advancePhase,
  drawerOpen,
  setDrawerOpen,
  aiStatus,
  liveCaption,
  micActive,
  camActive,
  videoRef,
  userLiveSpeech,
  history,
  manualInput,
  setManualInput,
  submitCandidateTurn,
  notes,
  setNotes,
  onInterruptAi,
  toggleMic,
  toggleCamera,
  ttsMuted,
  toggleTtsMute,
  endCallAndGrade,
}) {
  return (
    <div className="call-shell">
      <header className="call-topbar">
        <div className="call-topbar__left">
          <span className="call-rec">● LIVE INTERVIEW</span>
          <strong>{jobTitle}</strong>
          <span className="call-phase-pill">
            Phase {phaseIdx + 1}/{analysis?.phases?.length || 5}: {activePhase.title}
          </span>
          {lastTurnBadge && (
            <span
              className={`call-ai-pill ${lastTurnBadge.verdict === 'pass' ? 'is-online' : ''}`}
              title={lastTurnBadge.reason}
            >
              {lastTurnBadge.verdict === 'pass'
                ? '✓ Answer Verified'
                : lastTurnBadge.verdict === 'move_on'
                  ? '⏭ New Topic (3/3)'
                  : `↻ Clarifying (${lastTurnBadge.retries}/3)`}
            </span>
          )}
        </div>
        <div className="call-topbar__right">
          <span className="call-timer">{clockStr}</span>
          <span className={`call-ai-pill ${ollama.online ? 'is-online' : ''}`}>
            {ollama.online ? `● Ollama: ${ollama.model}` : '○ Rule Interviewer'}
          </span>
          <button
            type="button"
            className="call-mini-btn"
            onClick={advancePhase}
            disabled={phaseIdx >= (analysis?.phases?.length || 4) - 1}
          >
            Next Phase ⏭
          </button>
        </div>
      </header>

      <div className={`call-main ${drawerOpen ? 'has-drawer' : ''}`}>
        <div className="call-grid">
          <div className={`call-tile call-tile--ai is-${aiStatus}`}>
            <div className="call-tile__tag">Alex · Principal AI Interviewer</div>
            <div className="ai-avatar-wrap">
              <div className="ai-wave ai-wave--1" />
              <div className="ai-wave ai-wave--2" />
              <div className="ai-avatar">
                <img src="/logo.jpg" alt="Alex AI Interviewer" width={92} height={92} />
              </div>
            </div>
            <div className="call-status-label">
              {aiStatus === 'speaking'
                ? '🔊 Speaking... (speak anytime to interrupt)'
                : aiStatus === 'thinking'
                  ? '⏳ Thinking (Qwen4)...'
                  : aiStatus === 'listening'
                    ? '🎤 Live Hands-Free Listening — speak naturally...'
                    : 'Turn Mic On below for hands-free live conversation'}
            </div>
            {liveCaption && (
              <div className="call-caption" aria-live="polite">
                <span>CC:</span> {liveCaption}
              </div>
            )}
          </div>

          <div className={`call-tile call-tile--user ${micActive ? 'is-speaking' : ''}`}>
            <div className="call-tile__tag">You · Candidate ({jobId})</div>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="call-video"
              style={{ display: camActive ? 'block' : 'none' }}
            />
            {!camActive && (
              <div className="user-avatar-fallback">
                <span>YOU</span>
                <small>Camera Off (Audio Call Ready)</small>
              </div>
            )}
            {userLiveSpeech && (
              <div className="call-caption call-caption--user">
                <span>You:</span> {userLiveSpeech}
              </div>
            )}
          </div>
        </div>

        {drawerOpen && (
          <aside className="call-drawer">
            <div className="call-drawer__head">
              <strong>Transcript &amp; Notes</strong>
              <button type="button" className="call-mini-btn" onClick={() => setDrawerOpen(false)}>
                ✕
              </button>
            </div>
            <div className="call-transcript">
              {history.map((m, idx) => (
                <div key={idx} className={`call-msg call-msg--${m.role}`}>
                  <small>
                    {m.role === 'ai' ? 'Alex (AI)' : 'You'} · Phase {m.phase}
                  </small>
                  <p>{m.text}</p>
                </div>
              ))}
            </div>
            <form
              className="call-fallback-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualInput.trim()) return;
                submitCandidateTurn(manualInput);
                setManualInput('');
              }}
            >
              <input
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="No mic? Type spoken response..."
              />
              <button type="submit">Send</button>
            </form>
            <textarea
              className="call-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Whiteboard scratchpad (APIs, QPS math, trade-offs)..."
            />
          </aside>
        )}
      </div>

      <footer className="call-dock">
        {aiStatus === 'speaking' && (
          <button type="button" className="dock-btn" onClick={onInterruptAi}>
            ✋ Interrupt AI
          </button>
        )}
        <button
          type="button"
          className={`dock-btn dock-btn--mic ${micActive ? 'is-live' : ''}`}
          onClick={toggleMic}
        >
          {micActive ? '🎤 Mic On (Hands-Free)' : '🔇 Mic Off — Turn On'}
        </button>
        <button type="button" className={`dock-btn ${camActive ? 'is-on' : ''}`} onClick={toggleCamera}>
          {camActive ? '📹 Camera On' : '📹 Camera Off'}
        </button>
        <button
          type="button"
          className={`dock-btn ${ttsMuted ? 'is-muted' : ''}`}
          onClick={toggleTtsMute}
        >
          {ttsMuted ? '🔇 AI Voice Muted' : '🔊 AI Voice On'}
        </button>
        <button
          type="button"
          className={`dock-btn ${drawerOpen ? 'is-on' : ''}`}
          onClick={() => setDrawerOpen((d) => !d)}
        >
          📝 Transcript &amp; Notes
        </button>
        <button type="button" className="dock-btn dock-btn--hangup" onClick={endCallAndGrade}>
          📞 End Call &amp; Grade
        </button>
      </footer>
    </div>
  );
}
