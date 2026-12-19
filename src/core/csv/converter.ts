import { normalizeAnswer } from '../matching/wordMatcher';
import { LessonPack, VocabularyItem } from '../types/lesson';

export interface CsvConvertOptions {
  title?: string;
  source?: 'builtin' | 'csv' | 'folder';
  /** Map of relative path / lowercase filename -> object URL */
  fileMap?: Map<string, string>;
}

/**
 * Parse RFC-4180 CSV text (handles UTF-8 BOM, quoted fields, embedded commas/newlines, "" escapes).
 */
export function parseCsvRows(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ''));
}

function isDirectUrl(value: string): boolean {
  return /^(https?:\/\/|data:|blob:|\/)/i.test(value.trim());
}

function createPlaceholderImage(word: string): string {
  const label = word.slice(0, 12).replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="20" fill="#fef3c7" stroke="#f59e0b" stroke-width="4"/><text x="60" y="54" text-anchor="middle" font-size="34">🖼️</text><text x="60" y="88" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="bold" fill="#92400e">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function resolveAsset(
  rawPath: string,
  fileMap?: Map<string, string>
): { url: string | undefined; found: boolean } {
  const trimmed = rawPath.trim();
  if (!trimmed) return { url: undefined, found: false };
  if (isDirectUrl(trimmed)) return { url: trimmed, found: true };

  if (fileMap) {
    const normPath = trimmed.replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
    if (fileMap.has(normPath)) {
      return { url: fileMap.get(normPath), found: true };
    }
    const baseName = normPath.split('/').pop() ?? normPath;
    if (fileMap.has(baseName)) {
      return { url: fileMap.get(baseName), found: true };
    }
  }

  return { url: undefined, found: false };
}

/**
 * Intermediate converter: transforms teacher CSV text (+ optional folder assets)
 * into a normalized LessonPack shared across all minigames.
 */
export function convertCsvToLessonPack(
  csvText: string,
  options: CsvConvertOptions = {}
): LessonPack {
  const rows = parseCsvRows(csvText);
  const warnings: string[] = [];

  if (rows.length < 2) {
    return {
      id: `lesson-${Date.now()}`,
      title: options.title ?? 'Bài học CSV',
      language: 'en',
      items: [],
      source: options.source ?? 'csv',
      warnings: ['File CSV không có dữ liệu từ vựng (cần dòng tiêu đề và ít nhất 1 dòng dữ liệu).'],
    };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idxWord = headers.indexOf('word');
  const idxImage = headers.indexOf('image');
  const idxLang = headers.indexOf('language');
  const idxAccepted = headers.indexOf('accepted_answers');
  const idxAudio = headers.indexOf('audio');
  const idxHint = headers.indexOf('hint');

  if (idxWord === -1) {
    return {
      id: `lesson-${Date.now()}`,
      title: options.title ?? 'Bài học CSV',
      language: 'en',
      items: [],
      source: options.source ?? 'csv',
      warnings: ['Thiếu cột bắt buộc "word" trong dòng tiêu đề CSV.'],
    };
  }

  if (idxImage === -1) {
    warnings.push('Không tìm thấy cột "image" trong CSV — sẽ dùng ảnh minh họa mặc định.');
  }

  const items: VocabularyItem[] = [];
  const seenWords = new Set<string>();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const rawWord = (row[idxWord] ?? '').trim();
    if (!rawWord) {
      warnings.push(`Dòng ${r + 1}: bỏ qua vì cột "word" đang trống.`);
      continue;
    }

    const normalizedWord = normalizeAnswer(rawWord);
    if (seenWords.has(normalizedWord)) {
      warnings.push(`Dòng ${r + 1}: từ "${rawWord}" bị trùng lặp, đã bỏ qua.`);
      continue;
    }
    seenWords.add(normalizedWord);

    const rawImage = idxImage >= 0 ? (row[idxImage] ?? '').trim() : '';
    const resolvedImage = resolveAsset(rawImage, options.fileMap);
    if (rawImage && !resolvedImage.found) {
      warnings.push(
        `Dòng ${r + 1} ("${rawWord}"): không tìm thấy ảnh "${rawImage}", dùng ảnh thay thế.`
      );
    }

    const rawAudio = idxAudio >= 0 ? (row[idxAudio] ?? '').trim() : '';
    const resolvedAudio = resolveAsset(rawAudio, options.fileMap);
    if (rawAudio && !resolvedAudio.found) {
      warnings.push(
        `Dòng ${r + 1} ("${rawWord}"): không tìm thấy file audio "${rawAudio}", sẽ dùng giọng đọc TTS.`
      );
    }

    const rawAccepted = idxAccepted >= 0 ? (row[idxAccepted] ?? '').trim() : '';
    const acceptedAnswers = rawAccepted
      ? rawAccepted
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const language = (idxLang >= 0 ? (row[idxLang] ?? '').trim() : '') || 'en';
    const hint = idxHint >= 0 ? (row[idxHint] ?? '').trim() || undefined : undefined;

    items.push({
      id: `item-${r}-${normalizedWord.replace(/\s+/g, '-')}`,
      word: rawWord.replace(/\s+/g, ' '),
      normalizedWord,
      acceptedAnswers,
      image: resolvedImage.url ?? createPlaceholderImage(rawWord),
      rawImage,
      language,
      audio: resolvedAudio.url,
      hint,
    });
  }

  const primaryLanguage = items[0]?.language ?? 'en';

  return {
    id: `lesson-${Date.now()}`,
    title: options.title ?? 'Bài học từ CSV',
    language: primaryLanguage,
    items,
    source: options.source ?? 'csv',
    warnings,
  };
}

/**
 * Picks up to `count` unique random vocabulary items for a game session.
 */
export function pickRandomWords(
  items: VocabularyItem[],
  count: number
): VocabularyItem[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(1, Math.min(count, copy.length)));
}

export function generateSampleCsv(): string {
  return [
    'word,image,language,accepted_answers,hint',
    'apple,https://twemoji.maxcdn.com/v/latest/svg/1f34e.svg,en,an apple|red apple,quả táo',
    'cat,https://twemoji.maxcdn.com/v/latest/svg/1f431.svg,en,a cat,con mèo',
    'dog,https://twemoji.maxcdn.com/v/latest/svg/1f436.svg,en,a dog,con chó',
    'banana,https://twemoji.maxcdn.com/v/latest/svg/1f34c.svg,en,,quả chuối',
    'ice cream,https://twemoji.maxcdn.com/v/latest/svg/1f366.svg,en,,kem',
    'butterfly,https://twemoji.maxcdn.com/v/latest/svg/1f98b.svg,en,,con bướm',
  ].join('\n');
}
