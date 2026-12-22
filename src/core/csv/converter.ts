import { normalizeAnswer } from '../matching/wordMatcher';
import { LessonPack, VocabularyItem } from '../types/lesson';

export interface CsvConvertOptions {
  title?: string;
  source?: 'builtin' | 'csv' | 'folder';
}

function detectDelimiter(cleanText: string): ',' | ';' {
  const firstLine = cleanText.split(/\r?\n/, 1)[0] ?? '';
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas++;
      if (ch === ';') semicolons++;
    }
  }
  return semicolons > commas ? ';' : ',';
}

/**
 * Parse RFC-4180 CSV text (handles UTF-8 BOM, ',' or ';' delimiter,
 * quoted fields, embedded commas/newlines, and "" escapes).
 */
export function parseCsvRows(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(cleanText);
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
    } else if (char === delimiter) {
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

function wrapLines(text: string, maxCharsPerLine = 16, maxLines = 4): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w.length > maxCharsPerLine ? w.slice(0, maxCharsPerLine - 1) + '…' : w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Generates a crisp SVG card displaying `word` (used when type=1 phrase,
 * or when type=0 vocab has an empty/invalid image link).
 */
export function createWordCardImage(
  wordText: string,
  language = 'en',
  itemType = 0
): string {
  const safeLang = language.toUpperCase().replace(/[<>&"']/g, '').slice(0, 6);
  const lines = wrapLines(wordText.replace(/[<>&"']/g, ''), 16, 4);
  const fontSize =
    lines.length === 1 && lines[0].length <= 10
      ? 22
      : lines.length <= 2
      ? 18
      : lines.length === 3
      ? 15
      : 13;
  const lineHeight = fontSize + 5;
  const startY = 84 - ((lines.length - 1) * lineHeight) / 2;

  const isPhrase = itemType === 1;
  const bg = isPhrase ? '#eff6ff' : '#fefce8';
  const stroke = isPhrase ? '#3b82f6' : '#f59e0b';
  const badgeBg = isPhrase ? '#2563eb' : '#d97706';
  const icon = isPhrase ? '💬' : '🔤';

  const tspans = lines
    .map(
      (line, i) =>
        `<text x="90" y="${(startY + i * lineHeight).toFixed(1)}" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="${fontSize}" font-weight="800" fill="#0f172a">${line}</text>`
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
    <rect width="174" height="134" x="3" y="3" rx="20" fill="${bg}" stroke="${stroke}" stroke-width="4"/>
    <rect x="14" y="12" width="46" height="20" rx="10" fill="${badgeBg}"/>
    <text x="37" y="26" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="800" fill="#ffffff">${safeLang}</text>
    <text x="158" y="27" text-anchor="middle" font-size="16">${icon}</text>
    ${tspans}
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Intermediate converter: transforms a single teacher CSV into a normalized LessonPack.
 * Required columns: word, language, accepted_answers, type (0 = vocab, 1 = phrase).
 * Optional columns: image (URL), hint, audio (URL).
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
      warnings: [
        'File CSV không có dữ liệu từ vựng (cần dòng tiêu đề và ít nhất 1 dòng dữ liệu).',
      ],
    };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idxWord = headers.indexOf('word');
  const idxImage = headers.indexOf('image');
  const idxLang = headers.indexOf('language');
  const idxAccepted = headers.indexOf('accepted_answers');
  const idxHint = headers.indexOf('hint');
  const idxAudio = headers.indexOf('audio');
  const idxType =
    headers.indexOf('type') !== -1
      ? headers.indexOf('type')
      : headers.indexOf('vocab_or_phrase') !== -1
      ? headers.indexOf('vocab_or_phrase')
      : headers.indexOf('vocab or phrase') !== -1
      ? headers.indexOf('vocab or phrase')
      : headers.indexOf('vocab or pharse');

  const missingHeaders: string[] = [];
  if (idxWord === -1) missingHeaders.push('word');
  if (idxLang === -1) missingHeaders.push('language');
  if (idxAccepted === -1) missingHeaders.push('accepted_answers');
  if (idxType === -1) missingHeaders.push('type');

  if (missingHeaders.length > 0) {
    return {
      id: `lesson-${Date.now()}`,
      title: options.title ?? 'Bài học CSV',
      language: 'en',
      items: [],
      source: options.source ?? 'csv',
      warnings: [
        `Thiếu cột bắt buộc trong dòng tiêu đề CSV: ${missingHeaders.join(', ')}.`,
      ],
    };
  }

  const items: VocabularyItem[] = [];
  const seenKeys = new Set<string>();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const rawWord = (row[idxWord] ?? '').trim();
    const rawLang = (row[idxLang] ?? '').trim();
    const rawAccepted = (row[idxAccepted] ?? '').trim();
    const rawType = (row[idxType] ?? '').trim();

    if (!rawWord) {
      warnings.push(`Dòng ${r + 1}: bỏ qua vì thiếu cột bắt buộc "word".`);
      continue;
    }
    if (!rawLang) {
      warnings.push(
        `Dòng ${r + 1} ("${rawWord}"): bỏ qua vì thiếu cột bắt buộc "language".`
      );
      continue;
    }

    const acceptedAnswers = rawAccepted
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    if (acceptedAnswers.length === 0) {
      warnings.push(
        `Dòng ${r + 1} ("${rawWord}"): bỏ qua vì thiếu cột bắt buộc "accepted_answers".`
      );
      continue;
    }

    if (rawType === '' || !/^\d+$/.test(rawType)) {
      warnings.push(
        `Dòng ${r + 1} ("${rawWord}"): bỏ qua vì cột "type" phải là số (0 = vocab, 1 = phrase).`
      );
      continue;
    }
    const itemType = Number(rawType);

    const normalizedWord = normalizeAnswer(rawWord);
    const dedupKey = `${itemType}:${normalizedWord}`;
    if (seenKeys.has(dedupKey)) {
      warnings.push(`Dòng ${r + 1}: "${rawWord}" bị trùng lặp, đã bỏ qua.`);
      continue;
    }
    seenKeys.add(dedupKey);

    const rawImage = idxImage >= 0 ? (row[idxImage] ?? '').trim() : '';
    const hasValidUrl = rawImage !== '' && isDirectUrl(rawImage);
    if (itemType === 0 && rawImage && !hasValidUrl) {
      warnings.push(
        `Dòng ${r + 1} ("${rawWord}"): link ảnh "${rawImage}" không hợp lệ (cần URL http/https), dùng chữ "word" thay thế.`
      );
    }

    // type = 0 (vocab): show image URL if present, otherwise fallback to word card
    // type = 1 (phrase): always show word card
    const resolvedImage =
      itemType === 0 && hasValidUrl
        ? rawImage
        : createWordCardImage(rawWord, rawLang, itemType);

    const rawAudio = idxAudio >= 0 ? (row[idxAudio] ?? '').trim() : '';
    const audio = rawAudio && isDirectUrl(rawAudio) ? rawAudio : undefined;
    const hint =
      idxHint >= 0 ? (row[idxHint] ?? '').trim() || undefined : undefined;

    items.push({
      id: `item-${r}-${itemType}-${normalizedWord.replace(/\s+/g, '-')}`,
      itemType,
      word: rawWord.replace(/\s+/g, ' '),
      normalizedWord,
      acceptedAnswers,
      image: resolvedImage,
      rawImage,
      language: rawLang,
      audio,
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
    'word,image,language,accepted_answers,hint,type',
    'apple,https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f34e.svg,en,apple|an apple|red apple,quả táo,0',
    'cat,https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f431.svg,en,cat|a cat,con mèo,0',
    'dog,,en,dog|a dog,con chó (trống ảnh -> hiện chữ),0',
    '"I ___ a student.",,en,am,động từ to be,1',
    '"What color is the sun?",,en,yellow|it is yellow,màu mặt trời,1',
    '"She ___ to school every day.",,en,goes,hiện tại đơn,1',
  ].join('\n');
}
