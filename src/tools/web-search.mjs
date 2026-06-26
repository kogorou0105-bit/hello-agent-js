function decodeHtml(value = '') {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function stripHtml(value = '') {
  return decodeHtml(value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function extractDuckDuckGoUrl(rawUrl) {
  try {
    const decodedUrl = decodeHtml(rawUrl);
    const absoluteUrl = decodedUrl.startsWith('//') ? `https:${decodedUrl}` : decodedUrl;
    const url = new URL(absoluteUrl);
    const redirected = url.searchParams.get('uddg');
    return redirected ? decodeURIComponent(redirected) : url.toString();
  } catch {
    return decodeHtml(rawUrl);
  }
}

function parseDuckDuckGoResults(html, limit) {
  const results = [];
  const resultPattern = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;

  for (const match of html.matchAll(resultPattern)) {
    results.push({
      title: stripHtml(match[2]),
      url: extractDuckDuckGoUrl(match[1]),
      snippet: stripHtml(match[3])
    });

    if (results.length >= limit) break;
  }

  return results;
}

async function searchDuckDuckGo({ query, max_results = 5 }) {
  const url = new URL('https://html.duckduckgo.com/html/');
  url.searchParams.set('q', query);

  const response = await fetch(url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; llm-agent-learning-demo/1.0)',
      accept: 'text/html'
    }
  });

  if (!response.ok) {
    throw new Error(`DuckDuckGo search failed: HTTP ${response.status}`);
  }

  const html = await response.text();
  const results = parseDuckDuckGoResults(html, max_results);

  return {
    query,
    provider: 'duckduckgo_html',
    fetched_at: new Date().toISOString(),
    results
  };
}

export const webSearchTools = [
  {
    type: 'function',
    function: {
      name: 'web_search',
      description: 'Search the public web for current information. Use it for prices, availability, product release status, and buying recommendations that may change over time.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'A precise web search query.' },
          max_results: { type: 'integer', description: 'Maximum number of results to return, usually 3 to 8.' }
        },
        required: ['query']
      }
    }
  }
];

export const webSearchToolHandlers = {
  web_search: async ({ query, max_results }) => searchDuckDuckGo({
    query,
    max_results: Math.min(Math.max(Number(max_results) || 5, 1), 8)
  })
};
