let nextMessageId = 1;

function normalizeContent(content) {
  if (typeof content === 'string') return content;
  if (content == null) return '';
  return JSON.stringify(content, null, 2);
}

export function createMessage({ role = 'assistant', name = '', content = '', metadata = {} }) {
  return {
    id: `msg_${nextMessageId++}`,
    role,
    name,
    content: normalizeContent(content),
    created_at: new Date().toISOString(),
    metadata
  };
}

export function createUserMessage(content, metadata = {}) {
  return createMessage({ role: 'user', name: 'user', content, metadata });
}

export function formatMessage(message) {
  const speaker = message.name || message.role || 'unknown';
  return `${speaker}: ${message.content}`;
}

export function formatTranscript(messages) {
  if (!messages?.length) return '(no messages yet)';
  return messages.map(formatMessage).join('\n\n');
}

export function summarizeMessages(messages) {
  return (messages || []).map((message) => ({
    id: message.id,
    role: message.role,
    name: message.name,
    content_preview: message.content.length > 120
      ? `${message.content.slice(0, 117)}...`
      : message.content
  }));
}
