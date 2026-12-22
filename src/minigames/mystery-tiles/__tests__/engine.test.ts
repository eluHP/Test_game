import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../../../core/types/difficulty';
import { LessonPack, VocabularyItem } from '../../../core/types/lesson';
import {
  advanceToNextCard,
  buildLetterHint,
  buildMysteryTilesResult,
  calculateTileScore,
  createMysteryTilesState,
  getCurrentTileItem,
  MAX_EXACT_SCORE,
  PENALTY_PER_REVEALED_TILE,
  revealNextTiles,
  skipCurrentCard,
  submitTileGuess,
  TOTAL_TILES,
} from '../engine';

function makePack(words: string[]): LessonPack {
  const items: VocabularyItem[] = words.map((w) => ({
    id: w,
    word: w,
    normalizedWord: w.toLowerCase(),
    acceptedAnswers: [w],
    image: `img-${w}.png`,
    rawImage: `img-${w}.png`,
    language: 'en',
    itemType: 0,
  }));
  return {
    id: 'test-pack',
    title: 'Test',
    language: 'en',
    items,
    source: 'builtin',
    warnings: [],
  };
}

describe('MysteryTiles engine', () => {
  it('starts with 64 covered tiles and unlocks 1-2 letter hint once all 64 tiles are revealed', () => {
    const pack = makePack(['apple', 'cat', 'ice cream']);
    let state = createMysteryTilesState(pack, 3, DIFFICULTIES.easy);

    expect(state.coveredTiles).toHaveLength(TOTAL_TILES);
    expect(state.coveredTiles.every(Boolean)).toBe(true);
    expect(state.hintUnlocked).toBe(false);

    // Reveal 63 tiles -> still not unlocked
    state = revealNextTiles(state, 63);
    expect(state.revealedCount).toBe(63);
    expect(state.hintUnlocked).toBe(false);

    // Reveal final 64th tile -> hintUnlocked becomes true
    state = revealNextTiles(state, 1);
    expect(state.revealedCount).toBe(64);
    expect(state.coveredTiles.every((c) => !c)).toBe(true);
    expect(state.hintUnlocked).toBe(true);

    expect(buildLetterHint('cat')).toBe('c _ _');
    expect(buildLetterHint('apple')).toBe('a p _ _ _');
    expect(buildLetterHint('ice cream')).toBe('i _ _   c _ _ _ _');
  });

  it('awards 300 max score minus 5 per revealed tile, clamped at 0', () => {
    const pack = makePack(['apple', 'banana']);
    let fastState = createMysteryTilesState(pack, 2, DIFFICULTIES.easy);
    fastState = revealNextTiles(fastState, 4); // 4 tiles revealed -> 300 - 4*5 = 280
    const fastItem = getCurrentTileItem(fastState)!;
    const fastRes = submitTileGuess(fastState, fastItem.word);

    expect(fastRes.matchStatus).toBe('exact');
    expect(fastRes.scoreDelta).toBe(
      MAX_EXACT_SCORE - 4 * PENALTY_PER_REVEALED_TILE
    );
    expect(fastRes.scoreDelta).toBe(280);
    expect(fastRes.state.roundCleared).toBe(true);
    expect(fastRes.state.coveredTiles.every((c) => !c)).toBe(true);

    let slowState = createMysteryTilesState(pack, 2, DIFFICULTIES.easy);
    slowState = revealNextTiles(slowState, 64); // 64 tiles revealed -> clamped at 0
    const slowItem = getCurrentTileItem(slowState)!;
    const slowRes = submitTileGuess(slowState, slowItem.word);

    expect(slowRes.matchStatus).toBe('exact');
    expect(slowRes.scoreDelta).toBe(0);
    expect(calculateTileScore(0)).toBe(300);
    expect(fastRes.scoreDelta).toBeGreaterThan(slowRes.scoreDelta);
  });

  it('advances across cards, supports skip after hint, and builds final session result', () => {
    const pack = makePack(['apple', 'banana']);
    let state = createMysteryTilesState(pack, 2, DIFFICULTIES.easy);

    // Card 1: exact guess
    const first = getCurrentTileItem(state)!;
    state = submitTileGuess(state, first.word).state;
    state = advanceToNextCard(state);
    expect(state.currentIndex).toBe(1);
    expect(state.revealedCount).toBe(0);
    expect(state.coveredTiles.every(Boolean)).toBe(true);

    // Card 2: reveal all then skip
    state = revealNextTiles(state, 64);
    expect(state.hintUnlocked).toBe(true);
    state = skipCurrentCard(state);
    expect(state.status).toBe('won');

    const result = buildMysteryTilesResult(state);
    expect(result.minigameId).toBe('mystery-tiles');
    expect(result.won).toBe(true);
    expect(result.clearedWords).toBe(1);
    expect(result.totalTargetWords).toBe(2);
    expect(result.mistypedWords).toHaveLength(1);
  });

  it('uses only vocab items (type=0) with real images and excludes phrases or imageless items', () => {
    const mixedPack: LessonPack = {
      id: 'mixed-mt',
      title: 'Mixed',
      language: 'en',
      source: 'csv',
      warnings: [],
      items: [
        {
          id: 'vocab-img',
          word: 'apple',
          normalizedWord: 'apple',
          acceptedAnswers: ['apple'],
          image: 'https://example.com/apple.png',
          rawImage: 'https://example.com/apple.png',
          language: 'en',
          itemType: 0,
        },
        {
          id: 'vocab-no-img',
          word: 'banana',
          normalizedWord: 'banana',
          acceptedAnswers: ['banana'],
          image: 'data:image/svg+xml;utf8,fallback',
          rawImage: '',
          language: 'en',
          itemType: 0,
        },
        {
          id: 'vocab-bad-url',
          word: 'mango',
          normalizedWord: 'mango',
          acceptedAnswers: ['mango'],
          image: 'data:image/svg+xml;utf8,fallback',
          rawImage: 'not-a-url.png',
          language: 'en',
          itemType: 0,
        },
        {
          id: 'phrase-1',
          word: 'I ___ a student.',
          normalizedWord: 'i ___ a student.',
          acceptedAnswers: ['am'],
          image: 'https://example.com/ignored.png',
          rawImage: 'https://example.com/ignored.png',
          language: 'en',
          itemType: 1,
        },
      ],
    };

    const state = createMysteryTilesState(mixedPack, 10, DIFFICULTIES.easy);
    expect(state.items).toHaveLength(1);
    expect(state.items[0].id).toBe('vocab-img');
  });
});
