import { pickRandomWords } from '../../core/csv/converter';
import {
  evaluateGuess,
  getPrimaryAnswer,
} from '../../core/matching/wordMatcher';
import {
  GameSessionResult,
  LessonPack,
  MistypedWordSummary,
  VocabularyItem,
} from '../../core/types/lesson';

export type WordRaceMode = 'flashcard' | 'audio';
export type TeamIndex = 0 | 1;

export interface TeamProgress {
  name: string;
  position: number; // 0 .. goalSteps
  correctCount: number;
  wrongCount: number;
}

export interface WordRaceState {
  status: 'playing' | 'won';
  mode: WordRaceMode;
  goalSteps: number;
  teams: [TeamProgress, TeamProgress];
  activeTeam: TeamIndex;
  winnerTeam: TeamIndex | null;
  queue: VocabularyItem[];
  wrongPool: VocabularyItem[];
  allItems: VocabularyItem[];
  currentItem: VocabularyItem | null;
  roundResolved: boolean;
  lastTurnCorrect: boolean | null;
  turnCount: number;
  mistakeMap: Record<string, MistypedWordSummary>;
}

export interface WordRaceTurnOutcome {
  state: WordRaceState;
  isCorrect: boolean;
  winningTeam: TeamIndex | null;
  feedbackText: string;
}

function shuffleItems(items: VocabularyItem[]): VocabularyItem[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function drawNextWord(
  queue: VocabularyItem[],
  wrongPool: VocabularyItem[],
  allItems: VocabularyItem[]
): {
  nextItem: VocabularyItem | null;
  nextQueue: VocabularyItem[];
  nextWrongPool: VocabularyItem[];
} {
  if (queue.length > 0) {
    const [nextItem, ...rest] = queue;
    return { nextItem, nextQueue: rest, nextWrongPool: wrongPool };
  }

  // Initial queue exhausted: repeat ONLY the words answered wrong so far
  if (wrongPool.length > 0) {
    const reshuffledWrong = shuffleItems(wrongPool);
    const [nextItem, ...rest] = reshuffledWrong;
    return {
      nextItem,
      nextQueue: rest,
      nextWrongPool: [],
    };
  }

  // Fallback only if zero mistakes exist yet (e.g., goalSteps > initial wordCount)
  if (allItems.length > 0) {
    const freshBatch = shuffleItems(allItems);
    const [nextItem, ...rest] = freshBatch;
    return { nextItem, nextQueue: rest, nextWrongPool: [] };
  }

  return { nextItem: null, nextQueue: [], nextWrongPool: [] };
}

export interface CreateWordRaceOptions {
  team1Name?: string;
  team2Name?: string;
  startingTeam?: TeamIndex;
  goalSteps?: number;
  mode?: WordRaceMode;
}

export function createWordRaceState(
  lessonPack: LessonPack,
  requestedWordCount: number,
  options: CreateWordRaceOptions = {}
): WordRaceState {
  const goalSteps = Math.max(2, Math.min(30, options.goalSteps ?? 5));
  const startingTeam: TeamIndex = options.startingTeam ?? 0;
  const mode: WordRaceMode = options.mode ?? 'flashcard';
  const team1Name = options.team1Name?.trim() || 'Đội 1';
  const team2Name = options.team2Name?.trim() || 'Đội 2';

  const initialWords = pickRandomWords(
    lessonPack.items,
    Math.max(1, requestedWordCount)
  );
  const { nextItem, nextQueue } = drawNextWord(
    initialWords,
    [],
    lessonPack.items
  );

  return {
    status: nextItem ? 'playing' : 'won',
    mode,
    goalSteps,
    teams: [
      { name: team1Name, position: 0, correctCount: 0, wrongCount: 0 },
      { name: team2Name, position: 0, correctCount: 0, wrongCount: 0 },
    ],
    activeTeam: startingTeam,
    winnerTeam: null,
    queue: nextQueue,
    wrongPool: [],
    allItems: lessonPack.items,
    currentItem: nextItem,
    roundResolved: false,
    lastTurnCorrect: null,
    turnCount: 0,
    mistakeMap: {},
  };
}

export function submitWordRaceAnswer(
  state: WordRaceState,
  rawGuess: string
): WordRaceTurnOutcome {
  if (state.status !== 'playing' || state.roundResolved || !state.currentItem) {
    return {
      state,
      isCorrect: false,
      winningTeam: state.winnerTeam,
      feedbackText: '',
    };
  }

  const item = state.currentItem;
  const evaluation = evaluateGuess(rawGuess, item);
  const isCorrect = evaluation.status === 'exact';
  const idx = state.activeTeam;
  const turnCount = state.turnCount + 1;

  const nextTeams: [TeamProgress, TeamProgress] = [
    { ...state.teams[0] },
    { ...state.teams[1] },
  ];

  if (isCorrect) {
    nextTeams[idx].position = Math.min(
      state.goalSteps,
      nextTeams[idx].position + 1
    );
    nextTeams[idx].correctCount += 1;

    const reachedGoal = nextTeams[idx].position >= state.goalSteps;
    return {
      state: {
        ...state,
        status: reachedGoal ? 'won' : 'playing',
        teams: nextTeams,
        winnerTeam: reachedGoal ? idx : null,
        roundResolved: true,
        lastTurnCorrect: true,
        turnCount,
      },
      isCorrect: true,
      winningTeam: reachedGoal ? idx : null,
      feedbackText: reachedGoal
        ? `${nextTeams[idx].name} về đích! 🏁`
        : `${nextTeams[idx].name} tiến +1 bước! 🐎`,
    };
  }

  // Wrong answer (strictly 100% required): horse stays put, word added to wrongPool
  nextTeams[idx].wrongCount += 1;

  const alreadyQueuedWrong = state.wrongPool.some((w) => w.id === item.id);
  const nextWrongPool = alreadyQueuedWrong
    ? state.wrongPool
    : [...state.wrongPool, item];

  const expectedAnswer = getPrimaryAnswer(item);
  const prevMistake = state.mistakeMap[item.id] ?? {
    word: expectedAnswer,
    hint: item.itemType === 1 ? item.word : item.hint,
    language: item.language,
    audio: item.audio,
    nearCount: 0,
    missCount: 0,
  };

  return {
    state: {
      ...state,
      teams: nextTeams,
      wrongPool: nextWrongPool,
      roundResolved: true,
      lastTurnCorrect: false,
      turnCount,
      mistakeMap: {
        ...state.mistakeMap,
        [item.id]: {
          ...prevMistake,
          missCount: prevMistake.missCount + 1,
        },
      },
    },
    isCorrect: false,
    winningTeam: null,
    feedbackText: `Chưa đúng! Đáp án: ${expectedAnswer}`,
  };
}

export function advanceWordRaceTurn(state: WordRaceState): WordRaceState {
  if (state.status !== 'playing' || !state.roundResolved) {
    return state;
  }

  const nextTeam: TeamIndex = state.activeTeam === 0 ? 1 : 0;
  const { nextItem, nextQueue, nextWrongPool } = drawNextWord(
    state.queue,
    state.wrongPool,
    state.allItems
  );

  return {
    ...state,
    activeTeam: nextTeam,
    queue: nextQueue,
    wrongPool: nextWrongPool,
    currentItem: nextItem,
    roundResolved: false,
    lastTurnCorrect: null,
  };
}

export function buildWordRaceResult(state: WordRaceState): GameSessionResult {
  const winnerIdx = state.winnerTeam ?? 0;
  const winner = state.teams[winnerIdx];
  const teamA = state.teams[0];
  const teamB = state.teams[1];

  return {
    minigameId: 'word-race',
    minigameName: 'Word Race',
    won: state.status === 'won',
    score: winner.correctCount * 100,
    totalTargetWords: state.goalSteps,
    clearedWords: winner.position,
    exactHits: teamA.correctCount + teamB.correctCount,
    nearHits: 0,
    misses: teamA.wrongCount + teamB.wrongCount,
    mistypedWords: Object.values(state.mistakeMap),
    customHeading: `🏆 ${winner.name} chiến thắng!`,
    customSubtitle: `${teamA.name} (${teamA.position}/${state.goalSteps} bước) vs ${teamB.name} (${teamB.position}/${state.goalSteps} bước)`,
    customStats: [
      { value: `${teamA.position}/${state.goalSteps}`, label: teamA.name },
      { value: `${teamB.position}/${state.goalSteps}`, label: teamB.name },
      {
        value: teamA.correctCount + teamB.correctCount,
        label: 'Tổng câu đúng',
      },
      { value: teamA.wrongCount + teamB.wrongCount, label: 'Tổng câu sai' },
    ],
  };
}
