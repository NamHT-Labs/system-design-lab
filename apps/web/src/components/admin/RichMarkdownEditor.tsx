'use client';

import { useRef, useState } from 'react';
import MarkdownRenderer from '@/components/common/MarkdownRenderer';

const CODE_LANGUAGES = ['typescript', 'sql', 'go', 'python', 'javascript', 'yaml', 'bash', 'json'];

interface RichMarkdownEditorProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  minHeight?: number;
}

export default function RichMarkdownEditor({
  id,
  label,
  value,
  onChange,
  placeholder = 'Write formatted lesson content using Markdown or toolbar buttons...',
  minHeight = 220,
}: RichMarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>('split');
  const [codeLang, setCodeLang] = useState('typescript');

  function insertSnippet(before: string, after = '', fallbackText = 'text') {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${fallbackText}${after}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallbackText;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + selected.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  function insertCodeBlock() {
    const sampleByLang: Record<string, string> = {
      typescript: `async function reserveInventory(sku: string, qty: number) {\n  return redis.eval(ATOMIC_DECR_LUA, 1, sku, qty);\n}`,
      sql: `SELECT slug, title, difficulty\nFROM lessons\nWHERE module_index = 2\nORDER BY sort_order ASC;`,
      go: `func HealthHandler(w http.ResponseWriter, r *http.Request) {\n\tw.WriteHeader(http.StatusOK)\n}`,
      python: `async def rate_limit(user_id: str, limit: int = 100) -> bool:\n    return await redis.incr(f"rl:{user_id}") <= limit`,
      javascript: `const cacheHit = await redis.get(\`product:\${id}\`);`,
      yaml: `replicas: 3\nreadinessProbe:\n  httpGet:\n    path: /health/ready`,
      bash: `curl -i http://127.0.0.1:4000/api/v1/lessons/scalability`,
      json: `{\n  "status": "ok",\n  "p95LatencyMs": 18\n}`,
    };
    const sample = sampleByLang[codeLang] ?? '// Write code example here';
    const prefix = value && !value.endsWith('\n\n') ? '\n\n' : '';
    insertSnippet(`${prefix}\`\`\`${codeLang}\n`, '\n```\n', sample);
  }

  const toolBtnStyle: React.CSSProperties = {
    padding: '5px 9px',
    borderRadius: 6,
    border: '1px solid var(--ak-border)',
    background: 'var(--ak-surface)',
    color: 'var(--ak-text)',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {label && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <label htmlFor={id} style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ak-text)' }}>
            {label}
          </label>
          <div className="ak-pill-tabs" role="tablist" aria-label="Editor view mode">
            {(['write', 'split', 'preview'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                className={`ak-pill-tab ${mode === m ? 'is-active' : ''}`}
                onClick={() => setMode(m)}
              >
                {m === 'write' ? 'Write' : m === 'split' ? 'Split View' : 'Preview'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Rich Formatting & Code Block Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
          padding: '8px 10px',
          borderRadius: 10,
          background: 'var(--ak-surface-alt)',
          border: '1px solid var(--ak-border)',
        }}
      >
        <button type="button" style={toolBtnStyle} title="Heading 2" onClick={() => insertSnippet('\n## ', '\n', 'Section Heading')}>
          H2
        </button>
        <button type="button" style={toolBtnStyle} title="Heading 3" onClick={() => insertSnippet('\n### ', '\n', 'Sub-section')}>
          H3
        </button>
        <button type="button" style={toolBtnStyle} title="Bold" onClick={() => insertSnippet('**', '**', 'bold text')}>
          <strong>B</strong>
        </button>
        <button type="button" style={toolBtnStyle} title="Italic" onClick={() => insertSnippet('*', '*', 'italic text')}>
          <em>I</em>
        </button>
        <button type="button" style={toolBtnStyle} title="Inline Code" onClick={() => insertSnippet('`', '`', 'SELECT 1')}>
          {'</>'}
        </button>
        <button type="button" style={toolBtnStyle} title="Bullet List" onClick={() => insertSnippet('\n- ', '\n- Second point', 'First point')}>
          • List
        </button>
        <button type="button" style={toolBtnStyle} title="Numbered List" onClick={() => insertSnippet('\n1. ', '\n2. Next step', 'First step')}>
          1. Steps
        </button>
        <button type="button" style={toolBtnStyle} title="Callout / Quote" onClick={() => insertSnippet('\n> ', '\n', 'Production Tip: Always bound connection pools.')}>
          ❝ Callout
        </button>
        <button type="button" style={toolBtnStyle} title="Insert Link" onClick={() => insertSnippet('[', '](https://codetoscale.dev)', 'Reference Link')}>
          🔗 Link
        </button>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          <select
            aria-label="Code block language"
            value={codeLang}
            onChange={(e) => setCodeLang(e.target.value)}
            style={{
              ...toolBtnStyle,
              padding: '5px 8px',
            }}
          >
            {CODE_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ak-btn ak-btn--primary ak-btn--sm"
            onClick={insertCodeBlock}
          >
            + Code Block
          </button>
        </div>
      </div>

      {/* Editor & Live Preview Surface */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: mode === 'split' ? 'repeat(auto-fit, minmax(260px, 1fr))' : '1fr',
          gap: 12,
        }}
      >
        {(mode === 'write' || mode === 'split') && (
          <textarea
            ref={textareaRef}
            id={id}
            className="ak-input"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            style={{
              minHeight,
              fontFamily: 'var(--font-mono)',
              fontSize: 12.5,
              lineHeight: 1.65,
              resize: 'vertical',
            }}
          />
        )}

        {(mode === 'preview' || mode === 'split') && (
          <div
            style={{
              minHeight,
              padding: '14px 16px',
              borderRadius: 9,
              border: '1px solid var(--ak-border)',
              background: 'var(--ak-surface)',
              overflowY: 'auto',
              maxHeight: 460,
            }}
          >
            <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ak-muted)', marginBottom: 8 }}>
              Live Preview
            </div>
            <MarkdownRenderer content={value} />
          </div>
        )}
      </div>
    </div>
  );
}
