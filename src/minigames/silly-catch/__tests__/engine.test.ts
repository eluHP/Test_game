import { describe, expect, it } from 'vitest';
import { LessonPack, VocabularyItem } from '../../../core/types/lesson';
import {
  advanceSillyCatchRound,
  buildSillyCatchResult,
  createSillyCatchState,
  getCurrentQuestion,
  SILLY_CATCH_MAX_LIVES,
  submitYesNoAnswer,
} from '../engine';

function makePack(words: string[]): LessonPack {
  const items: VocabularyItem[] = words.map((w) => ({
    id: w,
    word: w,
    normalizedWord: w.toLowerCase(),
    acceptedAnswers: [w],
    image: '',
    rawImage: '',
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

describe('SillyCatch engine', () => {
  it('generates requested number of questions with valid match flags', () => {
    const pack = makePack(['apple', 'banana', 'cat', 'dog', 'fish']);
    const state = createSillyCatchState(pack, 4, 'audio-and-text');
    expect(state.questions).toHaveLength(4);
    expect(state.lives).toBe(SILLY_CATCH_MAX_LIVES);
    for (const q of state.questions) {
      expect(q.isMatch).toBe(q.shownItem.id === q.spokenItem.id);
    }
  });

  it('awards speed bonus and triggers Combo x3 bonus on 3 consecutive correct answers', () => {
    const pack = makePack(['apple', 'banana', 'cat']);
    let state = createSillyCatchState(pack, 3, 'audio-only');

    let outcome;
    for (let i = 0; i < 3; i++) {
      const q = getCurrentQuestion(state)!;
      outcome = submitYesNoAnswer(state, q.isMatch, 1); // max speed bonus +60
      expect(outcome.isCorrect).toBe(true);
      state = advanceSillyCatchRound(outcome.state);
    }

    expect(outcome?.comboTriggered).toBe(true);
    expect(outcome?.scoreDelta).toBe(210); // 100 + 60 + 50
    expect(state.status).toBe('won');
    const result = buildSillyCatchResult(state);
    expect(result.won).toBe(true);
    expect(result.clearedWords).toBe(3);
  });

  it('deducts 1 heart and -20 score on wrong answer and loses at 0 lives', () => {
    const pack = makePack(['apple', 'banana', 'cat']);
    let state = createSillyCatchState(pack, 3, 'audio-and-text');

    for (let i = 0; i < SILLY_CATCH_MAX_LIVES; i++) {
      const q = getCurrentQuestion(state)!;
      const res = submitYesNoAnswer(state, !q.isMatch, 0.5);
      expect(res.isCorrect).toBe(false);
      state = res.state;
      if (state.status === 'playing') {
        state = advanceSillyCatchRound(state);
      }
    }

    expect(state.lives).toBe(0);
    expect(state.status).toBe('lost');
    const result = buildSillyCatchResult(state);
    expect(result.won).toBe(false);
    expect(result.misses).toBe(SILLY_CATCH_MAX_LIVES);
    expect(result.mistypedWords.length).toBeGreaterThan(0);
  });
});
