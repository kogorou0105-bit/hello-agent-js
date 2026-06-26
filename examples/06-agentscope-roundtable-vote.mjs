import { createOpenAIClient } from '../src/openai-client.mjs';
import {
  DialogAgent,
  MsgHub,
  createMsg,
  fanoutPipeline,
  printAgentScopeBanner,
  printAgentScopeTrace,
  printLifecycleSummary,
  printRoundtableTranscript,
  printVoteSummary,
  roundtablePipeline
} from '../src/patterns/agentscope/index.mjs';

const { client, model } = createOpenAIClient();

function extractJsonObject(text) {
  const cleaned = text.trim()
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

function tallyVotes(voteMessages) {
  const votes = voteMessages.map((message) => {
    const parsed = extractJsonObject(message.content) || {};
    return {
      agent: message.name,
      vote: parsed.vote || '无法解析',
      reason: parsed.reason || message.content.slice(0, 120)
    };
  });

  const tally = votes.reduce((acc, vote) => {
    acc[vote.vote] = (acc[vote.vote] || 0) + 1;
    return acc;
  }, {});

  return { votes, tally };
}

function createThreeKingdomsAgent({ name, character, personality, roleFocus }) {
  return new DialogAgent({
    name,
    description: `${character}，负责从 ${roleFocus} 视角参与讨论。`,
    client,
    model,
    temperature: 0.25,
    systemMessage: [
      `你是 ${character}，正在参加一个 AgentScope 风格的消息驱动圆桌。`,
      `你的性格特点：${personality}`,
      `你的职责视角：${roleFocus}`,
      '你只能基于收到的消息进行观察和回复，不能直接调用其他智能体。',
      '回答使用中文，观点要鲜明，并主动回应你观察到的其他成员观点。'
    ].join('\n'),
    outputInstructions: [
      '如果主持人要求圆桌讨论，你必须在最后一行输出：讨论状态: 继续讨论 或 讨论状态: 可投票。',
      '如果主持人要求投票，你必须只返回 JSON，不要 Markdown。',
      '投票 JSON schema: { "vote": "允许无人审批" | "仅限低风险自动发布" | "必须人工审批" | "完全禁止生产发布", "reason": string }'
    ].join('\n')
  });
}

const agents = [
  createThreeKingdomsAgent({
    name: 'LiuBei',
    character: '刘备',
    personality: '重视用户信任、稳定交付和团队共识',
    roleFocus: '用户信任、责任边界与上线治理'
  }),
  createThreeKingdomsAgent({
    name: 'CaoCao',
    character: '曹操',
    personality: '务实果断，优先识别关键风险和控制成本',
    roleFocus: '效率、竞争优势和事故成本'
  }),
  createThreeKingdomsAgent({
    name: 'ZhugeLiang',
    character: '诸葛亮',
    personality: '谨慎周密，擅长策略、备选方案和风险预案',
    roleFocus: '发布架构、验证机制和回滚预案'
  }),
  createThreeKingdomsAgent({
    name: 'ZhangFei',
    character: '张飞',
    personality: '直接、有执行力，关注用户是否能立刻看懂和使用',
    roleFocus: '一线执行体验、告警噪音和事故响应'
  })
];

const hub = new MsgHub(agents, {
  name: 'AgentDeploymentDebateHub',
  trace: printAgentScopeTrace,
  enableAutoBroadcast: false
});

const agentNames = agents.map((agent) => agent.name);

printAgentScopeBanner('AgentScope 风格示例', 'MsgHub 广播议题 -> roundtablePipeline 多轮争论 -> fanoutPipeline 并行投票 -> 主持人汇总');

await hub.announce([
  '争议议题：是否应该允许 AI Agent 在无人审批的情况下，自动修改并发布生产环境代码？',
  '背景：AI Agent 能显著提升修复速度，但也可能绕过责任链、测试、合规和事故响应机制。',
  '候选立场：允许无人审批、仅限低风险自动发布、必须人工审批、完全禁止生产发布。'
].join('\n'));

const discussion = await roundtablePipeline({
  hub,
  agents: agentNames,
  topic: '是否应该允许 AI Agent 在无人审批的情况下，自动修改并发布生产环境代码？候选立场：允许无人审批、仅限低风险自动发布、必须人工审批、完全禁止生产发布。请围绕效率、责任、安全、合规、回滚和用户影响展开争论。',
  minRounds: 2,
  maxRounds: 4,
  broadcastResponses: true
});

const voteMessage = createMsg({
  name: 'Moderator',
  role: 'user',
  content: [
    '现在请投票，只能从以下四项选择一个：允许无人审批、仅限低风险自动发布、必须人工审批、完全禁止生产发布。',
    '请只返回 JSON：{ "vote": "...", "reason": "..." }'
  ].join('\n')
});

const voteMessages = await fanoutPipeline({
  hub,
  agents: agentNames,
  message: voteMessage,
  broadcastResponses: false
});

const voteResult = tallyVotes(voteMessages);

printRoundtableTranscript(discussion);
printVoteSummary(voteResult);

await Promise.all(agents.map((agent) => agent.destroy()));

printLifecycleSummary(agents);
