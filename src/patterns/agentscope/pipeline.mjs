import { createMsg, summarizeMsg } from './msg.mjs';

export async function fanoutPipeline({
  hub,
  agents,
  message,
  from = 'Moderator',
  broadcastResponses = false,
  trace = hub?.trace
}) {
  if (!hub) throw new Error('fanoutPipeline requires a hub.');
  if (!agents?.length) throw new Error('fanoutPipeline requires target agents.');

  const inputMsg = typeof message === 'string'
    ? createMsg({ name: from, role: 'user', content: message })
    : message;

  trace?.('AgentScope fanoutPipeline 启动', {
    hub: hub.name,
    targets: agents,
    message: summarizeMsg(inputMsg),
    broadcast_responses: broadcastResponses
  });

  const responses = await Promise.all(agents.map(async (agentName) => {
    try {
      return await hub.ask(agentName, inputMsg, { broadcastResponse: broadcastResponses });
    } catch (error) {
      return createMsg({
        name: agentName,
        role: 'assistant',
        content: `ERROR: ${error.message}`,
        metadata: { error: true }
      });
    }
  }));

  trace?.('AgentScope fanoutPipeline 结束', {
    responses: responses.map(summarizeMsg)
  });

  return responses;
}

export async function sequentialPipeline({ hub, agents, message, from = 'Moderator' }) {
  if (!hub) throw new Error('sequentialPipeline requires a hub.');
  const responses = [];
  let currentMsg = typeof message === 'string'
    ? createMsg({ name: from, role: 'user', content: message })
    : message;

  for (const agentName of agents) {
    const response = await hub.ask(agentName, currentMsg, { broadcastResponse: true });
    responses.push(response);
    currentMsg = response;
  }

  return responses;
}

function wantsMoreDiscussion(messages) {
  return messages.some((message) => /讨论状态\s*[:：]\s*继续讨论|CONTINUE/i.test(message.content));
}

function allReadyToVote(messages) {
  return messages.length > 0 && messages.every((message) => /讨论状态\s*[:：]\s*可投票|READY_TO_VOTE/i.test(message.content));
}

export async function roundtablePipeline({
  hub,
  agents,
  topic,
  from = 'Moderator',
  minRounds = 2,
  maxRounds = 4,
  broadcastResponses = true,
  trace = hub?.trace
}) {
  if (!hub) throw new Error('roundtablePipeline requires a hub.');
  if (!agents?.length) throw new Error('roundtablePipeline requires target agents.');
  if (!topic) throw new Error('roundtablePipeline requires a topic.');

  const rounds = [];
  let stopReason = '';

  for (let round = 1; round <= maxRounds; round += 1) {
    const message = createMsg({
      name: from,
      role: 'user',
      content: [
        `圆桌第 ${round} 轮。`,
        `议题：${topic}`,
        round === 1
          ? '请先提出你的独立判断：最大风险是什么、为什么重要、建议怎么处理。'
          : '请基于你已经观察到的其他成员发言，回应至少一个不同观点，并更新你的建议。',
        '',
        '本轮回复要求：',
        '1. 先给出你的观点和理由。',
        '2. 最后一行必须二选一：',
        '   讨论状态: 继续讨论',
        '   讨论状态: 可投票'
      ].join('\n'),
      metadata: { round, topic, phase: 'roundtable_discussion' }
    });

    trace?.('AgentScope roundtablePipeline 轮次开始', {
      round,
      min_rounds: minRounds,
      max_rounds: maxRounds
    });

    const responses = await fanoutPipeline({
      hub,
      agents,
      message,
      from,
      broadcastResponses,
      trace
    });

    rounds.push({ round, message, responses });

    const reachedMinimum = round >= minRounds;
    const readyToVote = allReadyToVote(responses);
    const shouldContinue = wantsMoreDiscussion(responses);

    trace?.('AgentScope roundtablePipeline 轮次决策', {
      round,
      reached_minimum: reachedMinimum,
      ready_to_vote: readyToVote,
      wants_more_discussion: shouldContinue
    });

    if (!reachedMinimum) continue;

    if (readyToVote) {
      stopReason = `all agents ready after round ${round}`;
      break;
    }

    if (!shouldContinue) {
      stopReason = `no explicit continue request after round ${round}`;
      break;
    }
  }

  if (!stopReason) stopReason = `reached maxRounds=${maxRounds}`;

  trace?.('AgentScope roundtablePipeline 结束', {
    stop_reason: stopReason,
    rounds: rounds.length
  });

  return {
    rounds,
    stop_reason: stopReason,
    responses: rounds.flatMap((round) => round.responses)
  };
}
