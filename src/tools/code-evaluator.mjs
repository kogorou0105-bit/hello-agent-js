import vm from 'node:vm';

export function extractJavaScriptCode(text) {
  const fenced = text.match(/```(?:javascript|js)?\s*([\s\S]*?)```/i);
  const code = fenced ? fenced[1] : text;

  return code
    .replace(/\bexport\s+(?=function|const|let|var)/g, '')
    .replace(/module\.exports\s*=\s*getPrimes\s*;?/g, '')
    .trim();
}

export function evaluatePrimeCode(rawCode) {
  const code = extractJavaScriptCode(rawCode);
  const staticAnalysis = {
    likely_uses_sieve: /new\s+Array\s*\(\s*n\s*\+\s*1\s*\)|i\s*\*\s*i\s*<=\s*n|j\s*=\s*i\s*\*\s*i/.test(code),
    likely_uses_trial_division: /%\s*(?:i|j|divisor)|Math\.sqrt|isPrime\s*\(/.test(code)
  };
  const script = `
${code}

if (typeof getPrimes !== 'function') {
  throw new Error('Expected a function named getPrimes.');
}

const cases = [
  { n: 0, expected: [] },
  { n: 1, expected: [] },
  { n: 2, expected: [2] },
  { n: 10, expected: [2, 3, 5, 7] },
  { n: 30, expected: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29] }
];

const tests = cases.map(({ n, expected }) => {
  const actual = getPrimes(n);
  return {
    n,
    expected,
    actual,
    passed: JSON.stringify(actual) === JSON.stringify(expected)
  };
});

const started = Date.now();
const primesUnder10000 = getPrimes(10000);
const durationMs = Date.now() - started;

({
  valid: tests.every((test) => test.passed),
  tests,
  performance: {
    n: 10000,
    expected_count: 1229,
    actual_count: Array.isArray(primesUnder10000) ? primesUnder10000.length : null,
    count_passed: Array.isArray(primesUnder10000) && primesUnder10000.length === 1229,
    duration_ms: durationMs
  }
});
`;

  try {
    const result = vm.runInNewContext(script, {}, { timeout: 1000 });

    return {
      ok: result.valid && result.performance.count_passed,
      code,
      static_analysis: staticAnalysis,
      result
    };
  } catch (error) {
    return {
      ok: false,
      code,
      static_analysis: staticAnalysis,
      error: error.message
    };
  }
}
