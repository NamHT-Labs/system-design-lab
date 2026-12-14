/**
 * Zero-dependency client-side CV file text extractor.
 * Supports .txt, .md, .json, and basic .pdf text extraction directly in browser.
 */
export async function extractCvTextFromFile(file) {
  if (!file) return '';
  const name = (file.name || '').toLowerCase();

  if (name.endsWith('.txt') || name.endsWith('.md') || name.endsWith('.csv') || file.type.startsWith('text/')) {
    return (await file.text()).trim();
  }

  // Lightweight browser-side PDF text extraction (extracts readable literal strings from PDF streams)
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const raw = new TextDecoder('latin1').decode(bytes);

  const chunks = [];
  // Extract text inside PDF (...) text operators (Tj / TJ)
  const regex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|')/g;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    const cleaned = match[1]
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, ' ')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');
    if (/[a-zA-Z0-9]{2,}/.test(cleaned)) {
      chunks.push(cleaned);
    }
  }

  // Fallback: extract readable ASCII runs if PDF uses compressed streams
  if (chunks.join(' ').length < 80) {
    const ascii = raw
      .replace(/[^\x20-\x7E\n]/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    const filtered = ascii
      .split(' ')
      .filter((w) => w.length >= 2 && !/^(obj|endobj|stream|endstream|xref|trailer|startxref|PDF|FlateDecode)$/i.test(w))
      .slice(0, 600)
      .join(' ');
    return filtered;
  }

  return chunks.join(' ').replace(/\s{2,}/g, ' ').trim();
}
