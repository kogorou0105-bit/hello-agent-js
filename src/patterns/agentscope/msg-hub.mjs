import { printTrace } from '../../trace.mjs';
import { createMsg, summarizeMsg } from './msg.mjs';

function normalizeNames(names) {
  if (!names) return [];
  return Array.isArray(names) ? names : [names];
}

export class MsgHub {
  constructor(agents = [], {
    name = 'MsgHub',
    trace = printTrace,
    enableAutoBroadcast = false
  } = {}) {
    this.name = name;
    this.trace = trace;
    this.enableAutoBroadcast = enableAutoBroadcast;
    this.agents = new Map();
    this.messages = [];

    for (const agent of agents) {
      this.addAgent(agent);
    }
  }

  addAgent(agent) {
    if (this.agents.has(agent.name)) {
      throw new Error(`Duplicate agent in hub: ${agent.name}`);
    }

    this.agents.set(agent.name, agent);
    return this;
  }

  getAgent(name) {
    const agent = this.agents.get(name);
    if (!agent) throw new Error(`Unknown agent: ${name}`);
    return agent;
  }

  listAgents() {
    return [...this.agents.values()];
  }

  setAutoBroadcast(enabled) {
    this.enableAutoBroadcast = Boolean(enabled);
  }

  async deliver(msg, recipients, { record = true } = {}) {
    const names = normalizeNames(recipients);
    if (record) this.messages.push({ ...msg, to: names });

    this.trace('AgentScope MsgHub 路由消息', {
      hub: this.name,
      message: summarizeMsg({ ...msg, to: names }),
      recipients: names
    });

    await Promise.all(names.map((name) => this.getAgent(name).observe({ ...msg, to: names })));
    return msg;
  }

  async broadcast(msg, { exclude = [], record = true } = {}) {
    const excluded = new Set(normalizeNames(exclude));
    const recipients = this.listAgents()
      .map((agent) => agent.name)
      .filter((name) => !excluded.has(name));

    return this.deliver(msg, recipients, { record });
  }

  async send(msg, to, options = {}) {
    return this.deliver(msg, to, options);
  }

  async announce(content, { name = 'Moderator', role = 'user', metadata = {} } = {}) {
    const msg = createMsg({ name, role, content, metadata: { ...metadata, announcement: true } });
    await this.broadcast(msg);
    return msg;
  }

  async ask(agentName, msg, { broadcastResponse = this.enableAutoBroadcast } = {}) {
    const agent = this.getAgent(agentName);
    await this.deliver(msg, agentName);

    const response = await agent.reply(msg, {
      hub: this,
      messages: this.messages.slice()
    });

    this.messages.push(response);
    await agent.observe(response);

    this.trace('AgentScope Agent 回复', {
      hub: this.name,
      response: summarizeMsg(response)
    });

    if (broadcastResponse) {
      await this.broadcast(response, { exclude: [agent.name], record: false });
    }

    return response;
  }
}
