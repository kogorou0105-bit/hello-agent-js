const useColor = !process.env.NO_COLOR && (process.env.FORCE_COLOR || process.stdout.isTTY);

const codes = {
  reset: '\x1b[0m',
  bold: ['\x1b[1m', '\x1b[22m'],
  dim: ['\x1b[2m', '\x1b[22m'],
  red: ['\x1b[31m', '\x1b[39m'],
  green: ['\x1b[32m', '\x1b[39m'],
  yellow: ['\x1b[33m', '\x1b[39m'],
  blue: ['\x1b[34m', '\x1b[39m'],
  magenta: ['\x1b[35m', '\x1b[39m'],
  cyan: ['\x1b[36m', '\x1b[39m'],
  gray: ['\x1b[90m', '\x1b[39m']
};

function paint(style, value) {
  const text = String(value ?? '');
  if (!useColor) return text;
  const code = codes[style];
  if (!code) return text;
  return `${code[0]}${text}${code[1]}`;
}

export const color = {
  bold: (value) => paint('bold', value),
  dim: (value) => paint('dim', value),
  red: (value) => paint('red', value),
  green: (value) => paint('green', value),
  yellow: (value) => paint('yellow', value),
  blue: (value) => paint('blue', value),
  magenta: (value) => paint('magenta', value),
  cyan: (value) => paint('cyan', value),
  gray: (value) => paint('gray', value)
};

const agentStyles = {
  LiuBei: color.green,
  CaoCao: color.red,
  ZhugeLiang: color.cyan,
  ZhangFei: color.yellow,
  Moderator: color.magenta
};

function colorAgent(name) {
  const style = agentStyles[name] || color.bold;
  return style(name);
}

function indentBlock(text, spaces = 4) {
  const prefix = ' '.repeat(spaces);
  return String(text || '').split('\n').map((line) => `${prefix}${line}`).join('\n');
}

export function printAgentScopeBanner(title, subtitle = '') {
  console.log(`\n${color.bold(color.cyan(`=== ${title} ===`))}`);
  if (subtitle) console.log(color.gray(subtitle));
}

export function printAgentScopeTrace(title, value = {}) {
  const event = color.gray(`[${title}]`);

  if (title.includes('路由消息')) {
    console.log(`${event} ${color.magenta(value.hub)} ${color.gray('->')} ${(value.recipients || []).map(colorAgent).join(', ')}`);
    return;
  }

  if (title.includes('Agent 回复')) {
    console.log(`${event} ${colorAgent(value.response?.name)} ${color.gray(value.response?.content_preview || '')}`);
    return;
  }

  if (title.includes('轮次开始')) {
    console.log(`\n${event} ${color.bold(`Round ${value.round}`)} ${color.gray(`min=${value.min_rounds}, max=${value.max_rounds}`)}`);
    return;
  }

  if (title.includes('轮次决策')) {
    const state = value.ready_to_vote ? color.green('ready') : color.yellow('continue');
    console.log(`${event} round=${value.round} state=${state}`);
    return;
  }

  if (title.includes('结束')) {
    console.log(`${event} ${color.green(value.stop_reason || 'done')}`);
    return;
  }

  console.log(`${event} ${typeof value === 'string' ? value : JSON.stringify(value)}`);
}

export function printRoundtableTranscript(discussion) {
  printAgentScopeBanner('Roundtable Transcript', discussion.stop_reason);

  for (const round of discussion.rounds) {
    console.log(`\n${color.bold(color.blue(`Round ${round.round}`))}`);

    for (const message of round.responses) {
      console.log(`${colorAgent(message.name)} ${color.gray('says:')}`);
      console.log(indentBlock(message.content));
    }
  }
}

export function printVoteSummary(voteResult) {
  printAgentScopeBanner('Vote Summary');

  const entries = Object.entries(voteResult.tally).sort((a, b) => b[1] - a[1]);
  for (const [option, count] of entries) {
    console.log(`${color.bold(option)} ${color.green(`${count} vote${count > 1 ? 's' : ''}`)}`);
  }

  console.log(`\n${color.bold('Ballots')}`);
  for (const vote of voteResult.votes) {
    console.log(`${colorAgent(vote.agent)} ${color.gray('->')} ${color.bold(vote.vote)}`);
    console.log(indentBlock(vote.reason));
  }
}

export function printLifecycleSummary(agents) {
  printAgentScopeBanner('Lifecycle');
  for (const agent of agents) {
    console.log(`${colorAgent(agent.name)} ${color.gray('status=')} ${color.green(agent.status)} ${color.gray('memory=')} ${agent.memory.length}`);
  }
}
