import { createOpenAIClient } from '../src/openai-client.mjs';
import { LocalArtifactStore } from '../src/core/artifact-store.mjs';
import { evaluatePrimeCode, extractJavaScriptCode } from '../src/tools/code-evaluator.mjs';
import {
  END,
  START,
  StateGraph,
  printLangGraphSummary,
  printLangGraphTrace
} from '../src/patterns/langgraph/index.mjs';

const { client, model } = createOpenAIClient();
const artifactStore = new LocalArtifactStore({ rootDir: 'artifacts/langgraph-prime-reflection' });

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
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

async function callModel(messages, temperature = 0.2) {
  const completion = await client.chat.completions.create({
    model,
    temperature,
    messages
  });

  return completion.choices[0]?.message?.content || '';
}

async function generateCode(state) {
  const code = await callModel([
    {
      role: 'system',
      content: [
        'You are the generate node in a LangGraph-style reflection workflow.',
        'Return JavaScript code only inside one ```js fenced block.',
        'Implement exactly one function named getPrimes(n).',
        'For teaching purposes, the first draft should be clear but may be improved by later reflection.'
      ].join('\n')
    },
    { role: 'user', content: state.task }
  ], 0.2);

  return {
    code,
    iteration: 0,
    notes: [...(state.notes || []), 'generate: initial code draft created']
  };
}

async function evaluateCode(state) {
  const evaluation = evaluatePrimeCode(state.code);
  const evaluations = [...(state.evaluations || []), evaluation];

  return {
    evaluation,
    evaluations,
    final_evaluation: evaluation,
    notes: [...(state.notes || []), `evaluate: ok=${evaluation.ok}`]
  };
}

async function reflectOnCode(state) {
  const raw = await callModel([
    {
      role: 'system',
      content: [
        'You are the reflect node in a LangGraph-style workflow.',
        'Review the current code using the evaluation evidence.',
        'Return JSON only with schema:',
        '{ "verdict": "needs_refinement" | "good_enough", "issues": string[], "suggestions": string[] }',
        'Mark good_enough only if the code is correct and reasonably efficient.'
      ].join('\n')
    },
    {
      role: 'user',
      content: JSON.stringify({
        task: state.task,
        iteration: state.iteration,
        code: extractJavaScriptCode(state.code),
        evaluation: state.evaluation
      }, null, 2)
    }
  ], 0.1);

  const feedback = extractJson(raw) || {
    verdict: state.evaluation?.ok ? 'good_enough' : 'needs_refinement',
    issues: ['Reviewer did not return parseable JSON.'],
    suggestions: ['Use the local evaluation result to refine correctness and efficiency.'],
    raw
  };

  return {
    feedback,
    feedbacks: [...(state.feedbacks || []), feedback],
    notes: [...(state.notes || []), `reflect: ${feedback.verdict}`]
  };
}

async function refineCode(state) {
  const refined = await callModel([
    {
      role: 'system',
      content: [
        'You are the refine node in a LangGraph-style workflow.',
        'Improve the code according to reviewer feedback and evaluation results.',
        'Return JavaScript code only inside one ```js fenced block.',
        'Keep exactly one public function named getPrimes(n).'
      ].join('\n')
    },
    {
      role: 'user',
      content: JSON.stringify({
        task: state.task,
        previous_code: extractJavaScriptCode(state.code),
        evaluation: state.evaluation,
        feedback: state.feedback
      }, null, 2)
    }
  ], 0.15);

  const nextIteration = (state.iteration || 0) + 1;

  return {
    code: refined,
    iteration: nextIteration,
    notes: [...(state.notes || []), `refine: iteration=${nextIteration}`]
  };
}

const graph = new StateGraph({
  name: 'PrimeReflectionGraph',
  trace: printLangGraphTrace
});

graph
  .addNode('generate', generateCode)
  .addNode('evaluate', evaluateCode)
  .addNode('reflect', reflectOnCode)
  .addNode('refine', refineCode)
  .addEdge(START, 'generate')
  .addEdge('generate', 'evaluate')
  .addEdge('evaluate', 'reflect')
  .addConditionalEdge('reflect', (state) => {
    if (state.feedback?.verdict === 'good_enough') return END;
    if ((state.iteration || 0) >= 2) return END;
    return 'refine';
  })
  .addEdge('refine', 'evaluate');

const result = await graph.run({ task }, { maxSteps: 12 });

const finalCode = extractJavaScriptCode(result.state.code);
const codeArtifact = await artifactStore.writeText('get-primes.js', finalCode);
const traceArtifact = await artifactStore.writeText('graph-trace.json', JSON.stringify({
  stop_reason: result.stop_reason,
  history: result.history,
  final_evaluation: result.state.final_evaluation,
  feedbacks: result.state.feedbacks,
  notes: result.state.notes
}, null, 2));

printLangGraphSummary(result, [
  { label: 'Final code', file: codeArtifact },
  { label: 'Graph trace', file: traceArtifact }
]);
