import { printTrace } from './trace.mjs';

function parseToolArguments(args) {
  if (!args) return {};
  if (typeof args === 'object') return args;

  try {
    return JSON.parse(args);
  } catch {
    return { raw: args };
  }
}

function hasSatisfiedMinimumToolCalls(toolCallCounts, minimumToolCalls) {
  return Object.entries(minimumToolCalls).every(([toolName, minimumCount]) => (
    (toolCallCounts[toolName] || 0) >= minimumCount
  ));
}

export async function runOpenAIToolLoop({
  client,
  model,
  messages,
  tools,
  toolHandlers,
  maxRounds = 5,
  temperature = 0.4,
  toolChoice = 'auto',
  minimumToolCalls = {}
}) {
  const toolCallCounts = {};

  for (let round = 1; round <= maxRounds; round += 1) {
    const currentToolChoice = typeof toolChoice === 'function'
      ? toolChoice({ round, messages })
      : toolChoice;

    printTrace(`第 ${round} 轮：请求模型`, {
      model,
      message_count: messages.length,
      tool_choice: currentToolChoice,
      note: '这里打印的是可观测执行轨迹，不是模型隐藏思考。'
    });

    const completion = await client.chat.completions.create({
      model,
      messages,
      tools,
      tool_choice: currentToolChoice,
      temperature
    });

    const assistantMessage = completion.choices[0]?.message;

    if (!assistantMessage) {
      throw new Error('Model returned no assistant message.');
    }

    messages.push(assistantMessage);

    if (assistantMessage.content) {
      printTrace('模型可见说明', assistantMessage.content);
    }

    if (!assistantMessage.tool_calls?.length) {
      if (!hasSatisfiedMinimumToolCalls(toolCallCounts, minimumToolCalls)) {
        printTrace('继续执行原因', {
          tool_call_counts: toolCallCounts,
          minimum_tool_calls: minimumToolCalls,
          note: '还没有完成示例要求的最少工具调用次数，继续让模型选择下一步行动。'
        });

        messages.push({
          role: 'user',
          content: `Continue the ReAct process. You have not completed the required minimum tool calls yet: ${JSON.stringify(minimumToolCalls)}. Call the appropriate tool next.`
        });
        continue;
      }

      printTrace('最终回答', assistantMessage.content || '(empty)');
      return assistantMessage.content || '';
    }

    for (const toolCall of assistantMessage.tool_calls) {
      const toolName = toolCall.function.name;
      const args = parseToolArguments(toolCall.function.arguments);
      const handler = toolHandlers[toolName];

      toolCallCounts[toolName] = (toolCallCounts[toolName] || 0) + 1;

      printTrace('模型决定调用工具', { tool: toolName, arguments: args });

      const result = handler ? await handler(args) : { error: `Unknown tool: ${toolName}` };
      printTrace('工具返回', result);

      messages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: JSON.stringify(result)
      });
    }
  }

  throw new Error(`Tool loop exceeded maxRounds=${maxRounds}.`);
}
