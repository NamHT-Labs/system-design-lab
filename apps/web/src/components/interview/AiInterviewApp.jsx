'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_JOBS } from '@/data/interviewJobs';
import { extractCvTextFromFile } from '@/lib/cvParser';
import { readStorage, writeStorage } from '@/lib/storage';
import { fetchDynamicInterviewJobs, saveInterviewSession } from '@/lib/apiClient';
import {
  analyzeCvAndJd,
  detectLocalOllama,
  gradeInterviewCall,
  nextInterviewTurn,
  speakText,
  stopSpeaking,
} from '@/lib/interviewAi';
import SetupStage from './SetupStage';
import CallRoomStage from './CallRoomStage';
import ReportStage from './ReportStage';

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
  const [jobCatalog, setJobCatalog] = useState(SAMPLE_JOBS);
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
    fetchDynamicInterviewJobs().then((remote) => {
      if (remote && remote.length > 0) {
        setJobCatalog(
          remote.map((j) => ({
            id: j.id,
            title: j.title,
            company: j.company,
            location: j.location,
            level: j.level,
            jd: j.jdText,
            tags: j.tags,
          }))
        );
      }
    });
  }, []);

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

  const filteredJobs = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return jobCatalog;
    return jobCatalog.filter((j) => `${j.title} ${j.company} ${j.jd} ${(j.tags || []).join(' ')}`.toLowerCase().includes(q));
  }, [keyword, jobCatalog]);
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
    void saveInterviewSession({
      learnerId: readStorage('learner-id', 'local-learner'),
      jobId: jobId || 'CUSTOM',
      jobTitle: jobTitle || 'Software Engineer',
      language: language === 'vi' ? 'vi' : 'en',
      matchScore: analysis?.matchScore ?? 75,
      overallScore: result?.overallScore,
      verdict: result?.verdict,
      transcript: history,
      scorecard: result,
    });
  }

  const hh = Math.floor(secondsLeft / 3600);
  const mm = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const clockStr = hh > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;

  if (stage === 'call') {
    return (
      <CallRoomStage
        jobId={jobId}
        jobTitle={jobTitle}
        analysis={analysis}
        phaseIdx={phaseIdx}
        activePhase={activePhase}
        lastTurnBadge={lastTurnBadge}
        clockStr={clockStr}
        ollama={ollama}
        advancePhase={advancePhase}
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
        aiStatus={aiStatus}
        liveCaption={liveCaption}
        micActive={micActive}
        camActive={camActive}
        videoRef={videoRef}
        userLiveSpeech={userLiveSpeech}
        history={history}
        manualInput={manualInput}
        setManualInput={setManualInput}
        submitCandidateTurn={submitCandidateTurn}
        notes={notes}
        setNotes={setNotes}
        onInterruptAi={() => {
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
        toggleMic={toggleMic}
        toggleCamera={() => (camActive ? stopCamera() : startCamera())}
        ttsMuted={ttsMuted}
        toggleTtsMute={() => {
          if (!ttsMuted) stopSpeaking();
          setTtsMuted((m) => !m);
        }}
        endCallAndGrade={endCallAndGrade}
      />
    );
  }

  if (stage === 'report') {
    return (
      <ReportStage
        jobTitle={jobTitle}
        ollama={ollama}
        grading={grading}
        scorecard={scorecard}
        history={history}
        onRestart={() => setStage('setup')}
      />
    );
  }

  return (
    <SetupStage
      dark={dark}
      toggleTheme={toggleTheme}
      ollama={ollama}
      jobMode={jobMode}
      setJobMode={setJobMode}
      keyword={keyword}
      setKeyword={setKeyword}
      filteredJobs={filteredJobs}
      jobId={jobId}
      setJobId={setJobId}
      jobTitle={jobTitle}
      setJobTitle={setJobTitle}
      jdText={jdText}
      onChangeJd={(value) => {
        setJdText(value);
        setAnalysis(null);
      }}
      pickSampleJob={pickSampleJob}
      cvFileName={cvFileName}
      handleCvUpload={handleCvUpload}
      cvText={cvText}
      onChangeCv={(value) => {
        setCvText(value);
        setAnalysis(null);
      }}
      language={language}
      setLanguage={setLanguage}
      voiceName={voiceName}
      setVoiceName={setVoiceName}
      filteredVoices={filteredVoices}
      localTtsUrl={localTtsUrl}
      setLocalTtsUrl={setLocalTtsUrl}
      analyzing={analyzing}
      handleAnalyze={handleAnalyze}
      joinCall={joinCall}
      analysis={analysis}
    />
  );
}
