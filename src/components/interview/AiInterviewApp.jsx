'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_JOBS, buildGoogleJobsUrl, searchLocalJobs } from '@/data/interviewJobs';
import { extractCvTextFromFile } from '@/lib/cvParser';
import { readStorage, writeStorage } from '@/lib/storage';
import {
  analyzeCvAndJd,
  detectLocalOllama,
  gradeInterviewCall,
  nextInterviewTurn,
  speakText,
  stopSpeaking,
} from '@/lib/interviewAi';

const SAMPLE_CV = `Alex Nguyen — Senior Software Engineer (5 years experience)
Core Skills: Go, Node.js, PostgreSQL, Redis, Docker, REST APIs, ReactJS, TypeScript, GitHub Actions.
Experience:
- Senior Backend Engineer @ FinPay (2022–Present): Built payment checkout APIs handling 4,500 RPS using Go + PostgreSQL + Redis cache. Reduced p95 latency from 420ms to 85ms via composite indexing and cache-aside.
- Software Engineer @ RetailHub (2020–2022): Developed order management microservices and React admin dashboard. Led migration from monolith DB to read replicas.`;

export default function AiInterviewApp() {
  // Environment & Voice Settings
  const [dark, setDark] = useState(false);
  const [ollama, setOllama] = useState({ online: false, model: null });
  const [language, setLanguage] = useState('en');
  const [voices, setVoices] = useState([]);
  const [voiceName, setVoiceName] = useState('');
  const [localTtsUrl, setLocalTtsUrl] = useState('');
  const [ttsMuted, setTtsMuted] = useState(false);

  // Stage: 'setup' | 'call' | 'report'
  const [stage, setStage] = useState('setup');

  // Stage 1: Job Discovery + CV Upload
  const [jobMode, setJobMode] = useState('search'); // 'search' | 'direct'
  const [keyword, setKeyword] = useState('');
  const [jobId, setJobId] = useState(SAMPLE_JOBS[0].id);
  const [jobTitle, setJobTitle] = useState(SAMPLE_JOBS[0].title);
  const [jdText, setJdText] = useState(SAMPLE_JOBS[0].jd);
  const [cvText, setCvText] = useState(SAMPLE_CV);
  const [cvFileName, setCvFileName] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);

  // Stage 2: Live Video/Voice Call State (120 minutes, Mic & Camera OFF by default)
  const [secondsLeft, setSecondsLeft] = useState(120 * 60);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [history, setHistory] = useState([]);
  const [aiStatus, setAiStatus] = useState('idle'); // 'idle' | 'speaking' | 'listening' | 'thinking'
  const [liveCaption, setLiveCaption] = useState('');
  const [userLiveSpeech, setUserLiveSpeech] = useState('');
  const [micActive, setMicActive] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [notes, setNotes] = useState('');
  const [questionRetries, setQuestionRetries] = useState(0);
  const [lastTurnBadge, setLastTurnBadge] = useState(null); // { verdict, reason, retries }

  // Stage 3: Final Scorecard
  const [grading, setGrading] = useState(false);
  const [scorecard, setScorecard] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
  const historyRef = useRef([]);
  const phaseIdxRef = useRef(0);
  const analysisRef = useRef(null);
  const retriesRef = useRef(0);
  const micEnabledRef = useRef(false);
  const aiStatusRef = useRef('idle');
  const silenceTimerRef = useRef(null);
  const resumeMicTimerRef = useRef(null);
  const lastAiSpeechRef = useRef('');
  const pendingSpeechRef = useRef('');
  const busyTurnRef = useRef(false);

  function isEchoOfAi(spoken) {
    const a = (spoken || '').toLowerCase().replace(/[^a-z0-9\u00C0-\u1EF9\s]/g, '').split(/\s+/).filter((w) => w.length > 2);
    const b = (lastAiSpeechRef.current || '').toLowerCase().replace(/[^a-z0-9\u00C0-\u1EF9\s]/g, '');
    if (a.length < 3 || !b) return false;
    const hits = a.filter((w) => b.includes(w)).length;
    return hits / a.length >= 0.6;
  }

  function pauseRecognitionForTts() {
    clearTimeout(silenceTimerRef.current);
    clearTimeout(resumeMicTimerRef.current);
    pendingSpeechRef.current = '';
    setUserLiveSpeech('');
    if (recognitionRef.current) {
      const r = recognitionRef.current;
      recognitionRef.current = null;
      try {
        r.onend = null;
        r.abort();
      } catch { }
    }
  }

  useEffect(() => { historyRef.current = history; }, [history]);
  useEffect(() => { phaseIdxRef.current = phaseIdx; }, [phaseIdx]);
  useEffect(() => { analysisRef.current = analysis; }, [analysis]);
  useEffect(() => { retriesRef.current = questionRetries; }, [questionRetries]);
  useEffect(() => { aiStatusRef.current = aiStatus; }, [aiStatus]);

  // Boot: sync theme, detect Ollama & load browser TTS voices
  useEffect(() => {
    const saved = readStorage('theme', 'light');
    const isDark = saved === 'dark';
    setDark(isDark);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    writeStorage('theme', next ? 'dark' : 'light');
  }

  useEffect(() => {
    detectLocalOllama().then(setOllama);
    const loadVoices = () => {
      const list = window.speechSynthesis?.getVoices() || [];
      setVoices(list);
    };
    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      stopSpeaking();
      stopCamera();
      stopListening();
    };
  }, []);

  // 45-minute countdown timer during active call
  useEffect(() => {
    if (stage !== 'call' || secondsLeft <= 0) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [stage, secondsLeft]);

  const filteredJobs = useMemo(() => searchLocalJobs(keyword), [keyword]);
  const filteredVoices = useMemo(() => {
    const prefix = language === 'vi' ? 'vi' : 'en';
    const subset = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    return subset.length ? subset : voices;
  }, [voices, language]);

  const activePhase = analysis?.phases?.[phaseIdx] || {
    phase: phaseIdx + 1,
    title: 'Technical Deep-Dive',
    mins: 15,
    focus: 'Architecture & trade-offs',
  };

  function pickSampleJob(job) {
    setJobId(job.id);
    setJobTitle(job.title);
    setJdText(job.jd);
    setAnalysis(null);
  }

  async function handleCvUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setCvFileName(file.name);
    const extracted = await extractCvTextFromFile(file);
    if (extracted) {
      setCvText(extracted);
      setAnalysis(null);
    }
  }

  async function handleAnalyze() {
    if (!jdText.trim() || !cvText.trim()) return;
    setAnalyzing(true);
    const result = await analyzeCvAndJd({
      model: ollama.online ? ollama.model : null,
      jobTitle: jobTitle || jobId || 'Software Engineer',
      jd: jdText,
      cv: cvText,
      language,
    });
    setAnalysis(result);
    setAnalyzing(false);
  }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCamActive(true);
    } catch {
      setCamActive(false);
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
  }

  function speakAi(text) {
    lastAiSpeechRef.current = text;
    setLiveCaption(text);
    if (ttsMuted) {
      setAiStatus(micEnabledRef.current ? 'listening' : 'idle');
      aiStatusRef.current = micEnabledRef.current ? 'listening' : 'idle';
      if (micEnabledRef.current) ensureContinuousListening();
      return;
    }
    // Pause mic capture while AI speaks so laptop speakers never echo back into STT
    pauseRecognitionForTts();
    setAiStatus('speaking');
    aiStatusRef.current = 'speaking';
    speakText({
      text,
      language,
      voiceName,
      localTtsUrl,
      onStart: () => {
        pauseRecognitionForTts();
        setAiStatus('speaking');
        aiStatusRef.current = 'speaking';
      },
      onEnd: () => {
        const nextStatus = micEnabledRef.current ? 'listening' : 'idle';
        setAiStatus(nextStatus);
        aiStatusRef.current = nextStatus;
        // Wait 550ms acoustic tail cooldown before re-opening hands-free mic
        clearTimeout(resumeMicTimerRef.current);
        if (micEnabledRef.current) {
          resumeMicTimerRef.current = setTimeout(() => {
            if (micEnabledRef.current && aiStatusRef.current !== 'speaking' && !busyTurnRef.current) {
              ensureContinuousListening();
            }
          }, 550);
        }
      },
    });
  }

  async function joinCall() {
    let plan = analysis;
    if (!plan) {
      setAnalyzing(true);
      plan = await analyzeCvAndJd({
        model: ollama.online ? ollama.model : null,
        jobTitle: jobTitle || jobId || 'Software Engineer',
        jd: jdText,
        cv: cvText,
        language,
      });
      setAnalysis(plan);
      analysisRef.current = plan;
      setAnalyzing(false);
    }

    setSecondsLeft(120 * 60);
    setPhaseIdx(0);
    phaseIdxRef.current = 0;
    setQuestionRetries(0);
    retriesRef.current = 0;
    setLastTurnBadge(null);
    setScorecard(null);
    // Keep Mic & Camera OFF by default until candidate explicitly enables them
    stopCamera();
    stopListening();
    const opening = plan.openingQuestion;
    const initHist = [{ role: 'ai', text: opening, phase: 1 }];
    setHistory(initHist);
    historyRef.current = initHist;
    setStage('call');

    setTimeout(() => speakAi(opening), 350);
  }

  async function submitCandidateTurn(spokenText) {
    const clean = spokenText.trim();
    if (!clean || busyTurnRef.current) return;
    busyTurnRef.current = true;
    clearTimeout(silenceTimerRef.current);
    pendingSpeechRef.current = '';
    stopSpeaking();
    setUserLiveSpeech('');

    const curPhaseIdx = phaseIdxRef.current;
    const curAnalysis = analysisRef.current;
    const curPhase = curAnalysis?.phases?.[curPhaseIdx] || activePhase;
    const nextHist = [...historyRef.current, { role: 'user', text: clean, phase: curPhaseIdx + 1 }];
    setHistory(nextHist);
    historyRef.current = nextHist;
    setAiStatus('thinking');
    aiStatusRef.current = 'thinking';

    try {
      const turn = await nextInterviewTurn({
        model: ollama.online ? ollama.model : null,
        jobTitle: jobTitle || jobId || 'Software Engineer',
        jd: jdText,
        cv: cvText,
        analysis: curAnalysis,
        activePhase: curPhase,
        history: nextHist,
        currentRetries: retriesRef.current,
        language,
      });

      setQuestionRetries(turn.nextRetryCount);
      retriesRef.current = turn.nextRetryCount;
      setLastTurnBadge({
        verdict: turn.verdict,
        reason: turn.reason,
        retries: turn.nextRetryCount,
      });

      const updatedHist = [
        ...nextHist,
        {
          role: 'ai',
          text: turn.spokenReply,
          phase: curPhaseIdx + 1,
          verdict: turn.verdict,
          reason: turn.reason,
        },
      ];
      setHistory(updatedHist);
      historyRef.current = updatedHist;
      speakAi(turn.spokenReply);
    } finally {
      busyTurnRef.current = false;
    }
  }

  function ensureContinuousListening() {
    if (!micEnabledRef.current || recognitionRef.current) return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setDrawerOpen(true);
      micEnabledRef.current = false;
      setMicActive(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language === 'vi' ? 'vi-VN' : 'en-US';
    rec.interimResults = true;
    rec.continuous = true;

    rec.onstart = () => {
      setMicActive(true);
      if (aiStatusRef.current === 'idle') {
        setAiStatus('listening');
        aiStatusRef.current = 'listening';
      }
    };

    rec.onresult = (event) => {
      if (!micEnabledRef.current || busyTurnRef.current || aiStatusRef.current === 'speaking') return;
      let newlyFinal = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) newlyFinal += `${piece} `;
        else interim += piece;
      }

      if (newlyFinal.trim()) {
        pendingSpeechRef.current = `${pendingSpeechRef.current} ${newlyFinal}`.trim();
      }
      const liveText = `${pendingSpeechRef.current} ${interim}`.trim();
      if (!liveText || isEchoOfAi(liveText)) {
        if (isEchoOfAi(liveText)) {
          pendingSpeechRef.current = '';
          setUserLiveSpeech('');
        }
        return;
      }
      setUserLiveSpeech(liveText);

      // Auto-send after 1.7s of natural silence (no button click needed!)
      clearTimeout(silenceTimerRef.current);
      if (liveText.split(/\s+/).length >= 2) {
        silenceTimerRef.current = setTimeout(() => {
          const toSend = (pendingSpeechRef.current || liveText).trim();
          if (toSend && !isEchoOfAi(toSend) && micEnabledRef.current && !busyTurnRef.current) {
            submitCandidateTurn(toSend);
          }
        }, 1700);
      }
    };

    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        micEnabledRef.current = false;
        setMicActive(false);
        setDrawerOpen(true);
      }
    };

    rec.onend = () => {
      recognitionRef.current = null;
      // Keep hands-free continuous conversation alive automatically while Mic is ON (and AI is not speaking)!
      if (micEnabledRef.current && aiStatusRef.current !== 'speaking') {
        setTimeout(() => {
          if (micEnabledRef.current && aiStatusRef.current !== 'speaking' && !recognitionRef.current) {
            ensureContinuousListening();
          }
        }, 250);
      } else if (!micEnabledRef.current) {
        setMicActive(false);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      recognitionRef.current = null;
    }
  }

  function startListening() {
    micEnabledRef.current = true;
    setMicActive(true);
    pendingSpeechRef.current = '';
    if (aiStatusRef.current === 'speaking') {
      // Wait for AI to finish speaking (auto-resumes after 550ms cooldown)
      return;
    }
    setAiStatus('listening');
    aiStatusRef.current = 'listening';
    ensureContinuousListening();
  }

  function stopListening() {
    micEnabledRef.current = false;
    pauseRecognitionForTts();
    setMicActive(false);
    if (aiStatusRef.current === 'listening') {
      setAiStatus('idle');
      aiStatusRef.current = 'idle';
    }
  }

  function toggleMic() {
    if (micActive || micEnabledRef.current) stopListening();
    else startListening();
  }

  async function advancePhase() {
    const nextIdx = Math.min((analysis?.phases?.length || 4) - 1, phaseIdx + 1);
    setPhaseIdx(nextIdx);
    const nextP = analysis?.phases?.[nextIdx];
    if (!nextP) return;
    await submitCandidateTurn(
      language === 'vi'
        ? `Mình sẵn sàng chuyển sang phần ${nextP.title}.`
        : `I am ready to move on to ${nextP.title}.`
    );
  }

  async function endCallAndGrade() {
    stopSpeaking();
    stopListening();
    stopCamera();
    setStage('report');
    setGrading(true);
    const result = await gradeInterviewCall({
      model: ollama.online ? ollama.model : null,
      jobTitle: jobTitle || jobId || 'Software Engineer',
      jd: jdText,
      cv: cvText,
      analysis,
      history,
      language,
    });
    setScorecard(result);
    setGrading(false);
  }

  const hh = Math.floor(secondsLeft / 3600);
  const mm = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const clockStr = hh > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;

  // =========================================================================
  // STAGE 2: FULL-SCREEN GOOGLE-MEET STYLE ONLINE CALL ROOM
  // =========================================================================
  if (stage === 'call') {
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
            <button type="button" className="call-mini-btn" onClick={advancePhase} disabled={phaseIdx >= (analysis?.phases?.length || 4) - 1}>
              Next Phase ⏭
            </button>
          </div>
        </header>

        <div className={`call-main ${drawerOpen ? 'has-drawer' : ''}`}>
          {/* 2-Tile Video Call Stage */}
          <div className="call-grid">
            {/* Tile 1: AI Interviewer */}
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

            {/* Tile 2: Candidate Live Webcam */}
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

          {/* Optional Collapsible Transcript & Scratchpad Drawer */}
          {drawerOpen && (
            <aside className="call-drawer">
              <div className="call-drawer__head">
                <strong>Transcript &amp; Notes</strong>
                <button type="button" className="call-mini-btn" onClick={() => setDrawerOpen(false)}>✕</button>
              </div>
              <div className="call-transcript">
                {history.map((m, idx) => (
                  <div key={idx} className={`call-msg call-msg--${m.role}`}>
                    <small>{m.role === 'ai' ? 'Alex (AI)' : 'You'} · Phase {m.phase}</small>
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

        {/* Bottom Google-Meet Control Dock */}
        <footer className="call-dock">
          {aiStatus === 'speaking' && (
            <button
              type="button"
              className="dock-btn"
              onClick={() => {
                stopSpeaking();
                if (micEnabledRef.current) {
                  setAiStatus('listening');
                  aiStatusRef.current = 'listening';
                  ensureContinuousListening();
                } else {
                  setAiStatus('idle');
                  aiStatusRef.current = 'idle';
                }
              }}
            >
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
          <button
            type="button"
            className={`dock-btn ${camActive ? 'is-on' : ''}`}
            onClick={() => (camActive ? stopCamera() : startCamera())}
          >
            {camActive ? '📹 Camera On' : '📹 Camera Off'}
          </button>
          <button
            type="button"
            className={`dock-btn ${ttsMuted ? 'is-muted' : ''}`}
            onClick={() => {
              if (!ttsMuted) stopSpeaking();
              setTtsMuted((m) => !m);
            }}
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

  // =========================================================================
  // STAGE 3: POST-INTERVIEW HIRING SCORECARD
  // =========================================================================
  if (stage === 'report') {
    return (
      <div className="ed-page">
        <header className="ed-header">
          <div className="ed-container ed-header__inner">
            <a href="/" className="ed-brand">
              <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
              <div>
                <strong>Code to Scale</strong>
                <small>AI Interview Report</small>
              </div>
            </a>
            <div className="ed-header__right">
              <button type="button" className="ed-btn ed-btn--gold" onClick={() => setStage('setup')}>
                ↻ Start New Interview
              </button>
              <a href="/courses/system-design/" className="ed-btn ed-btn--teal">
                Study System Design →
              </a>
            </div>
          </div>
        </header>

        <main className="iv-container">
          {grading || !scorecard ? (
            <div className="iv-card" style={{ textAlign: 'center', padding: 48 }}>
              <h2>⏳ Grading Your 45-Minute Interview with {ollama.model || 'AI Rubric'}...</h2>
              <p>Analyzing technical depth, system design trade-offs, and JD alignment.</p>
            </div>
          ) : (
            <div className="iv-card">
              <div className="iv-report-head">
                <div>
                  <span className="ed-eyebrow-pill">HIRING COMMITTEE SCORECARD</span>
                  <h1>{jobTitle}</h1>
                  <p>{scorecard.summary}</p>
                </div>
                <div className="iv-score-badge">
                  <strong>{scorecard.overallScore}</strong>
                  <span>{scorecard.verdict}</span>
                </div>
              </div>

              <div className="iv-dims">
                {scorecard.dimensions.map((d) => (
                  <div key={d.name} className="iv-dim-card">
                    <div className="iv-dim-card__top">
                      <span>{d.name}</span>
                      <strong>{d.score}/100</strong>
                    </div>
                    <div className="iv-bar">
                      <div className="iv-bar__fill" style={{ width: `${d.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="iv-two-col">
                <div className="iv-subbox">
                  <h3>✓ Key Strengths</h3>
                  <ul>{scorecard.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </div>
                <div className="iv-subbox">
                  <h3>▲ Areas to Improve</h3>
                  <ul>{scorecard.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </div>
              </div>

              {scorecard.actionPlan?.length > 0 && (
                <div className="iv-subbox" style={{ marginBottom: 18 }}>
                  <h3>🎯 Recommended Next-Week Improvement Plan</h3>
                  <ul>{scorecard.actionPlan.map((step, i) => <li key={i}>{step}</li>)}</ul>
                </div>
              )}

              {scorecard.recommendedLessons?.length > 0 && (
                <div className="iv-subbox" style={{ marginBottom: 18 }}>
                  <h3>📚 Recommended Code to Scale Lessons &amp; Labs to Practice</h3>
                  <div className="iv-pills" style={{ marginTop: 8 }}>
                    {scorecard.recommendedLessons.map((l) => (
                      <a key={l.id} href={`/learn/${l.id}/`} className="iv-pill iv-pill--good" style={{ textDecoration: 'none' }}>
                        ▶ {l.title}
                      </a>
                    ))}
                    <a href="/sandbox.html" className="iv-pill iv-pill--warn" style={{ textDecoration: 'none' }}>
                      ⚡ Practice in 2D/3D Load-Test Lab
                    </a>
                  </div>
                </div>
              )}

              {history.length > 0 && (
                <details className="iv-subbox">
                  <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                    📝 Review Full Interview Transcript ({history.length} turns)
                  </summary>
                  <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                    {history.map((m, idx) => (
                      <div key={idx} style={{ fontSize: 13, lineHeight: 1.5 }}>
                        <strong>{m.role === 'ai' ? 'Alex (Interviewer)' : 'You (Candidate)'} [Phase {m.phase}]:</strong> {m.text}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  // =========================================================================
  // STAGE 1: JOB DISCOVERY + CV UPLOAD + 45-MIN MATCH ROADMAP
  // =========================================================================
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
            <a href="/interview/" className="is-active">AI Interview Call</a>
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
            Find a target job by keyword (or enter a Job ID &amp; JD), upload your CV, let local <strong>Qwen4</strong> score your CV–JD match and generate a full 120-minute 5-phase interview roadmap, then join a live voice/video call (Mic &amp; Camera off by default)!
          </p>
        </div>
      </section>

      <main className="iv-container">
        <div className="iv-setup-grid">
          {/* LEFT: STEP 1 — JOB SEARCH WORKFLOW OR DIRECT JOB ID / JD */}
          <section className="iv-card">
            <div className="iv-card__head">
              <h2>1. Select Target Job (Search or Job ID)</h2>
              <div className="iv-seg">
                <button type="button" className={jobMode === 'search' ? 'is-active' : ''} onClick={() => setJobMode('search')}>
                  🔍 Search Jobs
                </button>
                <button type="button" className={jobMode === 'direct' ? 'is-active' : ''} onClick={() => setJobMode('direct')}>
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
                      <small>{job.company} · {job.location}</small>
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
                    <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Senior Backend Engineer" />
                  </label>
                </div>
              </div>
            )}

            <label className="iv-field" style={{ marginTop: 12 }}>
              <span>Active Job Description ({jobId}) — edit or paste from Google Jobs</span>
              <textarea rows={6} value={jdText} onChange={(e) => { setJdText(e.target.value); setAnalysis(null); }} />
            </label>
          </section>

          {/* RIGHT: STEP 2 — UPLOAD CV + VOICE/TTS SETTINGS */}
          <section className="iv-card">
            <div className="iv-card__head">
              <h2>2. Upload CV &amp; Voice Call Setup</h2>
              <label className="iv-upload-btn">
                ↑ Upload PDF / TXT CV
                <input type="file" accept=".pdf,.txt,.md" onChange={handleCvUpload} hidden />
              </label>
            </div>
            {cvFileName && <div className="iv-file-note">Loaded file: <strong>{cvFileName}</strong></div>}

            <label className="iv-field">
              <span>Candidate CV / Resume Content (parsed automatically or paste here)</span>
              <textarea rows={7} value={cvText} onChange={(e) => { setCvText(e.target.value); setAnalysis(null); }} />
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
                    <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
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
              <button type="button" className="ed-btn ed-btn--teal ed-btn--lg" onClick={handleAnalyze} disabled={analyzing}>
                {analyzing ? '⏳ Analyzing with Qwen4...' : '⚡ Analyze CV–JD Match & Build 120m Plan'}
              </button>
              <button type="button" className="ed-btn ed-btn--gold ed-btn--lg" onClick={joinCall} disabled={analyzing}>
                📞 Join 120-Min AI Call →
              </button>
            </div>
          </section>
        </div>

        {/* ANALYSIS & 45-MIN ROADMAP PREVIEW */}
        {analysis && (
          <section className="iv-card iv-plan-card">
            <div className="iv-report-head">
              <div>
                <span className="ed-eyebrow-pill">AI CV–JD MATCH ANALYSIS · READY FOR CALL</span>
                <h2>{jobTitle} ({jobId})</h2>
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
                  {analysis.strengths.map((s, i) => <span key={i} className="iv-pill iv-pill--good">{s}</span>)}
                </div>
              </div>
              <div className="iv-subbox">
                <h3>▲ Skill Gaps (AI Will Probe)</h3>
                <div className="iv-pills">
                  {analysis.gaps.map((g, i) => <span key={i} className="iv-pill iv-pill--warn">{g}</span>)}
                </div>
              </div>
            </div>

            <div className="iv-phases">
              {analysis.phases.map((p) => (
                <div key={p.phase} className="iv-phase-card">
                  <small>PHASE {p.phase} · {p.mins} MIN</small>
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
