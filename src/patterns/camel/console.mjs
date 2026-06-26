const useColor = !process.env.NO_COLOR && (process.env.FORCE_COLOR || process.stdout.isTTY);

const styles = {
  reset: '\x1b[0m',
  bold: ['\x1b[1m', '\x1b[22m'],
  dim: ['\x1b[2m', '\x1b[22m'],
  green: ['\x1b[32m', '\x1b[39m'],
  blue: ['\x1b[34m', '\x1b[39m'],
  magenta: ['\x1b[35m', '\x1b[39m'],
  cyan: ['\x1b[36m', '\x1b[39m'],
  yellow: ['\x1b[33m', '\x1b[39m'],
  gray: ['\x1b[90m', '\x1b[39m']
};

function paint(style, value) {
  const text = String(value ?? '');
  if (!useColor || !styles[style]) return text;
  return `${styles[style][0]}${text}${styles[style][1]}`;
}

export const camelColor = {
  bold: (value) => paint('bold', value),
  dim: (value) => paint('dim', value),
  green: (value) => paint('green', value),
  blue: (value) => paint('blue', value),
  magenta: (value) => paint('magenta', value),
  cyan: (value) => paint('cyan', value),
  yellow: (value) => paint('yellow', value),
  gray: (value) => paint('gray', value)
};

function roleLabel(name) {
  if (name === 'Psychologist') return camelColor.magenta(name);
  if (name === 'Writer') return camelColor.cyan(name);
  return camelColor.bold(name);
}

function preview(content, maxLength = 900) {
  const text = String(content || '').trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}\n${camelColor.gray(`... truncated ${text.length - maxLength} chars`)}`;
}

function indent(text) {
  return String(text || '').split('\n').map((line) => `    ${line}`).join('\n');
}

export function printCamelTrace(title, value) {
  if (title.includes('Session 启动')) {
    console.log(`\n${camelColor.bold(camelColor.green('=== CAMEL Session ==='))}`);
    console.log(`${camelColor.gray('task:')} ${value.task.split('\n')[0]}`);
    console.log(`${camelColor.gray('roles:')} ${roleLabel(value.user_agent)} ${camelColor.gray('<->')} ${roleLabel(value.assistant_agent)}`);
    console.log(`${camelColor.gray('turns:')} min=${value.min_turns}, max=${value.max_turns}, done=${value.done_marker}`);
    return;
  }

  const role = title.match(/^CAMEL\s+(.+?)\s+(指令|回复)$/);
  if (role) {
    const [, name, kind] = role;
    const marker = kind === '指令' ? camelColor.yellow('instruction') : camelColor.green('response');
    console.log(`\n${roleLabel(name)} ${camelColor.gray('->')} ${marker}`);
    console.log(indent(preview(value)));
    return;
  }

  console.log(`\n${camelColor.bold(`=== ${title} ===`)}`);
  console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
}

export function printCamelArtifactSummary(result, artifacts) {
  console.log(`\n${camelColor.bold(camelColor.green('=== CAMEL Artifacts ==='))}`);
  console.log(`${camelColor.gray('stop:')} ${result.stop_reason}`);
  console.log(`${camelColor.gray('turns:')} ${result.turns}`);
  for (const artifact of artifacts) {
    console.log(`${camelColor.blue(artifact.label)} ${camelColor.gray('->')} ${artifact.file.relative_path} ${camelColor.gray(`(${artifact.file.bytes} bytes)`)}`);
  }
}
