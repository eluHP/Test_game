import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../../../core/types/difficulty';
import { LessonPack, VocabularyItem } from '../../../core/types/lesson';
import {
  buildMaskedWordHint,
  createWordDefenseState,
  cycleZombieTarget,
  selectZombieTarget,
  submitShot,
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

describe('WordDefense engine', () => {
  it('spawns 1 -> 2 -> 3 zombies across start, middle, and near-end phases', () => {
    const words = Array.from({ length: 10 }, (_, i) => `word${i + 1}x`);
    let state = createWordDefenseState(makePack(words), 10, DIFFICULTIES.normal);

    // Start phase (0/10 cleared): 1 zombie
    expect(state.activeZombies).toHaveLength(1);

    // Clear 3 words -> progress 0.3 -> middle phase: 2 zombies
    for (let i = 0; i < 3; i++) {
      const target = state.activeZombies[0];
      state = submitShot(state, target.item.word).state;
    }
    expect(state.clearedWords).toBe(3);
    expect(state.activeZombies).toHaveLength(2);

    // Clear 4 more words -> 7/10 cleared (0.7) -> near-end phase: 3 zombies
    for (let i = 0; i < 4; i++) {
      const target = state.activeZombies[0];
      state = submitShot(state, target.item.word).state;
    }
    expect(state.clearedWords).toBe(7);
    expect(state.activeZombies).toHaveLength(3);
    // Every zombie must occupy a distinct lane
    const lanes = state.activeZombies.map((z) => z.lane);
    expect(new Set(lanes).size).toBe(3);
  });

  it('stops all zombies on exact hit, advances all zombies on near/miss', () => {
    const pack = makePack(['apple', 'banana', 'cherry', 'orange', 'grapes']);
    let state = createWordDefenseState(pack, 5, DIFFICULTIES.hard); // starts with 2 zombies
    expect(state.activeZombies).toHaveLength(2);

    const [z1, z2] = state.activeZombies;
    const z2ColInitial = z2.col;

    // Exact hit on z1 -> z2 stays at same col
    state = selectZombieTarget(state, z1.id);
    const exactRes = submitShot(state, z1.item.word);
    expect(exactRes.matchStatus).toBe('exact');
    expect(exactRes.advanced).toBe(false);
    const z2AfterExact = exactRes.state.activeZombies.find((z) => z.id === z2.id)!;
    expect(z2AfterExact.col).toBe(z2ColInitial);

    // Miss on z2 -> all active zombies advance 1 tile
    state = selectZombieTarget(exactRes.state, z2.id);
    const missRes = submitShot(state, 'wrongword');
    expect(missRes.matchStatus).toBe('miss');
    expect(missRes.advanced).toBe(true);
    const z2AfterMiss = missRes.state.activeZombies.find((z) => z.id === z2.id)!;
    expect(z2AfterMiss.col).toBe(z2ColInitial - 1);
  });

  it('reduces HP 100 -> 50 -> 10 (blinking) on consecutive near matches and requires exact to finish', () => {
    const pack = makePack(['apple']);
    let state = createWordDefenseState(pack, 1, DIFFICULTIES.normal);
    const z = state.activeZombies[0];
    expect(z.hp).toBe(100);

    // 1st near match ('aple') -> 50 HP, not blinking
    const near1 = submitShot(state, 'aple');
    expect(near1.matchStatus).toBe('near');
    expect(near1.state.activeZombies[0].hp).toBe(50);
    expect(near1.state.activeZombies[0].blinking).toBe(false);

    // 2nd near match ('aple') -> 10 HP, blinking = true, NOT dead
    const near2 = submitShot(near1.state, 'aple');
    expect(near2.matchStatus).toBe('near');
    expect(near2.state.activeZombies[0].hp).toBe(10);
    expect(near2.state.activeZombies[0].blinking).toBe(true);
    expect(near2.state.status).toBe('playing');

    // Exact match finishes the game -> won
    const winRes = submitShot(near2.state, 'apple');
    expect(winRes.matchStatus).toBe('exact');
    expect(winRes.state.status).toBe('won');
  });

  it('triggers lost status when zombie reaches col 0', () => {
    const pack = makePack(['cat']);
    let state = createWordDefenseState(pack, 1, DIFFICULTIES.normal);
    // Start at col 7 -> 7 misses reach col 0
    for (let i = 0; i < 7; i++) {
      state = submitShot(state, 'wrong').state;
    }
    expect(state.status).toBe('lost');
  });

  it('deducts points on near match (-15) and miss (-30), floored at 0', () => {
    const pack = makePack(['apple', 'banana']);
    let state = createWordDefenseState(pack, 2, DIFFICULTIES.normal);

    // Miss at 0 stays at 0
    const missAtZero = submitShot(state, 'wrong');
    expect(missAtZero.state.score).toBe(0);
    expect(missAtZero.scoreDelta).toBe(0);
    state = missAtZero.state;

    // Exact hit adds +120
    const firstWord = state.activeZombies[0].item.word;
    const exactRes = submitShot(state, firstWord);
    expect(exactRes.state.score).toBe(120);
    expect(exactRes.scoreDelta).toBe(120);
    state = exactRes.state;

    // Near match deducts -15 -> 105
    const secondWord = state.activeZombies[0].item.word;
    const nearRes = submitShot(state, secondWord.slice(0, -1));
    expect(nearRes.matchStatus).toBe('near');
    expect(nearRes.scoreDelta).toBe(-15);
    expect(nearRes.state.score).toBe(105);
    state = nearRes.state;

    // Miss deducts -30 -> 75
    const missRes = submitShot(state, 'wrong');
    expect(missRes.matchStatus).toBe('miss');
    expect(missRes.scoreDelta).toBe(-30);
    expect(missRes.state.score).toBe(75);
  });

  it('triggers Combo x3 pushback and +60 bonus on 3 consecutive exact hits', () => {
    const pack = makePack(['apple', 'banana', 'cherry', 'orange', 'grapes']);
    let state = createWordDefenseState(pack, 5, DIFFICULTIES.hard); // starts with 2 zombies at col 6
    const secondZombie = state.activeZombies[1];

    // Miss once so secondZombie advances to col 5
    state = selectZombieTarget(state, state.activeZombies[0].id);
    state = submitShot(state, 'wrong').state;
    const colBeforeCombo = state.activeZombies.find((z) => z.id === secondZombie.id)!.col;
    expect(colBeforeCombo).toBe(5);

    // Clear 4 consecutive exact hits (hard comboTrigger = 4)
    let lastOutcome;
    for (let i = 0; i < 4; i++) {
      const target =
        state.activeZombies.find((z) => z.id !== secondZombie.id) ??
        state.activeZombies[0];
      state = selectZombieTarget(state, target.id);
      lastOutcome = submitShot(state, target.item.word);
      state = lastOutcome.state;
    }

    expect(lastOutcome?.comboTriggered).toBe(true);
    expect(lastOutcome?.scoreDelta).toBe(180); // 120 + 60 combo bonus
    const pushedBack = state.activeZombies.find((z) => z.id === secondZombie.id);
    if (pushedBack) {
      expect(pushedBack.col).toBe(colBeforeCombo + 1);
    }
  });

  it('builds masked spelling hints and cycles targets by lane', () => {
    expect(buildMaskedWordHint('apple')).toBe('a _ _ _ e');
    expect(buildMaskedWordHint('ice cream')).toBe('i _ e   c _ _ _ m');

    const pack = makePack(['apple', 'banana', 'cherry']);
    const state = createWordDefenseState(pack, 3, DIFFICULTIES.hard);
    const first = state.activeZombies[0];
    const next = cycleZombieTarget(state.activeZombies, first.id, 1);
    expect(next).not.toBeNull();
    expect(next?.id).not.toBe(first.id);
  });
});
