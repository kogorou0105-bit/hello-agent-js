export function printTrace(title, value) {
  console.log(`\n=== ${title} ===`);

  if (typeof value === 'string') {
    console.log(value);
    return;
  }

  console.log(JSON.stringify(value, null, 2));
}

export function summarizeOpenAITools(tools) {
  return tools.map((tool) => ({
    name: tool.function.name,
    description: tool.function.description
  }));
}
