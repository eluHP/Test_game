import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../../../core/types/difficulty';
import { LessonPack, VocabularyItem } from '../../../core/types/lesson';
import {
  buildListenPickResult,
  confirmDirection,
  createListenPickState,
  getCurrentFork,
  selectFlashcard,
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
    title: 'Test Pack',
    language: 'en',
    items,
    source: 'builtin',
    warnings: [],
  };
}

describe('ListenPick (Lost Kitty) engine', () => {
  it('generates 3 distinct flashcards per fork with exactly 1 target card', () => {
    const pack = makePack(['apple', 'banana', 'cat', 'dog', 'fish']);
    const state = createListenPickState(pack, 4, DIFFICULTIES.normal, 'audio');

    expect(state.forks).toHaveLength(4);
    expect(state.lives).toBe(3);
    expect(state.phase).toBe('answering');

    for (const fork of state.forks) {
      expect(fork.cards).toHaveLength(3);
      const ids = fork.cards.map((c) => c.item.id);
      expect(new Set(ids).size).toBe(3);
      expect(ids).toContain(fork.target.id);
    }
  });

  it('hides wrong flashcard, deducts 1 life, and loses when all 3 lives run out', () => {
    const pack = makePack(['apple', 'banana', 'cat', 'dog', 'fish']);
    let state = createListenPickState(pack, 4, DIFFICULTIES.normal, 'both');

    // Miss twice on fork 1 (hides both distractors, 1 life left)
    for (let i = 0; i < 2; i++) {
      const fork = getCurrentFork(state)!;
      const wrongCard = fork.cards.find(
        (c) => !c.hidden && c.item.id !== fork.target.id
      )!;

      const res = selectFlashcard(state, wrongCard.id);
      expect(res.outcome).toBe('wrong');
      state = res.state;
      expect(state.status).toBe('playing');
      expect(state.lives).toBe(3 - (i + 1));

      const updatedWrong = getCurrentFork(state)!.cards.find(
        (c) => c.id === wrongCard.id
      )!;
      expect(updatedWrong.hidden).toBe(true);
    }

    // Solve fork 1 and advance to fork 2
    const fork1 = getCurrentFork(state)!;
    const right1 = fork1.cards.find((c) => c.item.id === fork1.target.id)!;
    state = selectFlashcard(state, right1.id).state;
    state = confirmDirection(state, fork1.correctDirection).state;
    expect(state.currentForkIndex).toBe(1);

    // 3rd wrong pick on fork 2 -> 0 lives -> lost
    const fork2 = getCurrentFork(state)!;
    const wrongOnFork2 = fork2.cards.find(
      (c) => !c.hidden && c.item.id !== fork2.target.id
    )!;
    const finalMiss = selectFlashcard(state, wrongOnFork2.id);
    expect(finalMiss.outcome).toBe('wrong');
    expect(finalMiss.lostNow).toBe(true);
    state = finalMiss.state;

    expect(state.lives).toBe(0);
    expect(state.status).toBe('lost');
    expect(state.phase).toBe('finished');

    const result = buildListenPickResult(state);
    expect(result.won).toBe(false);
    expect(result.misses).toBe(3);
    expect(result.mistypedWords).toHaveLength(2);
  });

  it('never mixes vocab (type=0) and phrase (type=1) cards on the same fork', () => {
    const vocabItems: VocabularyItem[] = ['apple', 'banana', 'cat', 'dog'].map(
      (w) => ({
        id: w,
        word: w,
        normalizedWord: w,
        acceptedAnswers: [w],
        image: `img-${w}.png`,
        rawImage: `img-${w}.png`,
        language: 'en',
        itemType: 0,
      })
    );
    const phraseItems: VocabularyItem[] = [
      ['I ___ a student.', 'am'],
      ['She ___ to school.', 'goes'],
      ['What color is sky?', 'blue'],
      ['Opposite of hot?', 'cold'],
    ].map(([word, ans], idx) => ({
      id: `phrase-${idx}`,
      word,
      normalizedWord: word.toLowerCase(),
      acceptedAnswers: [ans],
      image: `svg-${idx}`,
      rawImage: '',
      language: 'en',
      itemType: 1,
    }));

    const mixedPack: LessonPack = {
      id: 'mixed',
      title: 'Mixed Pack',
      language: 'en',
      items: [...vocabItems, ...phraseItems],
      source: 'builtin',
      warnings: [],
    };

    const state = createListenPickState(mixedPack, 8, DIFFICULTIES.easy, 'both');
    expect(state.forks).toHaveLength(8);
    for (const fork of state.forks) {
      expect(fork.cards).toHaveLength(3);
      for (const card of fork.cards) {
        expect(card.item.itemType).toBe(fork.target.itemType);
      }
    }

    // If phrase has <3 items, vocab questions still only pick vocab cards
    const vocabHeavyPack: LessonPack = {
      ...mixedPack,
      items: [...vocabItems, phraseItems[0]],
    };
    const heavyState = createListenPickState(
      vocabHeavyPack,
      5,
      DIFFICULTIES.easy,
      'both'
    );
    for (const fork of heavyState.forks) {
      expect(fork.target.itemType).toBe(0);
      expect(fork.cards).toHaveLength(3);
      for (const card of fork.cards) {
        expect(card.item.itemType).toBe(0);
      }
    }
  });

  it('reveals direction guidance on correct pick, nudges on wrong turn, and wins after last fork', () => {
    const pack = makePack(['apple', 'banana', 'cat', 'dog']);
    let state = createListenPickState(pack, 2, DIFFICULTIES.easy, 'text');

    // Fork 1
    const fork1 = getCurrentFork(state)!;
    const right1 = fork1.cards.find((c) => c.item.id === fork1.target.id)!;
    const pick1 = selectFlashcard(state, right1.id);
    expect(pick1.outcome).toBe('correct');
    expect(pick1.guidedDirection).toBe(fork1.correctDirection);
    state = pick1.state;
    expect(state.phase).toBe('guided');

    // Clicking opposite direction does not advance or penalize lives
    const opposite = fork1.correctDirection === 'left' ? 'right' : 'left';
    const badTurn = confirmDirection(state, opposite);
    expect(badTurn.moved).toBe(false);
    expect(badTurn.wrongDirection).toBe(true);
    expect(badTurn.state.lives).toBe(3);

    // Clicking guided direction advances to Fork 2
    const goodTurn1 = confirmDirection(state, fork1.correctDirection);
    expect(goodTurn1.moved).toBe(true);
    expect(goodTurn1.won).toBe(false);
    state = goodTurn1.state;
    expect(state.currentForkIndex).toBe(1);
    expect(state.phase).toBe('answering');

    // Fork 2
    const fork2 = getCurrentFork(state)!;
    const right2 = fork2.cards.find((c) => c.item.id === fork2.target.id)!;
    state = selectFlashcard(state, right2.id).state;
    const goodTurn2 = confirmDirection(state, fork2.correctDirection);
    expect(goodTurn2.moved).toBe(true);
    expect(goodTurn2.won).toBe(true);
    state = goodTurn2.state;
    expect(state.status).toBe('won');

    const result = buildListenPickResult(state);
    expect(result.won).toBe(true);
    expect(result.clearedWords).toBe(2);
    expect(result.totalTargetWords).toBe(2);
  });
});
