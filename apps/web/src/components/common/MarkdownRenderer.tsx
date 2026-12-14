'use client';

import { useState, type ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null = tokenRegex.exec(text);
  let key = 0;

  while (match !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`b-${key}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${key}`}
          style={{
            padding: '2px 6px',
            borderRadius: 5,
            fontSize: '0.88em',
            fontFamily: 'var(--font-mono)',
            background: 'rgba(77, 68, 181, 0.12)',
            color: '#4d44b5',
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={`i-${key}`}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const label = linkMatch?.[1] ?? token;
      const href = linkMatch?.[2] ?? '';
      const safeHref =
        href.startsWith('https://') || href.startsWith('http://') || href.startsWith('/') ? href : '#';
      parts.push(
        <a
          key={`a-${key}`}
          href={safeHref}
          target={safeHref.startsWith('http') ? '_blank' : undefined}
          rel={safeHref.startsWith('http') ? 'noopener noreferrer' : undefined}
          style={{ color: '#4d44b5', fontWeight: 600, textDecoration: 'underline' }}
        >
          {label}
        </a>
      );
    }
    key += 1;
    lastIdx = match.index + token.length;
    match = tokenRegex.exec(text);
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

export function CodeBlockCard({
  code,
  language = 'text',
  title,
}: {
  code: string;
  language?: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      style={{
        margin: '14px 0',
        borderRadius: 11,
        overflow: 'hidden',
        border: '1px solid #2a3152',
        background: '#13172b',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 14px',
          background: '#1d2340',
          borderBottom: '1px solid #2a3152',
          fontSize: 11.5,
          color: '#cbd5f5',
          fontFamily: 'var(--font-mono)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(108, 99, 224, 0.25)',
              color: '#c4bfff',
              fontWeight: 700,
              textTransform: 'uppercase',
              fontSize: 10.5,
            }}
          >
            {language || 'code'}
          </span>
          {title && <span style={{ fontWeight: 600, color: '#ffffff' }}>{title}</span>}
        </div>
        <button
          type="button"
          onClick={() => void handleCopy()}
          style={{
            border: '1px solid rgba(255,255,255,0.18)',
            background: copied ? '#3ac977' : 'rgba(255,255,255,0.06)',
            color: '#ffffff',
            borderRadius: 6,
            padding: '3px 10px',
            fontSize: 11,
            fontWeight: 600,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <pre
        style={{
          margin: 0,
          padding: '14px 16px',
          overflowX: 'auto',
          fontSize: 13,
          lineHeight: 1.6,
          color: '#eef2ff',
          fontFamily: 'var(--font-mono)',
        }}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function MarkdownRenderer({ content }: { content: string }) {
  if (!content || !content.trim()) {
    return <p style={{ opacity: 0.65, fontStyle: 'italic', margin: 0 }}>No content yet.</p>;
  }

  // Split by fenced code blocks ```lang\n...\n```
  const segments = content.split(/(```[a-zA-Z0-9_-]*\n[\s\S]*?```)/g);
  const elements: ReactNode[] = [];

  segments.forEach((seg, segIdx) => {
    if (!seg) return;
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const firstNewline = seg.indexOf('\n');
      const lang = firstNewline > 3 ? seg.slice(3, firstNewline).trim() : 'text';
      const code = firstNewline > -1 ? seg.slice(firstNewline + 1, -3).replace(/\n$/, '') : seg.slice(3, -3);
      elements.push(<CodeBlockCard key={`code-${segIdx}`} language={lang} code={code} />);
      return;
    }

    const blocks = seg.trim().split(/\n\n+/);
    blocks.forEach((rawBlock, bIdx) => {
      const block = rawBlock.trim();
      if (!block) return;
      const k = `b-${segIdx}-${bIdx}`;

      if (block.startsWith('### ')) {
        elements.push(
          <h3 key={k} style={{ fontSize: 18, fontWeight: 700, margin: '18px 0 8px' }}>
            {renderInline(block.slice(4))}
          </h3>
        );
        return;
      }
      if (block.startsWith('## ')) {
        elements.push(
          <h2 key={k} style={{ fontSize: 22, fontWeight: 700, margin: '20px 0 10px' }}>
            {renderInline(block.slice(3))}
          </h2>
        );
        return;
      }
      if (block.startsWith('# ')) {
        elements.push(
          <h1 key={k} style={{ fontSize: 25, fontWeight: 700, margin: '20px 0 10px' }}>
            {renderInline(block.slice(2))}
          </h1>
        );
        return;
      }

      if (block.startsWith('> ')) {
        const quoteText = block
          .split('\n')
          .map((l) => l.replace(/^>\s?/, ''))
          .join('\n');
        elements.push(
          <blockquote
            key={k}
            style={{
              margin: '12px 0',
              padding: '12px 16px',
              borderLeft: '4px solid #4d44b5',
              background: 'rgba(77, 68, 181, 0.08)',
              borderRadius: '0 8px 8px 0',
              fontSize: 13.5,
              lineHeight: 1.65,
            }}
          >
            {renderInline(quoteText)}
          </blockquote>
        );
        return;
      }

      const lines = block.split('\n');
      if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
        elements.push(
          <ul key={k} style={{ margin: '10px 0', paddingLeft: 20, display: 'grid', gap: 6, fontSize: 14, lineHeight: 1.65 }}>
            {lines.map((l, li) => (
              <li key={li}>{renderInline(l.trim().replace(/^[-*]\s+/, ''))}</li>
            ))}
          </ul>
        );
        return;
      }

      if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
        elements.push(
          <ol key={k} style={{ margin: '10px 0', paddingLeft: 22, display: 'grid', gap: 6, fontSize: 14, lineHeight: 1.65 }}>
            {lines.map((l, li) => (
              <li key={li}>{renderInline(l.trim().replace(/^\d+\.\s+/, ''))}</li>
            ))}
          </ol>
        );
        return;
      }

      elements.push(
        <p key={k} style={{ margin: '0 0 12px', fontSize: 14.5, lineHeight: 1.75, whiteSpace: 'pre-line' }}>
          {renderInline(block)}
        </p>
      );
    });
  });

  return <div>{elements}</div>;
}
