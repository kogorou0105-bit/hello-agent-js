export function buildInceptionPrompt({
  roleName,
  roleType,
  counterpartRoleName,
  task,
  constraints = [],
  doneMarker = '<SOLUTION>'
}) {
  const roleLabel = roleType === 'user' ? 'AI User' : 'AI Assistant';
  const counterpartLabel = roleType === 'user' ? 'AI Assistant' : 'AI User';
  const protocol = roleType === 'user'
    ? [
      'You drive the task forward by giving one concrete, actionable instruction per turn.',
      'Do not solve the whole task yourself. Ask the assistant to produce or revise specific parts.',
      'Use the assistant response to decide the next instruction.',
      `When the work is complete, ask the assistant to provide the final answer with ${doneMarker}.`
    ]
    : [
      'You execute the latest instruction from the user role.',
      'Do not ask unnecessary follow-up questions when you can make a reasonable assumption.',
      'Provide concrete deliverables, not just planning text.',
      `Only include ${doneMarker} when you are delivering the final complete result.`
    ];

  return [
    `You are ${roleName}, acting as the ${roleLabel} in a CAMEL-style role-playing collaboration.`,
    `Your counterpart is ${counterpartRoleName}, acting as the ${counterpartLabel}.`,
    '',
    `Shared task:\n${task}`,
    '',
    'Role-playing protocol:',
    ...protocol.map((item, index) => `${index + 1}. ${item}`),
    '',
    'Global constraints:',
    ...(constraints.length ? constraints : ['Keep the collaboration focused and concise.']).map((item, index) => `${index + 1}. ${item}`),
    '',
    'Do not reveal hidden chain-of-thought. Provide concise visible reasoning, decisions, and deliverables.',
    'Answer in Chinese unless the task explicitly requires another language.'
  ].join('\n');
}

export function buildInitialUserInstruction({ task, assistantRoleName, doneMarker = '<SOLUTION>' }) {
  return [
    `我们要协作完成这个任务：${task}`,
    `${assistantRoleName}，请先给出整体结构和第一版关键内容。`,
    `暂时不要输出 ${doneMarker}，除非你已经完成最终交付。`
  ].join('\n');
}
