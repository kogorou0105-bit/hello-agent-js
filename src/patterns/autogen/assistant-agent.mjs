import { ModelBackedAgent } from '../../core/agent.mjs';
import { createMessage, formatTranscript } from '../../core/message.mjs';

export class AssistantAgent extends ModelBackedAgent {
  async generateReply({ task, messages, turn, team }) {
    const participantList = team.participants
      .map((agent, index) => `${index + 1}. ${agent.name}: ${agent.description || 'No description'}`)
      .join('\n');

    const prompt = [
      `Team task:\n${task}`,
      ``,
      `Team participants:\n${participantList}`,
      ``,
      `Conversation so far:\n${formatTranscript(messages)}`,
      ``,
      `It is now ${this.name}'s turn at turn ${turn}.`,
      `Respond as ${this.name}. Keep the response focused on your role.`,
      `Do not reveal hidden chain-of-thought; provide concise, visible reasoning and deliverables.`
    ].join('\n');

    const response = await this.callModel([
      { role: 'system', content: this.systemMessage || `You are ${this.name}.` },
      { role: 'user', content: prompt }
    ]);

    return createMessage({
      role: 'assistant',
      name: this.name,
      content: response.content || '',
      metadata: { turn, agent_type: 'assistant' }
    });
  }
}
