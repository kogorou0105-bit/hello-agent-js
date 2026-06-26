import { Agent } from '../../core/agent.mjs';
import { createMsg, formatMsgList } from './msg.mjs';

export const AgentStatus = Object.freeze({
  INITIALIZED: 'initialized',
  RUNNING: 'running',
  PAUSED: 'paused',
  DESTROYED: 'destroyed'
});

export class AgentBase extends Agent {
  constructor({ name, description = '', systemMessage = '', metadata = {} }) {
    super({ name, description, systemMessage });
    this.metadata = metadata;
    this.status = AgentStatus.INITIALIZED;
    this.memory = [];
    this.hooks = new Map();
  }

  on(eventName, handler) {
    const handlers = this.hooks.get(eventName) || [];
    handlers.push(handler);
    this.hooks.set(eventName, handlers);
    return this;
  }

  async emit(eventName, payload = {}) {
    for (const handler of this.hooks.get(eventName) || []) {
      await handler({ agent: this, eventName, ...payload });
    }
  }

  async start() {
    this.status = AgentStatus.RUNNING;
    await this.emit('start');
  }

  async pause() {
    this.status = AgentStatus.PAUSED;
    await this.emit('pause');
  }

  async destroy() {
    this.status = AgentStatus.DESTROYED;
    await this.emit('destroy');
  }

  async observe(msg) {
    if (this.status === AgentStatus.DESTROYED) {
      throw new Error(`${this.name} is destroyed and cannot observe messages.`);
    }

    this.memory.push(msg);
    await this.emit('observe', { msg });
  }

  async reply() {
    throw new Error(`${this.constructor.name} must implement reply().`);
  }

  getMemory({ limit = 12 } = {}) {
    return this.memory.slice(-limit);
  }
}

export class DialogAgent extends AgentBase {
  constructor({
    client,
    model,
    temperature = 0.2,
    maxMemoryMessages = 12,
    outputInstructions = '',
    ...agentOptions
  }) {
    super(agentOptions);

    if (!client) throw new Error(`${this.name} requires an OpenAI-compatible client.`);
    if (!model) throw new Error(`${this.name} requires a model name.`);

    this.client = client;
    this.model = model;
    this.temperature = temperature;
    this.maxMemoryMessages = maxMemoryMessages;
    this.outputInstructions = outputInstructions;
  }

  async reply(inputMsg, context = {}) {
    if (this.status === AgentStatus.INITIALIZED) await this.start();
    if (this.status === AgentStatus.PAUSED) throw new Error(`${this.name} is paused.`);

    const systemPrompt = [
      this.systemMessage || `You are ${this.name}.`,
      'You are running inside a self-built AgentScope-style message hub.',
      'Only respond as your assigned character/agent. Do not mention hidden chain-of-thought.',
      this.outputInstructions
    ].filter(Boolean).join('\n');

    const userPrompt = [
      `Latest incoming message:\n${inputMsg.name}: ${inputMsg.content}`,
      '',
      `Recent local memory:\n${formatMsgList(this.getMemory({ limit: this.maxMemoryMessages }))}`,
      '',
      context.hub ? `Current hub: ${context.hub.name}` : '',
      'Produce one concise response.'
    ].filter(Boolean).join('\n');

    const completion = await this.client.chat.completions.create({
      model: this.model,
      temperature: context.temperature ?? this.temperature,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    });

    const response = completion.choices[0]?.message?.content || '';

    return createMsg({
      name: this.name,
      role: 'assistant',
      content: response,
      metadata: {
        agent_status: this.status,
        source_message_id: inputMsg.id
      }
    });
  }
}
