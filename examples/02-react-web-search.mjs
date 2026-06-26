import { createOpenAIClient } from '../src/openai-client.mjs';
import { printTrace } from '../src/trace.mjs';
import { webSearchToolHandlers } from '../src/tools/web-search.mjs';

const { client, model } = createOpenAIClient();

const userRequest = '我预算 8000，想买一台轻薄本，主要剪视频、写代码、出差用。MacBook Air M5、MacBook Pro M4、ThinkPad X1 Carbon 怎么选？';
const today = new Date().toISOString().slice(0, 10);

const REACT_PROMPT_TEMPLATE = `
请注意，你是一个能调用外部工具的 ReAct 智能助手。

今天是 {today}。价格、库存、型号信息都可能变化，所以你必须使用搜索工具获取最新信息，而不是只依赖记忆。

可用工具如下：
- Search[query]: 真实网页搜索工具。适合查询实时价格、商品发布状态、购买渠道、优惠政策、评测和对比信息。

请严格按照以下格式回应：

Thought: 一句简短、可见、面向任务的判断。不要输出隐藏推理链，只说明当前缺什么信息或下一步为什么这么做。
Action: 你决定采取的行动，必须是以下格式之一：
- Search[搜索关键词]
- Finish[最终答案]

规则：
- 在 Finish 前至少执行 2 次 Search。
- 每次 Search 后，你会收到 Observation，然后再决定下一步 Action。
- 不要自己编写 Observation；Observation 只能由外部环境返回。
- 每一轮只能输出一个 Action。
- 当信息足够时，使用 Finish[最终答案] 输出中文结论。
- 最终答案必须包含：结论、三款机器对比、购买建议、价格/库存时效性提醒、参考来源链接。

现在，请开始解决以下问题：
Question: {question}
History:
{history}
`;

function formatPrompt({ question, history }) {
  return REACT_PROMPT_TEMPLATE
    .replace('{today}', today)
    .replace('{question}', question)
    .replace('{history}', history || '无');
}

function parseOutput(text) {
  const thoughtMatches = [...text.matchAll(/Thought\s*[:：]\s*([\s\S]*?)(?=\n\s*Action\s*[:：])/gi)];
  const finishMatch = text.match(/Action\s*[:：]\s*Finish\s*\[([\s\S]*)\]\s*$/i);

  if (finishMatch) {
    return {
      thought: thoughtMatches.at(-1)?.[1]?.trim() || '',
      action: `Finish[${finishMatch[1].trim()}]`
    };
  }

  const searchMatches = [...text.matchAll(/Action\s*[:：]\s*(Search\s*\[[^\n\r]*\])/gi)];

  return {
    thought: thoughtMatches.at(-1)?.[1]?.trim() || '',
    action: searchMatches.at(-1)?.[1]?.trim() || ''
  };
}

function parseAction(actionText) {
  const finishMatch = actionText.match(/^Finish\s*\[([\s\S]*)\]\s*$/i);
  if (finishMatch) {
    return { name: 'Finish', input: finishMatch[1].trim() };
  }

  const searchMatch = actionText.match(/^Search\s*\[([^\n\r]*)\]\s*$/i);
  if (searchMatch) {
    return {
      name: 'Search',
      input: searchMatch[1].trim().replace(/^['"]|['"]$/g, '')
    };
  }

  return { name: '', input: '' };
}

function formatObservation(observation) {
  return JSON.stringify(observation, null, 2);
}

async function callModel(prompt) {
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content: 'You must follow the requested ReAct text format exactly: Thought then Action. Answer Chinese content when appropriate.'
      },
      { role: 'user', content: prompt }
    ]
  });

  return completion.choices[0]?.message?.content || '';
}

printTrace('Classic ReAct 用户问题', userRequest);
printTrace('Classic ReAct 可用工具', [
  {
    name: 'Search',
    usage: 'Search[query]',
    description: '真实网页搜索工具，用于查询最新价格、购买渠道、发布状态和评测。'
  }
]);

let history = '';
let searchCount = 0;

for (let step = 1; step <= 8; step += 1) {
  const prompt = formatPrompt({ question: userRequest, history });

  printTrace(`第 ${step} 步：ReAct Prompt 摘要`, {
    model,
    history_lines: history ? history.split('\n').length : 0,
    search_count: searchCount
  });

  const response = await callModel(prompt);
  const { thought, action } = parseOutput(response);

  printTrace('模型原始输出', response);
  printTrace('Thought', thought || '(未解析到 Thought)');
  printTrace('Action', action || '(未解析到 Action)');

  if (!action) {
    const observation = '格式错误：未解析到 Action。请严格输出 Thought 和 Action。';
    history += `\nThought: ${thought}\nObservation: ${observation}\n`;
    printTrace('Observation', observation);
    continue;
  }

  const parsedAction = parseAction(action);

  if (parsedAction.name === 'Finish') {
    if (searchCount < 2) {
      const observation = `还不能结束：当前只执行了 ${searchCount} 次 Search，规则要求至少 2 次。请继续搜索缺失信息。`;
      history += `\nThought: ${thought}\nAction: ${action}\nObservation: ${observation}\n`;
      printTrace('Observation', observation);
      continue;
    }

    printTrace('Final Answer', parsedAction.input);
    break;
  }

  if (parsedAction.name !== 'Search') {
    const observation = `未知工具：${parsedAction.name || '(empty)'}。可用工具只有 Search[query] 或 Finish[answer]。`;
    history += `\nThought: ${thought}\nAction: ${action}\nObservation: ${observation}\n`;
    printTrace('Observation', observation);
    continue;
  }

  searchCount += 1;
  let observation;

  try {
    observation = await webSearchToolHandlers.web_search({
      query: parsedAction.input.slice(0, 200),
      max_results: 5
    });
  } catch (error) {
    observation = { error: error.message, query: parsedAction.input.slice(0, 200) };
  }

  printTrace('Observation', observation);

  history += [
    `Thought: ${thought}`,
    `Action: ${action}`,
    `Observation: ${formatObservation(observation)}`
  ].join('\n');
  history += '\n';
}
