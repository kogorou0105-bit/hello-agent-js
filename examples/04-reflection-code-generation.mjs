import { createOpenAIClient } from '../src/openai-client.mjs';
import { Memory } from '../src/memory.mjs';
import { printTrace } from '../src/trace.mjs';
import { evaluatePrimeCode } from '../src/tools/code-evaluator.mjs';

const { client, model } = createOpenAIClient();
const memory = new Memory();

const task = [
  '编写一个 JavaScript 函数 getPrimes(n)。',
  '要求：返回 1 到 n 之间所有素数，返回值是升序数字数组。',
  '需要兼顾正确性、可读性和较好的时间复杂度。'
].join('\n');

function extractJson(content) {
  const cleaned = content.trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) return null;
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

async function generateInitialCode() {
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content: [
          'You are the Execution stage of a Reflection agent.',
          'Return JavaScript code only inside one ```js fenced block.',
          'Implement exactly one function named getPrimes(n).',
          'For teaching purposes, the first draft must use a straightforward trial-division implementation.',
          'Do not use the Sieve of Eratosthenes in this first draft; leave room for the Reflection stage to improve it.'
        ].join('\n')
      },
      { role: 'user', content: task }
    ]
  });

  return completion.choices[0]?.message?.content || '';
}

async function reflectOnCode({ code, evaluation }) {
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.1,
    messages: [
      {
        role: 'system',
        content: [
          'You are the Reflection stage of a Reflection agent.',
          'Review the current solution as a strict code reviewer.',
          'Do not reveal hidden chain-of-thought. Provide concise, evidence-based feedback.',
          'Return JSON only with this schema:',
          '{ "verdict": "needs_refinement" | "good_enough", "issues": string[], "suggestions": string[] }',
          'Mark good_enough only if the code is correct and uses a reasonably efficient algorithm such as the Sieve of Eratosthenes.'
        ].join('\n')
      },
      {
        role: 'user',
        content: JSON.stringify({
          task,
          current_code: code,
          evaluation,
          memory_trajectory: memory.getTrajectory()
        }, null, 2)
      }
    ]
  });

  const content = completion.choices[0]?.message?.content || '';
  return extractJson(content) || {
    verdict: 'needs_refinement',
    issues: ['Reviewer did not return parseable JSON.'],
    suggestions: ['Rewrite the function with clear input handling and a sieve-based implementation.'],
    raw: content
  };
}

async function refineCode({ code, evaluation, feedback }) {
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.15,
    messages: [
      {
        role: 'system',
        content: [
          'You are the Refinement stage of a Reflection agent.',
          'Improve the previous code according to reviewer feedback.',
          'Return JavaScript code only inside one ```js fenced block.',
          'Keep exactly one public function named getPrimes(n).'
        ].join('\n')
      },
      {
        role: 'user',
        content: JSON.stringify({
          task,
          previous_code: code,
          evaluation,
          reviewer_feedback: feedback,
          memory_trajectory: memory.getTrajectory()
        }, null, 2)
      }
    ]
  });

  return completion.choices[0]?.message?.content || '';
}

printTrace('Reflection 用户任务', task);
printTrace('范式说明', '执行生成初稿 -> 评审员反思问题 -> 优化器按反馈修订；短期记忆会保存每轮轨迹。');

let currentCode = await generateInitialCode();
memory.addRecord('execution', currentCode);
printTrace('Execution：初始代码', currentCode);

for (let iteration = 1; iteration <= 2; iteration += 1) {
  const evaluation = evaluatePrimeCode(currentCode);
  memory.addRecord('evaluation', evaluation);
  printTrace(`Evaluation：第 ${iteration} 轮本地测试`, evaluation);

  const feedback = await reflectOnCode({ code: currentCode, evaluation });
  memory.addRecord('reflection', feedback);
  printTrace(`Reflection：第 ${iteration} 轮评审反馈`, feedback);

  if (feedback.verdict === 'good_enough') {
    printTrace('停止条件', '评审员认为当前版本已经足够好。');
    break;
  }

  currentCode = await refineCode({ code: currentCode, evaluation, feedback });
  memory.addRecord('execution', currentCode);
  printTrace(`Refinement：第 ${iteration} 轮修订代码`, currentCode);
}

const finalEvaluation = evaluatePrimeCode(currentCode);
memory.addRecord('final_evaluation', finalEvaluation);

printTrace('Final Evaluation', finalEvaluation);
printTrace('Short-Term Memory Trajectory', memory.getTrajectory());
