let nextMsgId = 1;

function normalizeContent(content) {
  if (typeof content === 'string') return content;
  if (content == null) return '';
  return JSON.stringify(content, null, 2);
}

export function createMsg({
  name,
  content,
  role = 'assistant',
  to = [],
  metadata = {}
}) {
  if (!name) throw new Error('Msg requires a sender name.');

  return {
    id: `as_msg_${nextMsgId++}`,
    name,
    role,
    content: normalizeContent(content),
    to: Array.isArray(to) ? to : [to],
    metadata,
    created_at: new Date().toISOString()
  };
}

export function formatMsg(msg) {
  const target = msg.to?.length ? ` -> ${msg.to.join(', ')}` : '';
  return `[${msg.role}] ${msg.name}${target}: ${msg.content}`;
}

export function formatMsgList(messages) {
  if (!messages?.length) return '(no messages)';
  return messages.map(formatMsg).join('\n\n');
}

export function summarizeMsg(msg) {
  return {
    id: msg.id,
    name: msg.name,
    role: msg.role,
    to: msg.to,
    content_preview: msg.content.length > 120 ? `${msg.content.slice(0, 117)}...` : msg.content
  };
}
