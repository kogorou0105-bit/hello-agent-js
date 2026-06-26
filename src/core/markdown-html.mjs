function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderInline(value = '') {
  return escapeHtml(value)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

export function markdownToHtml(markdown) {
  const lines = String(markdown || '').split('\n');
  const html = [];
  let listOpen = false;

  function closeList() {
    if (listOpen) {
      html.push('</ul>');
      listOpen = false;
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (!line.trim()) {
      closeList();
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      continue;
    }

    const unordered = line.match(/^[-*]\s+(.+)$/);
    if (unordered) {
      if (!listOpen) {
        html.push('<ul>');
        listOpen = true;
      }
      html.push(`<li>${renderInline(unordered[1])}</li>`);
      continue;
    }

    const ordered = line.match(/^\d+[.]\s+(.+)$/);
    if (ordered) {
      if (!listOpen) {
        html.push('<ul>');
        listOpen = true;
      }
      html.push(`<li>${renderInline(ordered[1])}</li>`);
      continue;
    }

    closeList();
    html.push(`<p>${renderInline(line)}</p>`);
  }

  closeList();
  return html.join('\n');
}

export function renderDocumentHtml({ title, markdown, subtitle = '' }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light; --ink: #1f2937; --muted: #6b7280; --paper: #fffaf0; --accent: #b45309; }
    body { margin: 0; font-family: ui-serif, Georgia, 'Times New Roman', 'Noto Serif SC', serif; background: #2f1d12; color: var(--ink); }
    .page { max-width: 860px; margin: 40px auto; padding: 56px clamp(24px, 6vw, 72px); background: var(--paper); border-radius: 28px; box-shadow: 0 30px 80px rgba(0, 0, 0, 0.35); }
    .kicker { color: var(--accent); font: 700 13px/1.4 ui-sans-serif, system-ui, sans-serif; letter-spacing: 0.16em; text-transform: uppercase; }
    h1 { font-size: clamp(34px, 6vw, 58px); line-height: 1.05; margin: 12px 0 14px; }
    .subtitle { color: var(--muted); font: 16px/1.7 ui-sans-serif, system-ui, sans-serif; margin-bottom: 40px; }
    h2 { margin-top: 42px; padding-top: 22px; border-top: 1px solid rgba(180, 83, 9, 0.25); font-size: 28px; }
    h3 { margin-top: 28px; color: #7c2d12; }
    p, li { font-size: 18px; line-height: 1.85; }
    ul { padding-left: 1.35em; }
    code { background: rgba(180, 83, 9, 0.1); padding: 0.1em 0.35em; border-radius: 6px; }
    @media (max-width: 640px) { .page { margin: 0; border-radius: 0; padding-top: 36px; } p, li { font-size: 16px; } }
  </style>
</head>
<body>
  <main class="page">
    <div class="kicker">CAMEL Role-Playing Artifact</div>
    <h1>${escapeHtml(title)}</h1>
    ${subtitle ? `<div class="subtitle">${escapeHtml(subtitle)}</div>` : ''}
    ${markdownToHtml(markdown)}
  </main>
</body>
</html>`;
}
