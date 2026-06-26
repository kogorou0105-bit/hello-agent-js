import { createOpenAIClient } from '../src/openai-client.mjs';
import { LocalArtifactStore } from '../src/core/artifact-store.mjs';
import { renderDocumentHtml } from '../src/core/markdown-html.mjs';
import {
  RoleAgent,
  RolePlayingSession,
  buildInceptionPrompt,
  printCamelArtifactSummary,
  printCamelTrace
} from '../src/patterns/camel/index.mjs';

const { client, model } = createOpenAIClient();
const artifactStore = new LocalArtifactStore({ rootDir: 'artifacts/camel-procrastination-ebook' });
const doneMarker = '<SOLUTION>';

const task = [
  '创作一本面向普通读者的短篇科普电子书。',
  '主题：拖延症心理学。',
  '目标：既要科学严谨，又要有可读性和行动建议。',
  '交付格式：Markdown，包含标题、导语、3 个章节、一个自测清单、一个 7 天行动计划。'
].join('\n');

const constraints = [
  '心理学概念要通俗化，避免堆砌术语。',
  '每一章都要有一个生活化例子。',
  '行动建议必须具体、可执行。',
  `最终完整电子书必须包含 ${doneMarker}。`
];

const psychologistPrompt = buildInceptionPrompt({
  roleName: 'Psychologist',
  roleType: 'user',
  counterpartRoleName: 'Writer',
  task,
  constraints,
  doneMarker
});

const writerPrompt = buildInceptionPrompt({
  roleName: 'Writer',
  roleType: 'assistant',
  counterpartRoleName: 'Psychologist',
  task,
  constraints,
  doneMarker
});

const psychologist = new RoleAgent({
  name: 'Psychologist',
  description: '负责提供心理学理论、研究视角和干预建议。',
  roleType: 'user',
  client,
  model,
  temperature: 0.25,
  inceptionPrompt: psychologistPrompt
});

const writer = new RoleAgent({
  name: 'Writer',
  description: '负责把专业内容写成结构清晰、可读性强的科普文本。',
  roleType: 'assistant',
  client,
  model,
  temperature: 0.35,
  inceptionPrompt: writerPrompt
});

function formatTranscript(transcript) {
  return transcript.map((turn, index) => [
    `## ${index + 1}. ${turn.name} (${turn.role})`,
    '',
    turn.content
  ].join('\n')).join('\n\n');
}

printCamelTrace('CAMEL 风格示例', 'Psychologist(AI User) <-> Writer(AI Assistant)，通过 Inception Prompting 自主协作生成电子书。');

const session = new RolePlayingSession({
  task,
  userAgent: psychologist,
  assistantAgent: writer,
  doneMarker,
  minTurns: 2,
  maxTurns: 5,
  trace: printCamelTrace
});

const result = await session.run([
  '请先设计电子书结构，并写出导语和第一章初稿。',
  '第一章要解释拖延不是简单懒惰，而是情绪调节、奖励延迟和任务厌恶共同作用的结果。',
  `暂时不要输出 ${doneMarker}。`
].join('\n'));

const ebookHtml = renderDocumentHtml({
  title: '拖延症心理学短篇电子书',
  subtitle: '由 CAMEL 风格 Psychologist × Writer 双角色协作生成',
  markdown: result.final_content
});

const ebookArtifact = await artifactStore.writeText('ebook.md', result.final_content);
const htmlArtifact = await artifactStore.writeText('ebook.html', ebookHtml);
const transcriptArtifact = await artifactStore.writeText('transcript.md', formatTranscript(result.transcript));

printCamelArtifactSummary(result, [
  { label: 'Markdown ebook', file: ebookArtifact },
  { label: 'HTML ebook', file: htmlArtifact },
  { label: 'Transcript', file: transcriptArtifact }
]);
