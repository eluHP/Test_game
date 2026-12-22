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
  ['word', 'image', 'language', 'accepted_answers', 'hint', 'type'],
  ['cat', svgCard('#fde68a', '🐱', '#f59e0b'), 'en', 'cat|a cat', 'con mèo', '0'],
  ['dog', svgCard('#fed7aa', '🐶', '#ea580c'), 'en', 'dog|a dog', 'con chó', '0'],
  ['sun', svgCard('#fef08a', '☀️', '#eab308'), 'en', 'sun|the sun', 'mặt trời', '0'],
  ['bus', svgCard('#bae6fd', '🚌', '#0284c7'), 'en', 'bus|a bus', 'xe buýt', '0'],
  ['apple', svgCard('#fecaca', '🍎', '#dc2626'), 'en', 'apple|an apple|red apple', 'quả táo', '0'],
  ['book', svgCard('#ddd6fe', '📘', '#7c3aed'), 'en', 'book|a book', 'quyển sách', '0'],
  ['fish', svgCard('#cffafe', '🐟', '#0891b2'), 'en', 'fish|a fish', 'con cá', '0'],
  ['cake', svgCard('#fbcfe8', '🎂', '#db2777'), 'en', 'cake|a cake|birthday cake', 'bánh kem', '0'],
  ['banana', svgCard('#fef9c3', '🍌', '#ca8a04'), 'en', 'banana|a banana', 'quả chuối', '0'],
  ['flower', svgCard('#fce7f3', '🌸', '#ec4899'), 'en', 'flower|a flower', 'bông hoa', '0'],
  ['rainbow', svgCard('#e0f2fe', '🌈', '#2563eb'), 'en', 'rainbow|a rainbow', 'cầu vồng', '0'],
  ['ice cream', svgCard('#ffedd5', '🍦', '#f97316'), 'en', 'ice cream', 'kem', '0'],
  ['I ___ a student.', '', 'en', 'am', 'động từ to be', '1'],
  ['She ___ to school every day.', '', 'en', 'goes', 'hiện tại đơn', '1'],
  ['What color is the sun?', '', 'en', 'yellow|it is yellow', 'màu mặt trời', '1'],
  ['Opposite of hot?', '', 'en', 'cold', 'trái nghĩa của nóng', '1'],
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
    title: 'Bộ mẫu: Unit Starter (12 Vocab + 4 Phrase)',
    source: 'builtin',
  }
);
