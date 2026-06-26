export class Agent {
  constructor({ name, description = '', systemMessage = '' }) {
    if (!name) throw new Error('Agent requires a name.');

    this.name = name;
    this.description = description;
    this.systemMessage = systemMessage;
  }

  async generateReply() {
    throw new Error(`${this.constructor.name} must implement generateReply().`);
  }

  toJSON() {
    return {
      name: this.name,
      description: this.description
    };
  }
}

export class ModelBackedAgent extends Agent {
  constructor({ client, model, temperature = 0.2, ...agentOptions }) {
    super(agentOptions);

    if (!client) throw new Error(`${this.name} requires an OpenAI-compatible client.`);
    if (!model) throw new Error(`${this.name} requires a model name.`);

    this.client = client;
    this.model = model;
    this.temperature = temperature;
  }

  async callModel(messages, options = {}) {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages,
      temperature: options.temperature ?? this.temperature
    });

    const message = completion.choices[0]?.message;
    if (!message) throw new Error(`${this.name} received no model response.`);

    return message;
  }
}
