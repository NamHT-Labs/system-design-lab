'use client';

import { useState } from 'react';

const PRESETS = [
  { name: 'Flash-Sale Spike', dau: 20, reqsPerUser: 30, readPct: 90, payloadKb: 1.5, years: 3, replicas: 3, peakMult: 10 },
  { name: 'Fraud Pipeline', dau: 50, reqsPerUser: 25, readPct: 20, payloadKb: 2, years: 5, replicas: 3, peakMult: 4 },
  { name: 'LLM API Gateway', dau: 10, reqsPerUser: 40, readPct: 30, payloadKb: 12, years: 2, replicas: 3, peakMult: 4 },
  { name: 'Metrics Ingestion', dau: 100, reqsPerUser: 150, readPct: 10, payloadKb: 0.5, years: 2, replicas: 3, peakMult: 3 },
  { name: 'Collab CRDT Sync', dau: 30, reqsPerUser: 120, readPct: 50, payloadKb: 0.3, years: 5, replicas: 3, peakMult: 5 },
];

function formatNum(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return Math.round(n).toLocaleString('en-US');
}

function formatBytes(gb) {
  if (gb >= 1024 ** 3) return `${(gb / (1024 ** 3)).toFixed(2)} EB`;
  if (gb >= 1024 * 1024) return `${(gb / (1024 * 1024)).toFixed(2)} PB`;
  if (gb >= 1024) return `${(gb / 1024).toFixed(2)} TB`;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${(gb * 1024).toFixed(0)} MB`;
}

export default function CapacityEstimator() {
  const [dau, setDau] = useState(50); // millions
  const [reqsPerUser, setReqsPerUser] = useState(20);
  const [readPct, setReadPct] = useState(90);
  const [payloadKb, setPayloadKb] = useState(2);
  const [years, setYears] = useState(5);
  const [replicas, setReplicas] = useState(3);
  const [peakMult, setPeakMult] = useState(3);

  const totalReqsDay = dau * 1e6 * reqsPerUser;
  const avgQps = totalReqsDay / 86400;
  const peakQps = avgQps * peakMult;
  const readQps = avgQps * (readPct / 100);
  const writeQps = avgQps * ((100 - readPct) / 100);

  const dailyWrites = totalReqsDay * ((100 - readPct) / 100);
  const dailyStorageGb = (dailyWrites * payloadKb) / (1024 * 1024);
  const totalStorageGb = dailyStorageGb * 365 * years * replicas;
  const cacheRamGb = (totalReqsDay * (readPct / 100) * 0.2 * payloadKb) / (1024 * 1024);
  const bandwidthMbps = (peakQps * payloadKb * 8) / 1024; // Mbps

  const applyPreset = (p) => {
    setDau(p.dau);
    setReqsPerUser(p.reqsPerUser);
    setReadPct(p.readPct);
    setPayloadKb(p.payloadKb);
    setYears(p.years);
    setReplicas(p.replicas);
    setPeakMult(p.peakMult);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="paper-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0 }}>Back-of-the-Envelope Capacity Estimator</h2>
            <p className="lesson-head__sub" style={{ marginTop: 4 }}>
              Plug in traffic assumptions to compute QPS, Storage, Bandwidth, and Cache RAM instantly during interview prep.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {PRESETS.map((p) => (
              <button key={p.name} className="btn-pop" style={{ height: 30, padding: '0 10px', fontSize: 12 }} onClick={() => applyPreset(p)}>
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="calc-grid">
          <label className="calc-field">
            <span>Daily Active Users (Millions): <strong>{dau}M</strong></span>
            <input type="range" min={1} max={500} value={dau} onChange={(e) => setDau(Number(e.target.value))} />
          </label>
          <label className="calc-field">
            <span>Requests / User / Day: <strong>{reqsPerUser}</strong></span>
            <input type="range" min={1} max={200} value={reqsPerUser} onChange={(e) => setReqsPerUser(Number(e.target.value))} />
          </label>
          <label className="calc-field">
            <span>Read Ratio: <strong>{readPct}% Read / {100 - readPct}% Write</strong></span>
            <input type="range" min={10} max={99} value={readPct} onChange={(e) => setReadPct(Number(e.target.value))} />
          </label>
          <label className="calc-field">
            <span>Avg Payload Size (KB): <strong>{payloadKb} KB</strong></span>
            <input type="number" min={0.1} max={50000} step={0.5} value={payloadKb} onChange={(e) => setPayloadKb(Math.max(0.1, Number(e.target.value) || 0.1))} />
          </label>
          <label className="calc-field">
            <span>Retention Horizon: <strong>{years} years</strong></span>
            <input type="range" min={1} max={10} value={years} onChange={(e) => setYears(Number(e.target.value))} />
          </label>
          <label className="calc-field">
            <span>Peak Traffic Multiplier: <strong>{peakMult}x</strong> (RF={replicas}x)</span>
            <input type="range" min={2} max={10} value={peakMult} onChange={(e) => setPeakMult(Number(e.target.value))} />
          </label>
        </div>
      </div>

      <div className="est-strip">
        <div className="est-card">
          <div className="chip__label">AVERAGE QPS</div>
          <div className="est-card__val">{formatNum(avgQps)} / s</div>
          <div className="est-card__sub">Read {formatNum(readQps)} · Write {formatNum(writeQps)}</div>
        </div>
        <div className="est-card">
          <div className="chip__label">PEAK QPS ({peakMult}x)</div>
          <div className="est-card__val" style={{ color: 'var(--brand-cyan)' }}>{formatNum(peakQps)} / s</div>
          <div className="est-card__sub">Design autoscaling for this target</div>
        </div>
        <div className="est-card">
          <div className="chip__label">{years}-YEAR STORAGE (RF {replicas}x)</div>
          <div className="est-card__val">{formatBytes(totalStorageGb)}</div>
          <div className="est-card__sub">Daily raw: {formatBytes(dailyStorageGb)} / day</div>
        </div>
        <div className="est-card">
          <div className="chip__label">CACHE RAM (80/20 RULE)</div>
          <div className="est-card__val" style={{ color: 'var(--good-val)' }}>{formatBytes(cacheRamGb)}</div>
          <div className="est-card__sub">Peak BW: {bandwidthMbps >= 1000 ? `${(bandwidthMbps / 1000).toFixed(2)} Gbps` : `${bandwidthMbps.toFixed(0)} Mbps`}</div>
        </div>
      </div>
    </div>
  );
}
