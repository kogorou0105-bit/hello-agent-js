import { createUserMessage, summarizeMessages } from '../../core/message.mjs';
import { printTrace } from '../../trace.mjs';

export class RoundRobinTeam {
  constructor({
    name = 'RoundRobinTeam',
    participants,
    termination,
    maxTurns = 12,
    trace = printTrace
  }) {
    if (!participants?.length) throw new Error('RoundRobinTeam requires participants.');

    this.name = name;
    this.participants = participants;
    this.termination = termination;
    this.maxTurns = maxTurns;
    this.trace = trace;
  }

  async run(task) {
    const messages = [createUserMessage(task, { source: 'initial_task' })];
    let stopReason = '';

    this.trace('AutoGen Team 启动', {
      team: this.name,
      participants: this.participants.map((agent) => agent.toJSON()),
      termination: this.termination?.describe?.() || '(max turns only)',
      max_turns: this.maxTurns
    });

    this.trace('AutoGen 初始任务', task);

    for (let turn = 1; turn <= this.maxTurns; turn += 1) {
      const agent = this.participants[(turn - 1) % this.participants.length];

      this.trace('AutoGen 激活智能体', {
        turn,
        speaker: agent.name,
        message_count: messages.length
      });

      const message = await agent.generateReply({
        task,
        messages: messages.slice(),
        turn,
        team: this
      });

      messages.push(message);
      this.trace(`TextMessage (${message.name})`, message.content);

      if (this.termination?.shouldTerminate?.({ message, messages, turn, task, team: this })) {
        stopReason = `terminated by ${this.termination.name}`;
        break;
      }
    }

    if (!stopReason) stopReason = `reached maxTurns=${this.maxTurns}`;

    const result = {
      team: this.name,
      task,
      stop_reason: stopReason,
      turns: messages.length - 1,
      messages
    };

    this.trace('AutoGen Team 结束', {
      stop_reason: result.stop_reason,
      turns: result.turns,
      messages: summarizeMessages(result.messages)
    });

    return result;
  }
}
