import { createOpenAIClient } from '../src/openai-client.mjs';
import { LocalArtifactStore, extractLatestFencedCode } from '../src/core/artifact-store.mjs';
import {
  AssistantAgent,
  RoundRobinTeam,
  UserProxyAgent,
  textMentionTermination
} from '../src/patterns/autogen/index.mjs';
import { printTrace } from '../src/trace.mjs';

const { client, model } = createOpenAIClient();
const artifactStore = new LocalArtifactStore({ rootDir: 'artifacts/autogen-btc-app' });
let deliveredArtifact = null;

const productManager = new AssistantAgent({
  name: 'ProductManager',
  description: '将用户需求转化为清晰、可验收的产品方案。',
  client,
  model,
  temperature: 0.2,
  systemMessage: [
    '你是一位经验丰富的产品经理，负责需求分析和项目规划。',
    '请输出：需求理解、功能模块、实现优先级、验收标准。',
    '完成分析后，明确请 Engineer 开始实现。',
    '回答使用中文。'
  ].join('\n')
});

const engineer = new AssistantAgent({
  name: 'Engineer',
  description: '根据产品方案编写可运行、可审查的实现代码。',
  client,
  model,
  temperature: 0.15,
  systemMessage: [
    '你是一位资深软件工程师，擅长 JavaScript 和前端应用开发。',
    '请基于产品经理的方案给出完整实现。',
    '代码必须是一个完整的单文件静态应用，使用浏览器原生 HTML/CSS/JavaScript。',
    '请只把最终应用代码放在一个 ```html 代码块中，且必须包含 <!doctype html>、加载状态、错误处理和刷新按钮。',
    '必须内置至少两个公开 HTTPS 行情 API 作为 fallback，优先使用 Binance BTCUSDT，再尝试 CoinGecko BTC/USD。',
    '如果所有请求失败，页面要展示可理解的错误信息，并说明可能是网络、代理或 API 限流问题。',
    '完成实现后，明确请 CodeReviewer 检查。',
    '回答使用中文。'
  ].join('\n')
});

const codeReviewer = new AssistantAgent({
  name: 'CodeReviewer',
  description: '审查代码质量、健壮性、可维护性和安全风险。',
  client,
  model,
  temperature: 0.1,
  systemMessage: [
    '你是一位严格的代码审查员。',
    '请审查 Engineer 的实现，指出主要问题、风险和必须修改项。',
    '必须检查 Engineer 是否提供了一个完整 ```html 代码块，以及它是否可作为单文件静态应用保存运行。',
    '如果实现可以验收，请给出简短验收意见。',
    '完成审查后，明确说“代码审查完成，请用户代理测试”。',
    '回答使用中文。'
  ].join('\n')
});

const userProxy = new UserProxyAgent({
  name: 'UserProxy',
  description: '代表最终用户进行验收，并在任务完成后终止协作。',
  async reply({ messages }) {
    const lastMessage = messages.at(-1)?.content || '';

    if (/代码审查完成|请用户代理测试|可以验收/.test(lastMessage)) {
      const html = extractLatestFencedCode(messages, { speaker: 'Engineer', language: 'html' });

      if (!html) {
        return [
          '用户代理测试失败：没有找到 Engineer 输出的 ```html 代码块。',
          '请 Engineer 重新输出完整单文件 HTML 应用，然后 CodeReviewer 再次检查。'
        ].join('\n');
      }

      deliveredArtifact = await artifactStore.writeText('index.html', html);

      return [
        '我作为用户代理已完成验收：需求分析、实现、代码审查和本地交付物写入链路完整。',
        `应用载体已写入：${deliveredArtifact.relative_path}`,
        '可以直接用浏览器打开这个 index.html 查看生成的静态应用。',
        'TERMINATE'
      ].join('\n');
    }

    return '我代表用户确认收到当前进展，请团队继续推进到可验收状态。';
  }
});

const task = [
  '我们需要开发一个比特币价格显示应用。',
  '核心功能：实时显示 BTC/USD 当前价格，展示 24 小时涨跌幅，提供刷新按钮。',
  '技术要求：使用浏览器原生 HTML/CSS/JavaScript，界面简洁，包含加载状态和错误处理。',
  '交付要求：Engineer 必须输出一个完整 ```html 代码块，UserProxy 会把它保存为本地静态应用文件。',
  '请团队从需求分析、代码实现、代码审查到用户验收完整协作一次。'
].join('\n');

const team = new RoundRobinTeam({
  name: 'SoftwareDevelopmentTeam',
  participants: [productManager, engineer, codeReviewer, userProxy],
  termination: textMentionTermination('TERMINATE'),
  maxTurns: 12
});

printTrace('AutoGen 风格示例', 'RoundRobinTeam：ProductManager -> Engineer -> CodeReviewer -> UserProxy');

const result = await team.run(task);

printTrace('AutoGen 协作结果摘要', {
  team: result.team,
  stop_reason: result.stop_reason,
  turns: result.turns,
  participants: team.participants.map((agent) => agent.name),
  delivered_artifact: deliveredArtifact
});
