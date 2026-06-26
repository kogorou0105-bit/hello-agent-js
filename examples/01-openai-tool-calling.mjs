import { createOpenAIClient } from '../src/openai-client.mjs';
import { runOpenAIToolLoop } from '../src/tool-loop.mjs';
import { printTrace, summarizeOpenAITools } from '../src/trace.mjs';
import { travelToolHandlers, travelTools } from '../src/tools/travel.mjs';

const { client, model } = createOpenAIClient();

const userRequest = '帮我规划一下厦门旅游。我从北京出发，计划玩 3 天，预算中等，希望有美食、海边和轻松的行程。出发日期为6.25';

const messages = [
  {
    role: 'system',
    content: [
      'You are a travel planning assistant.',
      'Use the provided tools when weather, flight, or hotel information would help.',
      'Do not reveal hidden chain-of-thought. Instead, provide a concise visible decision log before the final itinerary.',
      'Answer in Chinese.'
    ].join('\n')
  },
  { role: 'user', content: userRequest }
];

printTrace('用户输入', userRequest);
printTrace('提供给模型的工具', summarizeOpenAITools(travelTools));

await runOpenAIToolLoop({
  client,
  model,
  messages,
  tools: travelTools,
  toolHandlers: travelToolHandlers
});
