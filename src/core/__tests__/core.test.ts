import { describe, expect, it } from 'vitest';
import {
  convertCsvToLessonPack,
  parseCsvRows,
  pickRandomWords,
} from '../csv/converter';
import {
  damerauLevenshtein,
  evaluateGuess,
  getNearMatchThreshold,
} from '../matching/wordMatcher';
import { VocabularyItem } from '../types/lesson';

function makeItem(word: string, acceptedAnswers: string[] = []): VocabularyItem {
  return {
    id: word,
    word,
    normalizedWord: word.trim().toLowerCase(),
    acceptedAnswers,
    image: '',
    rawImage: '',
    language: 'en',
  };
}

describe('wordMatcher', () => {
  it('detects exact match ignoring case and extra spaces', () => {
    const item = makeItem('ice cream', ['gelato']);
    expect(evaluateGuess('  ICE   Cream ', item).status).toBe('exact');
    expect(evaluateGuess('Gelato', item).status).toBe('exact');
  });

  it('does NOT allow near match for words under 4 letters', () => {
    const cat = makeItem('cat');
    expect(getNearMatchThreshold('cat')).toBe(0);
    expect(evaluateGuess('cut', cat).status).toBe('miss');
    expect(evaluateGuess('ca', cat).status).toBe('miss');
    expect(evaluateGuess('cat', cat).status).toBe('exact');
  });

  it('allows max 1 edit for 4-6 letter words including adjacent swaps', () => {
    const apple = makeItem('apple'); // 5 letters -> threshold 1
    expect(evaluateGuess('aple', apple).status).toBe('near'); // 1 deletion
    expect(evaluateGuess('appel', apple).status).toBe('near'); // 1 transposition
    expect(evaluateGuess('apleX', apple).status).toBe('miss'); // distance 2 -> miss
  });

  it('allows max 2 edits for >= 7 letter words or phrases', () => {
    const butterfly = makeItem('butterfly'); // 9 letters -> threshold 2
    expect(evaluateGuess('buterfly', butterfly).status).toBe('near'); // 1 edit
    expect(evaluateGuess('buterfli', butterfly).status).toBe('near'); // 2 edits
    expect(evaluateGuess('xyzterfli', butterfly).status).toBe('miss'); // >2 edits
  });

  it('computes Damerau-Levenshtein transposition as distance 1', () => {
    expect(damerauLevenshtein('book', 'boko')).toBe(1);
  });
});

describe('CSV converter', () => {
  it('parses quoted CSV fields with BOM and CRLF', () => {
    const csv = '\uFEFFword,image,hint\r\n"ice cream",https://example.com/ice.png,"kem, ngọt"\r\n';
    const rows = parseCsvRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(['ice cream', 'https://example.com/ice.png', 'kem, ngọt']);
  });

  it('converts CSV into LessonPack with folder fileMap and URLs', () => {
    const csv = [
      'word,image,language,accepted_answers,hint',
      'apple,apple.png,en,an apple|red apple,quả táo',
      'banana,https://cdn.example.com/banana.png,en,,quả chuối',
      'missing,notfound.png,en,,thiếu ảnh',
    ].join('\n');

    const fileMap = new Map<string, string>([['apple.png', 'blob:apple-url']]);
    const pack = convertCsvToLessonPack(csv, {
      title: 'Test Pack',
      source: 'folder',
      fileMap,
    });

    expect(pack.items).toHaveLength(3);
    expect(pack.items[0].image).toBe('blob:apple-url');
    expect(pack.items[0].acceptedAnswers).toEqual(['an apple', 'red apple']);
    expect(pack.items[1].image).toBe('https://cdn.example.com/banana.png');
    expect(pack.items[2].image.startsWith('data:image/svg+xml')).toBe(true);
    expect(pack.warnings).toHaveLength(1);
  });

  it('picks unique random subset of requested count', () => {
    const items = [makeItem('a'), makeItem('b'), makeItem('c'), makeItem('d')];
    const picked = pickRandomWords(items, 2);
    expect(picked).toHaveLength(2);
    expect(new Set(picked.map((i) => i.word)).size).toBe(2);
    expect(pickRandomWords(items, 10)).toHaveLength(4);
  });
});
