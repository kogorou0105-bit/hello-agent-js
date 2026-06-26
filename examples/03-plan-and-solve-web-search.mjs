import { createOpenAIClient } from '../src/openai-client.mjs';
import { printTrace } from '../src/trace.mjs';
import { webSearchToolHandlers } from '../src/tools/web-search.mjs';

const { client, model } = createOpenAIClient();

const userRequest = '我预算 8000，想买一台轻薄本，主要剪视频、写代码、出差用。MacBook Air M5、MacBook Pro M4、ThinkPad X1 Carbon 怎么选？';
const today = new Date().toISOString().slice(0, 10);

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

function fallbackPlan() {
  return {
    strategy: '先固定调查范围，再按计划收集每台机器的官方信息、实际价格和场景适配度，最后一次性综合判断。',
    steps: [
      {
        id: 1,
        objective: '确认 MacBook Air M5 的官方信息和基础价格。',
        query: 'MacBook Air M5 Apple 中国 官方 价格 2026',
        max_results: 5
      },
      {
        id: 2,
        objective: '确认 MacBook Air M5 在国内电商渠道的实际优惠价格。',
        query: 'MacBook Air M5 京东 国补 教育优惠 到手价 2026',
        max_results: 5
      },
      {
        id: 3,
        objective: '确认 MacBook Pro M4 当前价格和剪视频性能定位。',
        query: 'MacBook Pro M4 价格 剪视频 性能 2026 购买建议',
        max_results: 5
      },
      {
        id: 4,
        objective: '确认 ThinkPad X1 Carbon 当前价格、重量、续航和性能定位。',
        query: 'ThinkPad X1 Carbon 2026 价格 重量 续航 性能 购买建议',
        max_results: 5
      }
    ]
  };
}

function normalizePlan(plan) {
  if (!plan?.steps?.length) return fallbackPlan();

  return {
    strategy: plan.strategy || '先规划，再按固定步骤执行，最后综合求解。',
    steps: plan.steps.slice(0, 6).map((step, index) => ({
      id: step.id || index + 1,
      objective: step.objective || `调查步骤 ${index + 1}`,
      query: step.query || step.search_query || String(step),
      max_results: Math.min(Math.max(Number(step.max_results) || 5, 1), 8)
    }))
  };
}

async function createPlan() {
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.1,
    messages: [
      {
        role: 'system',
        content: [
          'You are a Plan-and-Solve shopping research agent.',
          `Today is ${today}. Prices and availability may change, so the solve phase will use real web search.`,
          'First produce a complete fixed research plan before any tool execution.',
          'Do not solve the user question yet.',
          'Return JSON only. No markdown.',
          'Schema: { "strategy": string, "steps": [{ "id": number, "objective": string, "query": string, "max_results": number }] }',
          'Use 3 to 5 search steps. Each step must be executable as one web search query.'
        ].join('\n')
      },
      { role: 'user', content: userRequest }
    ]
  });

  const content = completion.choices[0]?.message?.content || '';
  printTrace('Plan 阶段：模型生成的原始计划', content);

  try {
    return normalizePlan(extractJson(content));
  } catch {
    printTrace('Plan 阶段：计划解析失败，使用兜底计划', fallbackPlan());
    return fallbackPlan();
  }
}

async function executePlan(plan) {
  const observations = [];

  for (const step of plan.steps) {
    printTrace('Solve 阶段：严格执行计划步骤', step);

    const result = await webSearchToolHandlers.web_search({
      query: step.query,
      max_results: step.max_results
    });

    printTrace('Solve 阶段：工具观察结果', result);
    observations.push({ step, result });
  }

  return observations;
}

async function solveWithObservations(plan, observations) {
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content: [
          'You are now in the Solve phase of Plan-and-Solve.',
          'Use only the fixed plan and collected observations below.',
          'Do not call tools or invent new sources.',
          'Answer in Chinese.',
          'Include: concise conclusion, comparison table, purchase recommendation, price/availability caveat, and source links.'
        ].join('\n')
      },
      {
        role: 'user',
        content: JSON.stringify({
          user_request: userRequest,
          fixed_plan: plan,
          observations
        }, null, 2)
      }
    ]
  });

  const answer = completion.choices[0]?.message?.content || '';
  printTrace('Final Answer', answer);
}

printTrace('Plan-and-Solve 用户问题', userRequest);
printTrace('范式说明', '先完整规划，再严格执行计划；执行期间不会根据搜索结果临时改变下一步搜索动作。');

const plan = await createPlan();
printTrace('Plan 阶段：规范化后的固定计划', plan);

const observations = await executePlan(plan);
await solveWithObservations(plan, observations);
