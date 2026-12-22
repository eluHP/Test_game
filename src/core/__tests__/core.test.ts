import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BLANK_PAUSE_MS,
  formatSpeechText,
  speakVocabulary,
  splitSpeechSegments,
  stopSpeech,
} from '../audio/tts';
import {
  convertCsvToLessonPack,
  parseCsvRows,
  pickRandomWords,
} from '../csv/converter';
import {
  damerauLevenshtein,
  evaluateGuess,
  getNearMatchThreshold,
  getPrimaryAnswer,
} from '../matching/wordMatcher';
import { VocabularyItem } from '../types/lesson';

function makeItem(
  word: string,
  acceptedAnswers: string[] = [],
  itemType = 0
): VocabularyItem {
  const answers = acceptedAnswers.length > 0 ? acceptedAnswers : [word];
  return {
    id: word,
    word,
    normalizedWord: word.trim().toLowerCase(),
    acceptedAnswers: answers,
    image: '',
    rawImage: '',
    language: 'en',
    itemType,
  };
}

describe('wordMatcher', () => {
  it('detects exact match strictly against acceptedAnswers ignoring case and spaces', () => {
    const item = makeItem('I ___ a student.', ['am']);
    expect(getPrimaryAnswer(item)).toBe('am');
    expect(evaluateGuess('  AM ', item).status).toBe('exact');
    expect(evaluateGuess('I am a student', item).status).toBe('miss');

    const iceCream = makeItem('ice cream', ['ice cream', 'gelato']);
    expect(evaluateGuess('  ICE   Cream ', iceCream).status).toBe('exact');
    expect(evaluateGuess('Gelato', iceCream).status).toBe('exact');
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

describe('TTS speech formatting', () => {
  afterEach(() => {
    stopSpeech();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('replaces fill-in-the-blank underscores with "blank" and splits segments for pausing', () => {
    expect(formatSpeechText('I ___ a student.')).toBe('I blank a student.');
    expect(formatSpeechText('She ______ to school.')).toBe('She blank to school.');
    expect(formatSpeechText('apple')).toBe('apple');

    expect(splitSpeechSegments('I ___ a student.')).toEqual([
      'I blank',
      'a student.',
    ]);
    expect(splitSpeechSegments('___ is red.')).toEqual(['blank', 'is red.']);
    expect(splitSpeechSegments('The sky is ___.')).toEqual([
      'The sky is blank.',
    ]);
    expect(splitSpeechSegments('I _ like ___.')).toEqual([
      'I blank',
      'like blank.',
    ]);
  });

  it('pauses BLANK_PAUSE_MS (1-2s) after "blank" before speaking the next segment', () => {
    vi.useFakeTimers();
    const spoken: Array<{ text: string; onend: (() => void) | null }> = [];
    const speakMock = vi.fn((u: { text: string; onend: (() => void) | null }) => {
      spoken.push(u);
    });

    vi.stubGlobal('window', {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      speechSynthesis: {
        cancel: vi.fn(),
        speak: speakMock,
      },
      SpeechSynthesisUtterance: class MockUtterance {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(t: string) {
          this.text = t;
        }
      },
    });

    speakVocabulary('I ___ a student.', 'en', undefined, true);
    expect(spoken).toHaveLength(1);
    expect(spoken[0].text).toBe('I blank');

    // Finish reading "I blank" -> should NOT speak "a student." immediately
    spoken[0].onend?.();
    vi.advanceTimersByTime(BLANK_PAUSE_MS - 100);
    expect(spoken).toHaveLength(1);

    // After full pause (1.35s, within 1-2s), continues with "a student."
    vi.advanceTimersByTime(150);
    expect(spoken).toHaveLength(2);
    expect(spoken[1].text).toBe('a student.');
  });
});

describe('CSV converter', () => {
  it('parses quoted CSV fields with BOM and CRLF', () => {
    const csv = '\uFEFFword,image,hint\r\n"ice cream",https://example.com/ice.png,"kem, ngọt"\r\n';
    const rows = parseCsvRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(['ice cream', 'https://example.com/ice.png', 'kem, ngọt']);
  });

  it('converts 6-column CSV with type 0 (vocab) and type 1 (phrase) items', () => {
    const csv = [
      'word,image,language,accepted_answers,hint,type',
      'apple,https://cdn.example.com/apple.png,en,apple|an apple,quả táo,0',
      'banana,,en,banana,quả chuối,0',
      'I ___ a student.,https://cdn.example.com/ignored.png,en,am,tôi là học sinh,1',
      'bad_no_type,https://cdn.example.com/x.png,en,ok,thiếu type,',
      'bad_no_answer,,en,,thiếu đáp án,0',
    ].join('\n');

    const pack = convertCsvToLessonPack(csv, {
      title: 'Test Pack',
      source: 'csv',
    });

    expect(pack.items).toHaveLength(3);
    expect(pack.items[0].itemType).toBe(0);
    expect(pack.items[0].image).toBe('https://cdn.example.com/apple.png');
    expect(pack.items[0].acceptedAnswers).toEqual(['apple', 'an apple']);
    // type = 0 without image falls back to word card SVG
    expect(pack.items[1].itemType).toBe(0);
    expect(pack.items[1].image.startsWith('data:image/svg+xml')).toBe(true);
    // type = 1 always uses word card SVG even if image URL column is filled
    expect(pack.items[2].itemType).toBe(1);
    expect(pack.items[2].image.startsWith('data:image/svg+xml')).toBe(true);
    expect(pack.items[2].acceptedAnswers).toEqual(['am']);
    expect(pack.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('supports semicolon-delimited CSV exported by Excel', () => {
    const csv = [
      'word;image;language;accepted_answers;hint;type',
      'cat;;en;cat|kitty;con mèo;0',
    ].join('\n');

    const pack = convertCsvToLessonPack(csv, { title: 'Semicolon Pack', source: 'csv' });
    expect(pack.items).toHaveLength(1);
    expect(pack.items[0].word).toBe('cat');
    expect(pack.items[0].acceptedAnswers).toEqual(['cat', 'kitty']);
    expect(pack.items[0].itemType).toBe(0);
  });

  it('picks unique random subset of requested count', () => {
    const items = [makeItem('a'), makeItem('b'), makeItem('c'), makeItem('d')];
    const picked = pickRandomWords(items, 2);
    expect(picked).toHaveLength(2);
    expect(new Set(picked.map((i) => i.word)).size).toBe(2);
    expect(pickRandomWords(items, 10)).toHaveLength(4);
  });
});
