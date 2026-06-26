const useColor = !process.env.NO_COLOR && (process.env.FORCE_COLOR || process.stdout.isTTY);

const styles = {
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

export const graphColor = {
  bold: (value) => paint('bold', value),
  dim: (value) => paint('dim', value),
  green: (value) => paint('green', value),
  blue: (value) => paint('blue', value),
  magenta: (value) => paint('magenta', value),
  cyan: (value) => paint('cyan', value),
  yellow: (value) => paint('yellow', value),
  gray: (value) => paint('gray', value)
};

function colorNode(node) {
  const palette = {
    generate: graphColor.blue,
    evaluate: graphColor.yellow,
    reflect: graphColor.magenta,
    refine: graphColor.cyan,
    __end__: graphColor.green
  };

  return (palette[node] || graphColor.bold)(node);
}

export function printLangGraphTrace(title, value = {}) {
  if (title.includes('Graph 启动')) {
    console.log(`\n${graphColor.bold(graphColor.green('=== LangGraph StateGraph ==='))}`);
    console.log(`${graphColor.gray('graph:')} ${value.graph?.name}`);
    console.log(`${graphColor.gray('nodes:')} ${(value.graph?.nodes || []).map(colorNode).join(' -> ')}`);
    console.log(`${graphColor.gray('max steps:')} ${value.max_steps}`);
    return;
  }

  if (title.includes('Node 开始')) {
    console.log(`\n${graphColor.gray(`[step ${value.step}]`)} ${colorNode(value.node)} ${graphColor.gray('start')}`);
    console.log(`${graphColor.gray('state keys:')} ${(value.state_keys || []).join(', ') || '(empty)'}`);
    return;
  }

  if (title.includes('Node 结束')) {
    console.log(`${graphColor.gray(`[step ${value.step}]`)} ${colorNode(value.node)} ${graphColor.gray('->')} ${colorNode(value.next_node)}`);
    console.log(`${graphColor.gray('patch keys:')} ${(value.patch_keys || []).join(', ') || '(none)'}`);
    return;
  }

  console.log(`\n${graphColor.bold(`=== ${title} ===`)}`);
  console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
}

export function printLangGraphSummary(result, artifacts = []) {
  console.log(`\n${graphColor.bold(graphColor.green('=== LangGraph Result ==='))}`);
  console.log(`${graphColor.gray('stop:')} ${result.stop_reason}`);
  console.log(`${graphColor.gray('steps:')} ${result.history.length}`);
  console.log(`${graphColor.gray('final ok:')} ${result.state.final_evaluation?.ok ? graphColor.green('true') : graphColor.yellow('false')}`);

  for (const artifact of artifacts) {
    console.log(`${graphColor.blue(artifact.label)} ${graphColor.gray('->')} ${artifact.file.relative_path} ${graphColor.gray(`(${artifact.file.bytes} bytes)`)}`);
  }
}
