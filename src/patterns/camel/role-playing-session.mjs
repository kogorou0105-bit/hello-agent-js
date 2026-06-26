import { printTrace } from '../../trace.mjs';
import { buildInitialUserInstruction } from './inception-prompt.mjs';

function includesDoneMarker(content, doneMarker) {
  return typeof content === 'string' && content.includes(doneMarker);
}

export class RolePlayingSession {
  constructor({
    task,
    userAgent,
    assistantAgent,
    doneMarker = '<SOLUTION>',
    maxTurns = 8,
    minTurns = 2,
    trace = printTrace
  }) {
    if (!task) throw new Error('RolePlayingSession requires a task.');
    if (!userAgent) throw new Error('RolePlayingSession requires a userAgent.');
    if (!assistantAgent) throw new Error('RolePlayingSession requires an assistantAgent.');

    this.task = task;
    this.userAgent = userAgent;
    this.assistantAgent = assistantAgent;
    this.doneMarker = doneMarker;
    this.maxTurns = maxTurns;
    this.minTurns = minTurns;
    this.trace = trace;
    this.transcript = [];
  }

  addTurn(role, name, content, metadata = {}) {
    const turn = {
      role,
      name,
      content,
      metadata,
      created_at: new Date().toISOString()
    };
    this.transcript.push(turn);
    return turn;
  }

  getFinalContent() {
    const finalTurn = this.transcript
      .filter((turn) => turn.role === 'assistant')
      .findLast((turn) => includesDoneMarker(turn.content, this.doneMarker));

    if (finalTurn) return finalTurn.content.replace(this.doneMarker, '').trim();

    const lastAssistantTurn = this.transcript.findLast((turn) => turn.role === 'assistant');
    return lastAssistantTurn?.content?.trim() || '';
  }

  async run(initialInstruction) {
    let instruction = initialInstruction || buildInitialUserInstruction({
      task: this.task,
      assistantRoleName: this.assistantAgent.name,
      doneMarker: this.doneMarker
    });

    this.trace('CAMEL Session 启动', {
      task: this.task,
      user_agent: this.userAgent.name,
      assistant_agent: this.assistantAgent.name,
      min_turns: this.minTurns,
      max_turns: this.maxTurns,
      done_marker: this.doneMarker
    });

    for (let turn = 1; turn <= this.maxTurns; turn += 1) {
      let userContent = turn === 1
        ? instruction
        : await this.userAgent.respond({
          task: this.task,
          instruction,
          transcript: this.transcript,
          turn,
          doneMarker: this.doneMarker
        });

      if (turn === this.maxTurns && !includesDoneMarker(userContent, this.doneMarker)) {
        userContent = [
          userContent,
          '',
          `这是最后一轮。请整合全部成果，输出最终完整交付物，并包含完成标记 ${this.doneMarker}。`
        ].join('\n');
      }

      this.addTurn('user', this.userAgent.name, userContent, { turn });
      this.trace(`CAMEL ${this.userAgent.name} 指令`, userContent);

      const assistantContent = await this.assistantAgent.respond({
        task: this.task,
        instruction: userContent,
        transcript: this.transcript,
        turn,
        doneMarker: this.doneMarker
      });

      this.addTurn('assistant', this.assistantAgent.name, assistantContent, { turn });
      this.trace(`CAMEL ${this.assistantAgent.name} 回复`, assistantContent);

      instruction = assistantContent;

      if (turn >= this.minTurns && includesDoneMarker(assistantContent, this.doneMarker)) {
        return {
          stop_reason: `assistant emitted ${this.doneMarker}`,
          turns: turn,
          transcript: this.transcript,
          final_content: this.getFinalContent()
        };
      }
    }

    return {
      stop_reason: `reached maxTurns=${this.maxTurns}`,
      turns: this.maxTurns,
      transcript: this.transcript,
      final_content: this.getFinalContent()
    };
  }
}
