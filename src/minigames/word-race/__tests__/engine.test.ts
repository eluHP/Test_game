import { describe, expect, it } from 'vitest';
import { LessonPack, VocabularyItem } from '../../../core/types/lesson';
import {
  advanceWordRaceTurn,
  buildWordRaceResult,
  createWordRaceState,
  submitWordRaceAnswer,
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

describe('WordRace engine', () => {
  it('respects teacher-selected starting team, team names, and goalSteps', () => {
    const pack = makePack(['apple', 'banana', 'cat', 'dog', 'fish']);
    const state = createWordRaceState(pack, 5, {
      team1Name: 'Tổ Thỏ',
      team2Name: 'Tổ Gấu',
      startingTeam: 1,
      goalSteps: 7,
      mode: 'audio',
    });

    expect(state.activeTeam).toBe(1);
    expect(state.teams[0].name).toBe('Tổ Thỏ');
    expect(state.teams[1].name).toBe('Tổ Gấu');
    expect(state.goalSteps).toBe(7);
    expect(state.mode).toBe('audio');
  });

  it('requires 100% exact match to advance +1 step, keeps horse still on near/miss, and alternates turns', () => {
    const pack = makePack(['apple', 'banana', 'cherry', 'orange']);
    let state = createWordRaceState(pack, 4, {
      startingTeam: 0,
      goalSteps: 3,
    });

    // Team 0 enters near-match 'aple' -> rejected (must be 100% exact!)
    const target0 = state.currentItem!.word;
    const nearRes = submitWordRaceAnswer(state, target0.slice(0, -1));
    expect(nearRes.isCorrect).toBe(false);
    expect(nearRes.state.teams[0].position).toBe(0);
    expect(nearRes.state.wrongPool).toHaveLength(1);

    // Advance turn -> Team 1's turn
    state = advanceWordRaceTurn(nearRes.state);
    expect(state.activeTeam).toBe(1);

    // Team 1 answers 100% exact -> advances +1 step
    const exactRes = submitWordRaceAnswer(state, state.currentItem!.word);
    expect(exactRes.isCorrect).toBe(true);
    expect(exactRes.state.teams[1].position).toBe(1);
  });

  it('repeats ONLY wrong words when initial word list runs out before finish', () => {
    const pack = makePack(['apple', 'banana']);
    let state = createWordRaceState(pack, 2, {
      startingTeam: 0,
      goalSteps: 3,
    });

    // Turn 1 (Team 0): wrong on word #1 -> goes to wrongPool
    const wrongWord = state.currentItem!.word;
    state = submitWordRaceAnswer(state, 'wrong').state;
    state = advanceWordRaceTurn(state);

    // Turn 2 (Team 1): correct on word #2 -> NOT in wrongPool
    const rightWord = state.currentItem!.word;
    state = submitWordRaceAnswer(state, rightWord).state;
    state = advanceWordRaceTurn(state);

    // Initial queue of 2 is now exhausted -> next word MUST be the wrong word!
    expect(state.currentItem?.word).toBe(wrongWord);
  });

  it('ends immediately when a team reaches goalSteps and builds custom winner result', () => {
    const pack = makePack(['apple', 'banana', 'cat', 'dog', 'fish']);
    let state = createWordRaceState(pack, 5, {
      team1Name: 'Team A',
      team2Name: 'Team B',
      startingTeam: 0,
      goalSteps: 2,
    });

    // Team A gets 1st step
    state = submitWordRaceAnswer(state, state.currentItem!.word).state;
    state = advanceWordRaceTurn(state);

    // Team B misses
    state = submitWordRaceAnswer(state, 'nope').state;
    state = advanceWordRaceTurn(state);

    // Team A gets 2nd step -> wins immediately!
    const winRes = submitWordRaceAnswer(state, state.currentItem!.word);
    expect(winRes.winningTeam).toBe(0);
    expect(winRes.state.status).toBe('won');

    const result = buildWordRaceResult(winRes.state);
    expect(result.won).toBe(true);
    expect(result.customHeading).toContain('Team A');
    expect(result.customStats).toHaveLength(4);
  });
});
