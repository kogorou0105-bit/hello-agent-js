export class Memory {
  constructor() {
    this.records = [];
  }

  addRecord(type, content) {
    const record = { type, content, created_at: new Date().toISOString() };
    this.records.push(record);
    return record;
  }

  getTrajectory() {
    return this.records.map((record, index) => {
      const title = `--- ${index + 1}. ${record.type} @ ${record.created_at} ---`;
      const content = typeof record.content === 'string'
        ? record.content
        : JSON.stringify(record.content, null, 2);

      return `${title}\n${content}`;
    }).join('\n\n');
  }

  getLastExecution() {
    for (const record of this.records.toReversed()) {
      if (record.type === 'execution') return record.content;
    }

    return null;
  }
}
