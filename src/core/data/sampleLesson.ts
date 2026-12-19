import { convertCsvToLessonPack } from '../csv/converter';
import { LessonPack } from '../types/lesson';

function svgCard(bg: string, emoji: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <radialGradient id="g" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="${bg}"/>
      </radialGradient>
    </defs>
    <rect width="116" height="116" x="2" y="2" rx="24" fill="url(#g)" stroke="${accent}" stroke-width="4"/>
    <text x="60" y="76" text-anchor="middle" font-size="62">${emoji}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const BUILTIN_ROWS = [
  ['word', 'image', 'language', 'accepted_answers', 'hint'],
  ['cat', svgCard('#fde68a', '🐱', '#f59e0b'), 'en', 'a cat', 'con mèo (3 chữ cái)'],
  ['dog', svgCard('#fed7aa', '🐶', '#ea580c'), 'en', 'a dog', 'con chó (3 chữ cái)'],
  ['sun', svgCard('#fef08a', '☀️', '#eab308'), 'en', 'the sun', 'mặt trời (3 chữ cái)'],
  ['bus', svgCard('#bae6fd', '🚌', '#0284c7'), 'en', 'a bus', 'xe buýt (3 chữ cái)'],
  ['apple', svgCard('#fecaca', '🍎', '#dc2626'), 'en', 'an apple|red apple', 'quả táo'],
  ['book', svgCard('#ddd6fe', '📘', '#7c3aed'), 'en', 'a book', 'quyển sách'],
  ['fish', svgCard('#cffafe', '🐟', '#0891b2'), 'en', 'a fish', 'con cá'],
  ['cake', svgCard('#fbcfe8', '🎂', '#db2777'), 'en', 'a cake|birthday cake', 'bánh kem'],
  ['banana', svgCard('#fef9c3', '🍌', '#ca8a04'), 'en', 'a banana', 'quả chuối'],
  ['flower', svgCard('#fce7f3', '🌸', '#ec4899'), 'en', 'a flower', 'bông hoa'],
  ['rainbow', svgCard('#e0f2fe', '🌈', '#2563eb'), 'en', 'a rainbow', 'cầu vồng'],
  ['umbrella', svgCard('#e9d5ff', '☂️', '#9333ea'), 'en', 'an umbrella', 'cái ô / cây dù'],
  ['ice cream', svgCard('#ffedd5', '🍦', '#f97316'), 'en', '', 'kem (cụm từ)'],
  ['butterfly', svgCard('#dcfce7', '🦋', '#16a34a'), 'en', 'a butterfly', 'con bướm'],
  ['elephant', svgCard('#e2e8f0', '🐘', '#475569'), 'en', 'an elephant', 'con voi'],
];

function serializeRows(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          if (cell.includes(',') || cell.includes('"') || cell.includes('\n')) {
            return `"${cell.replace(/"/g, '""')}"`;
          }
          return cell;
        })
        .join(',')
    )
    .join('\n');
}

export const SAMPLE_LESSON_PACK: LessonPack = convertCsvToLessonPack(
  serializeRows(BUILTIN_ROWS),
  {
    title: 'Bộ mẫu: English Kids Starter (15 từ & cụm từ)',
    source: 'builtin',
  }
);
