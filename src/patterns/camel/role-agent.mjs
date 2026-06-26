import { ModelBackedAgent } from '../../core/agent.mjs';

function formatTurn(turn) {
  return `${turn.role}: ${turn.content}`;
}

export class RoleAgent extends ModelBackedAgent {
  constructor({ roleType, inceptionPrompt, maxTranscriptTurns = 10, ...agentOptions }) {
    super(agentOptions);
    if (!['user', 'assistant'].includes(roleType)) {
      throw new Error('RoleAgent roleType must be "user" or "assistant".');
    }

    this.roleType = roleType;
    this.inceptionPrompt = inceptionPrompt || this.systemMessage;
    this.maxTranscriptTurns = maxTranscriptTurns;
  }

  async respond({ task, instruction, transcript, turn, doneMarker }) {
    const recentTranscript = transcript.slice(-this.maxTranscriptTurns).map(formatTurn).join('\n\n') || '(empty)';
    const prompt = [
      `Shared task:\n${task}`,
      '',
      `Current turn: ${turn}`,
      `Done marker: ${doneMarker}`,
      '',
      `Recent transcript:\n${recentTranscript}`,
      '',
      `Latest instruction or counterpart message:\n${instruction}`,
      '',
      this.roleType === 'user'
        ? 'Now provide the next specific instruction for the assistant role.'
        : 'Now execute the instruction as the assistant role.'
    ].join('\n');

    const message = await this.callModel([
      { role: 'system', content: this.inceptionPrompt },
      { role: 'user', content: prompt }
    ]);

    return message.content || '';
  }
}
