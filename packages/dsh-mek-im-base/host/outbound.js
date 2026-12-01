import { chunkText, stripReasoning } from './inbound.js';
import { markdownSections } from './markdown.js';

/** Pad displays plain text. Keep the code and line breaks when removing markup. */
export function chalk(text) {
  return markdownSections(String(text ?? '')).map(section => section.marker ? section.body : section.text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(?<!`)`([^`\r\n]+)`(?!`)/g, '$1')
    .replace(/^#{1,6}[\t ]+/gm, '')
    .replace(/^>[\t ]?/gm, '')
  ).join('').trim();
}

export function replyChunks(text, maxChunkLength, { markdown = false } = {}) {
  const limit = Math.max(50, Math.trunc(maxChunkLength) || 1800);
  const cleaned = markdownSections(String(text ?? ''))
    .map(section => section.marker ? section.text : stripReasoning(section.text, { trim: false }))
    .join('').trim();
  if (!markdown) return chunkText(chalk(cleaned), limit);
  if (!cleaned) return [];
  if (cleaned.length <= limit) return [cleaned];

  const chunks = [];
  let pending = '';
  for (const section of markdownSections(cleaned)) {
    if (pending.length + section.text.trimEnd().length <= limit) {
      pending += section.text;
      continue;
    }
    if (pending.trim()) chunks.push(pending.trim());
    pending = '';
    if (section.text.trim().length <= limit) pending = section.text.trimStart();
    else if (section.marker) chunks.push(...splitCodeBlock(section, limit));
    else chunks.push(...chunkText(section.text, limit));
  }
  if (pending.trim()) chunks.push(pending.trim());
  return chunks;
}

function splitCodeBlock({ opening, marker, info, body }, limit) {
  // Reserve room for both fences, a possible extra newline, and a code point.
  if (opening.length + marker.length + 3 > limit) {
    marker = marker.slice(0, 3);
    const language = info.trim().split(/\s+/, 1)[0];
    opening = `${marker}${language.length <= limit - 10 ? language : ''}\n`;
  }
  const chunks = [];
  const room = limit - opening.length - marker.length;
  while (body) {
    let end = body.length;
    if (end + (body.endsWith('\n') ? 0 : 1) > room) {
      const newline = body.lastIndexOf('\n', room - 1);
      if (newline >= 0) end = newline + 1;
      else {
        end = room - 1;
        if (/[\uDC00-\uDFFF]/.test(body[end])) end -= 1;
      }
    }
    const part = body.slice(0, end);
    chunks.push(opening + part + (part.endsWith('\n') ? '' : '\n') + marker);
    body = body.slice(end);
  }
  return chunks.length ? chunks : [opening + marker];
}
