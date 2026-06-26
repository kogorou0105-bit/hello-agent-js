export function textMentionTermination(text, { caseSensitive = true } = {}) {
  if (!text) throw new Error('textMentionTermination requires non-empty text.');

  const expected = caseSensitive ? text : text.toLowerCase();

  return {
    name: 'textMentionTermination',
    shouldTerminate({ message }) {
      const content = caseSensitive
        ? message.content
        : message.content.toLowerCase();

      return content.includes(expected);
    },
    describe() {
      return `Stop when a message contains ${JSON.stringify(text)}.`;
    }
  };
}

export function combineTerminations(...conditions) {
  return {
    name: 'combineTerminations',
    shouldTerminate(context) {
      return conditions.some((condition) => condition.shouldTerminate(context));
    },
    describe() {
      return conditions.map((condition) => condition.describe()).join(' OR ');
    }
  };
}
