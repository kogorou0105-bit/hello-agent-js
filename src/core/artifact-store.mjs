import fs from 'node:fs/promises';
import path from 'node:path';

function ensureSafeRelativePath(relativePath) {
  if (!relativePath || path.isAbsolute(relativePath)) {
    throw new Error('Artifact path must be a non-empty relative path.');
  }

  const normalized = path.normalize(relativePath);
  if (normalized.startsWith('..') || normalized.includes(`${path.sep}..${path.sep}`)) {
    throw new Error(`Unsafe artifact path: ${relativePath}`);
  }

  return normalized;
}

export class LocalArtifactStore {
  constructor({ rootDir = 'artifacts' } = {}) {
    this.rootDir = path.resolve(process.cwd(), rootDir);
  }

  resolve(relativePath) {
    const safePath = ensureSafeRelativePath(relativePath);
    const absolutePath = path.resolve(this.rootDir, safePath);

    if (!absolutePath.startsWith(`${this.rootDir}${path.sep}`) && absolutePath !== this.rootDir) {
      throw new Error(`Artifact path escapes root directory: ${relativePath}`);
    }

    return { safePath, absolutePath };
  }

  async writeText(relativePath, content) {
    const { safePath, absolutePath } = this.resolve(relativePath);
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, content, 'utf8');

    return {
      relative_path: path.join(path.relative(process.cwd(), this.rootDir), safePath),
      absolute_path: absolutePath,
      bytes: Buffer.byteLength(content, 'utf8')
    };
  }
}

export function extractLatestFencedCode(messages, {
  speaker,
  language = 'html'
} = {}) {
  const candidates = (messages || [])
    .filter((message) => !speaker || message.name === speaker)
    .toReversed();

  const languagePattern = language ? `${language}|${language.toUpperCase()}` : '[a-zA-Z0-9_-]*';
  const fencedPattern = new RegExp('```(?:' + languagePattern + ')?\\s*([\\s\\S]*?)```', 'g');

  for (const message of candidates) {
    const matches = [...message.content.matchAll(fencedPattern)];
    const code = matches.at(-1)?.[1]?.trim();
    if (code) return code;
  }

  return '';
}
