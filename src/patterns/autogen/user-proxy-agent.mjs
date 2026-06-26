import { Agent } from '../../core/agent.mjs';
import { createMessage } from '../../core/message.mjs';

export class UserProxyAgent extends Agent {
  constructor({ reply, ...agentOptions }) {
    super(agentOptions);
    this.reply = reply || (() => '收到。请团队继续推进，直到可以验收。');
  }

  async generateReply(context) {
    const content = await this.reply(context);

    return createMessage({
      role: 'user',
      name: this.name,
      content,
      metadata: { turn: context.turn, agent_type: 'user_proxy' }
    });
  }
}
