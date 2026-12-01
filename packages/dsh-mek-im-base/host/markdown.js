/** Split Markdown into prose and fenced blocks, preserving the original line endings. */
export function markdownSections(text) {
  const sections = [];
  let start = 0;
  let fence;
  for (const match of text.matchAll(/^ {0,3}(`{3,}|~{3,})([^\r\n]*)(?:\r?\n|$)/gm)) {
    const [line, marker, info] = match;
    const end = match.index + line.length;
    if (fence) {
      if (marker[0] !== fence.marker[0] || marker.length < fence.marker.length || info.trim()) continue;
      sections.push({ ...fence, text: text.slice(start, end), body: text.slice(fence.bodyStart, match.index) });
      fence = undefined;
      start = end;
    } else if (marker[0] !== '`' || !info.includes('`')) {
      if (match.index > start) sections.push({ text: text.slice(start, match.index) });
      start = match.index;
      fence = { opening: line, marker, info, bodyStart: end };
    }
  }
  if (fence) sections.push({ ...fence, text: text.slice(start), body: text.slice(fence.bodyStart) });
  else if (start < text.length) sections.push({ text: text.slice(start) });
  return sections;
}
