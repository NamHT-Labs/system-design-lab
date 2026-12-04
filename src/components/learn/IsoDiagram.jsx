'use client';

const NODE_STYLES = {
  users: { top: '#e2ecf8', side: '#c5d7ee', darkTop: '#1b2842', darkSide: '#121c30' },
  lb: { top: '#cffafe', side: '#a5f3fc', darkTop: '#113a4d', darkSide: '#0b2838' },
  server: { top: '#dbeafe', side: '#bfdbfe', darkTop: '#1b2f54', darkSide: '#12213d' },
  db: { top: '#ede9fe', side: '#ddd6fe', darkTop: '#2e2254', darkSide: '#20163d' },
  cache: { top: '#ccfbf1', side: '#99f6e4', darkTop: '#133d3c', darkSide: '#0c2b2a' },
  queue: { top: '#e0e7ff', side: '#c7d2fe', darkTop: '#262b5c', darkSide: '#191d42' },
  cdn: { top: '#d1fae5', side: '#a7f3d0', darkTop: '#133b32', darkSide: '#0c2922' },
  gateway: { top: '#e0f2fe', side: '#bae6fd', darkTop: '#14334d', darkSide: '#0d2336' },
  dns: { top: '#cffafe', side: '#a5f3fc', darkTop: '#123647', darkSide: '#0b2430' },
  storage: { top: '#f3e8ff', side: '#e9d5ff', darkTop: '#32204f', darkSide: '#221438' },
  worker: { top: '#ccfbf1', side: '#99f6e4', darkTop: '#143d39', darkSide: '#0d2b28' },
  shield: { top: '#ffe4e6', side: '#fecdd3', darkTop: '#4a1d2c', darkSide: '#33121e' },
  monitor: { top: '#dbeafe', side: '#bfdbfe', darkTop: '#19304f', darkSide: '#112138' },
  stream: { top: '#e0e7ff', side: '#c7d2fe', darkTop: '#282a59', darkSide: '#1b1d40' },
};

const HOT_STYLE = { top: '#ffe4e6', side: '#fda4af', darkTop: '#591c2a', darkSide: '#3d111c' };
const WARN_STYLE = { top: '#fef3c7', side: '#fde68a', darkTop: '#4f3a15', darkSide: '#38280d' };
const DOWN_STYLE = { top: '#e2e8f0', side: '#cbd5e1', darkTop: '#1f2633', darkSide: '#151a24' };

function NodeGlyph({ type, x, y }) {
  const stroke = 'var(--ink)';
  switch (type) {
    case 'lb':
      return (
        <g transform={`translate(${x}, ${y})`} stroke={stroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
          <circle cx="-10" cy="0" r="2.2" fill={stroke} />
          <path d="M-7 0 H1 M1 0 L9 -6 M1 0 L9 0 M1 0 L9 6" />
          <circle cx="10" cy="-6" r="1.8" fill={stroke} />
          <circle cx="10" cy="0" r="1.8" fill={stroke} />
          <circle cx="10" cy="6" r="1.8" fill={stroke} />
        </g>
      );
    case 'db':
    case 'storage':
      return (
        <g transform={`translate(${x}, ${y})`} stroke={stroke} strokeWidth="1.5" fill="none">
          <ellipse cx="0" cy="-6" rx="10" ry="3.5" />
          <path d="M-10 -6 V5 C-10 7.2 10 7.2 10 5 V-6" />
          <path d="M-10 -0.5 C-10 1.6 10 1.6 10 -0.5" />
        </g>
      );
    case 'cache':
      return (
        <g transform={`translate(${x}, ${y})`} stroke={stroke} strokeWidth="1.6" fill="none" strokeLinejoin="round">
          <path d="M2 -9 L-7 1 H0 L-2 9 L7 -1 H0 Z" fill="var(--sheet)" />
        </g>
      );
    case 'queue':
    case 'stream':
      return (
        <g transform={`translate(${x}, ${y})`} stroke={stroke} strokeWidth="1.5" fill="none">
          <rect x="-11" y="-5" width="6" height="10" rx="1.5" />
          <rect x="-3" y="-5" width="6" height="10" rx="1.5" />
          <rect x="5" y="-5" width="6" height="10" rx="1.5" />
        </g>
      );
    case 'cdn':
    case 'dns':
      return (
        <g transform={`translate(${x}, ${y})`} stroke={stroke} strokeWidth="1.5" fill="none">
          <circle cx="0" cy="0" r="8.5" />
          <ellipse cx="0" cy="0" rx="4" ry="8.5" />
          <path d="M-8.5 0 H8.5" />
        </g>
      );
    case 'shield':
      return (
        <g transform={`translate(${x}, ${y})`} stroke={stroke} strokeWidth="1.6" fill="none" strokeLinejoin="round">
          <path d="M0 -9 L8 -5.5 V1 C8 5.5 4.5 8 0 9.5 C-4.5 8 -8 5.5 -8 1 V-5.5 Z" />
          <path d="M-3 0.5 L-0.8 2.8 L3.5 -2" />
        </g>
      );
    case 'monitor':
      return (
        <g transform={`translate(${x}, ${y})`} stroke={stroke} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-10" y="-7" width="20" height="14" rx="2.5" />
          <path d="M-7 2 L-3 -2 L1 1 L5 -4 L7 -1" />
        </g>
      );
    default:
      return (
        <g transform={`translate(${x}, ${y})`} stroke={stroke} strokeWidth="1.5" fill="none">
          <rect x="-10" y="-7" width="20" height="6" rx="1.5" />
          <rect x="-10" y="1" width="20" height="6" rx="1.5" />
          <circle cx="-6" cy="-4" r="1" fill={stroke} />
          <circle cx="-6" cy="4" r="1" fill={stroke} />
          <line x1="-1" y1="-4" x2="6" y2="-4" />
          <line x1="-1" y1="4" x2="6" y2="4" />
        </g>
      );
  }
}

function UsersCluster({ node, dark, selected, onSelect }) {
  const { x, y, label, sub } = node;
  const people = [
    [-26, -6, '#c5b4e3'],
    [-10, -14, '#a7d7b8'],
    [6, -6, '#f2c18d'],
    [-18, 4, '#a6c8e8'],
    [-2, -3, '#e8a9a9'],
    [14, 4, '#d9e3a8'],
    [-6, 12, '#f0d58c'],
    [8, 12, '#b7d4ec'],
  ];
  return (
    <g
      className="iso-node"
      transform={`translate(${x}, ${y})`}
      onClick={() => onSelect(node)}
      style={{ cursor: 'pointer' }}
    >
      {/* Isometric platform */}
      <path
        d="M -62 6 L 0 -26 L 62 6 L 0 38 Z"
        fill={dark ? '#2e2923' : '#e3d9cc'}
        stroke="var(--ink)"
        strokeWidth={selected ? 2.4 : 1.5}
        transform="translate(0, 8)"
      />
      <path
        d="M -62 6 L 0 -26 L 62 6 L 0 38 Z"
        fill={dark ? '#3a342c' : '#f4ece1'}
        stroke="var(--ink)"
        strokeWidth={selected ? 2.4 : 1.5}
      />
      {/* People glyphs */}
      {people.map(([px, py, col], i) => (
        <g key={i} transform={`translate(${px}, ${py - 6})`}>
          <rect x="-4" y="0" width="8" height="11" rx="3" fill={col} stroke="var(--ink)" strokeWidth="1.2" />
          <circle cx="0" cy="-4" r="3.4" fill={col} stroke="var(--ink)" strokeWidth="1.2" />
        </g>
      ))}
      {/* Pill label below */}
      <g transform="translate(0, 56)">
        <rect
          x="-56"
          y="-11"
          width="112"
          height="22"
          rx="11"
          fill="var(--sheet)"
          stroke="var(--ink)"
          strokeWidth="1.4"
        />
        <text
          x="0"
          y="3.5"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          fill="var(--ink)"
          fontFamily="var(--font-mono)"
        >
          {sub || label}
        </text>
      </g>
    </g>
  );
}

function IsoBlock({ node, dark, selected, onSelect }) {
  if (node.type === 'users') {
    return <UsersCluster node={node} dark={dark} selected={selected} onSelect={onSelect} />;
  }

  const base =
    node.status === 'hot'
      ? HOT_STYLE
      : node.status === 'warn'
        ? WARN_STYLE
        : node.status === 'down'
          ? DOWN_STYLE
          : NODE_STYLES[node.type] || NODE_STYLES.server;

  const topFill = dark ? base.darkTop : base.top;
  const sideFill = dark ? base.darkSide : base.side;
  const { x, y, label, badge, alert, status, tag } = node;

  const pillColor =
    status === 'hot' || status === 'down'
      ? '#e5534b'
      : status === 'warn'
        ? '#e8a33a'
        : '#4caf50';

  const lines = label.split('\n');

  return (
    <g
      transform={`translate(${x}, ${y})`}
      onClick={() => onSelect(node)}
      style={{ cursor: 'pointer', opacity: status === 'down' ? 0.65 : 1 }}
    >
      {/* Drop shadow */}
      <path
        d="M -54 5 L 0 -24 L 54 5 L 0 34 Z"
        fill="#00000014"
        transform="translate(2, 26)"
      />
      {/* Isometric side extrusion */}
      <path
        d="M -54 0 L -54 20 Q -54 26 -48 29 L -4 51 Q 0 53 4 51 L 48 29 Q 54 26 54 20 L 54 0 L 0 28 Z"
        fill={sideFill}
        stroke="var(--ink)"
        strokeWidth={selected ? 2.4 : 1.6}
        strokeLinejoin="round"
      />
      {/* Top isometric face */}
      <path
        d="M -51 -2 L -4 -26 Q 0 -28 4 -26 L 51 -2 Q 56 0.5 51 3 L 4 27 Q 0 29 -4 27 L -51 3 Q -56 0.5 -51 -2 Z"
        fill={topFill}
        stroke="var(--ink)"
        strokeWidth={selected ? 2.4 : 1.6}
        strokeLinejoin="round"
      />

      {/* Icon */}
      <NodeGlyph type={node.type} x={0} y={lines.length > 1 ? -15 : -10} />

      {/* Node Label */}
      {lines.map((line, i) => (
        <text
          key={i}
          x="0"
          y={(lines.length > 1 ? 8 : 13) + i * 12}
          textAnchor="middle"
          fontSize="11.2"
          fontWeight="700"
          fill="var(--ink)"
          fontFamily="var(--font-sans)"
        >
          {line}
        </text>
      ))}

      {/* Optional bottom pill tag (like "round robin") */}
      {tag && (
        <g transform="translate(0, 64)">
          <rect
            x={-(tag.length * 3.8 + 16)}
            y="-11"
            width={tag.length * 7.6 + 32}
            height="22"
            rx="11"
            fill="var(--sheet)"
            stroke="var(--ink)"
            strokeWidth="1.3"
          />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill="var(--ink)"
            fontFamily="var(--font-mono)"
          >
            {tag}
          </text>
        </g>
      )}

      {/* Top status/CPU badge */}
      {badge && (() => {
        const badgeW = Math.max(84, badge.length * 7.1 + 28);
        return (
          <g transform="translate(0, -40)">
            <rect
              x={-badgeW / 2}
              y="-11"
              width={badgeW}
              height="22"
              rx="11"
              fill="var(--sheet)"
              stroke="var(--ink)"
              strokeWidth="1.3"
            />
            <circle cx={-badgeW / 2 + 11} cy="0" r="3.6" fill={pillColor} />
            <text
              x="6"
              y="4"
              textAnchor="middle"
              fontSize="10.4"
              fontWeight="800"
              fill="var(--ink)"
              fontFamily="var(--font-mono)"
            >
              {badge}
            </text>
          </g>
        );
      })()}

      {/* Optional red alert pill above badge */}
      {alert && (
        <g transform={`translate(0, ${badge ? -66 : -42})`}>
          <rect
            x={-(alert.length * 3.9 + 14)}
            y="-11"
            width={alert.length * 7.8 + 28}
            height="22"
            rx="11"
            fill="var(--warn-bg)"
            stroke="var(--bad-bar)"
            strokeWidth="1.4"
          />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="800"
            fill="var(--warn-ink)"
            fontFamily="var(--font-mono)"
          >
            {alert}
          </text>
        </g>
      )}
    </g>
  );
}

export default function IsoDiagram({
  nodes = [],
  edges = [],
  zones = [],
  viewBox = '0 0 820 460',
  dark = false,
  paused = false,
  replayKey = 0,
  selectedNodeId = null,
  onSelectNode = () => {},
}) {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  return (
    <>
      {/* Isometric diamond background grid */}
      <svg className="stage__grid" aria-hidden="true">
        <defs>
          <pattern id="iso-grid" patternUnits="userSpaceOnUse" x="0" y="-7" width="28" height="14">
            <path
              d="M0 7 L14 0 L28 7 L14 14 Z"
              fill="none"
              stroke="var(--iso-grid)"
              strokeOpacity="var(--iso-grid-opacity)"
              strokeWidth="0.8"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#iso-grid)" />
      </svg>

      {/* Main Isometric Architecture SVG */}
      <svg
        className="stage__svg"
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Isometric architecture diagram"
      >
        <defs>
          <marker
            id="iso-arrow"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0 1 L7 4 L0 7 Z" fill="var(--brand-cyan)" />
          </marker>
          <marker
            id="iso-arrow-fail"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0 1 L7 4 L0 7 Z" fill="#e5534b" />
          </marker>
          <marker
            id="iso-arrow-health"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0 1 L7 4 L0 7 Z" fill="#4caf50" />
          </marker>
        </defs>

        {/* Optional Architectural Layer Zones */}
        {zones.map((z, i) => (
          <g key={`zone-${i}`}>
            <rect
              x={z.x}
              y={z.y}
              width={z.w}
              height={z.h}
              rx="14"
              fill={dark ? 'rgba(34, 211, 238, 0.035)' : 'rgba(2, 132, 199, 0.04)'}
              stroke={dark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.16)'}
              strokeWidth="1.2"
              strokeDasharray="6 5"
            />
            <text
              x={z.x + 12}
              y={z.y + 18}
              fontSize="10"
              fontWeight="800"
              letterSpacing="0.08em"
              fill="var(--brand-cyan)"
              fontFamily="var(--font-mono)"
            >
              {z.label}
            </text>
          </g>
        ))}

        {/* Directed Edges & Animated Request Particles */}
        {edges.map((edge, idx) => {
          const a = byId[edge.from];
          const b = byId[edge.to];
          if (!a || !b) return null;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          const startPad = a.type === 'users' ? 42 : 34;
          const endPad = b.type === 'users' ? 42 : 38;
          const x1 = a.x + (dx / dist) * startPad;
          const y1 = a.y + (dy / dist) * startPad;
          const x2 = b.x - (dx / dist) * endPad;
          const y2 = b.y - (dy / dist) * endPad;

          // Subtle isometric curve midpoint
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - (edge.curve || 0);
          const pathId = `edge-path-${replayKey}-${idx}`;
          const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;

          const isFail = edge.kind === 'fail';
          const isHealth = edge.kind === 'health';
          const isHeavy = edge.kind === 'heavy';
          const strokeColor = isFail ? '#fb7185' : isHealth ? '#2dd4bf' : 'var(--brand-cyan)';
          const particleColor = isFail
            ? '#fb7185'
            : isHealth
              ? '#2dd4bf'
              : isHeavy
                ? '#fbbf24'
                : '#38bdf8';

          const dur = isHeavy ? '2.2s' : isHealth ? '2.6s' : '1.5s';

          return (
            <g key={`${replayKey}-${idx}`}>
              <path
                id={pathId}
                d={d}
                fill="none"
                stroke={strokeColor}
                strokeWidth={edge.active ? 2.2 : 1.5}
                strokeDasharray={isHealth || isFail ? '5 4' : undefined}
                markerEnd={
                  isFail
                    ? 'url(#iso-arrow-fail)'
                    : isHealth
                      ? 'url(#iso-arrow-health)'
                      : 'url(#iso-arrow)'
                }
                opacity={edge.dim ? 0.35 : 0.9}
              />

              {edge.label && (
                <g transform={`translate(${mx}, ${my - 8})`}>
                  <rect
                    x={-(edge.label.length * 3.1 + 7)}
                    y="-8"
                    width={edge.label.length * 6.2 + 14}
                    height="15"
                    rx="5"
                    fill="var(--stage-bg)"
                    stroke="var(--line-strong)"
                    strokeWidth="0.9"
                  />
                  <text
                    x="0"
                    y="2.5"
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill="var(--muted)"
                    fontFamily="var(--font-mono)"
                  >
                    {edge.label}
                  </text>
                </g>
              )}

              {/* Animated packet */}
              {!paused && !edge.static && (
                isHeavy ? (
                  <rect
                    x="-4.5"
                    y="-4.5"
                    width="9"
                    height="9"
                    rx="2"
                    fill={particleColor}
                    stroke="var(--ink)"
                    strokeWidth="1.2"
                  >
                    <animateMotion dur={dur} repeatCount="indefinite" begin={`${(idx % 3) * 0.35}s`}>
                      <mpath href={`#${pathId}`} />
                    </animateMotion>
                  </rect>
                ) : (
                  <circle
                    r={isFail ? 4.5 : 4}
                    fill={particleColor}
                    stroke="var(--ink)"
                    strokeWidth="1.2"
                  >
                    <animateMotion dur={dur} repeatCount="indefinite" begin={`${(idx % 3) * 0.28}s`}>
                      <mpath href={`#${pathId}`} />
                    </animateMotion>
                  </circle>
                )
              )}
            </g>
          );
        })}

        {/* Isometric Nodes (sorted by Y for proper 2.5D painter's order) */}
        {[...nodes]
          .sort((a, b) => a.y - b.y)
          .map((node) => (
            <IsoBlock
              key={node.id}
              node={node}
              dark={dark}
              selected={selectedNodeId === node.id}
              onSelect={onSelectNode}
            />
          ))}
      </svg>
    </>
  );
}
