import { pickRandomWords } from '../../core/csv/converter';
import { getPrimaryAnswer } from '../../core/matching/wordMatcher';
import {
  DifficultyConfig,
  GameSessionResult,
  LessonPack,
  MistypedWordSummary,
  VocabularyItem,
} from '../../core/types/lesson';

export type QuestionMode = 'both' | 'audio' | 'text';
export type Direction = 'left' | 'right';
export type ListenPickPhase = 'answering' | 'guided' | 'finished';

export interface FlashcardOption {
  id: string;
  item: VocabularyItem;
  hidden: boolean;
}

export interface ForkQuestion {
  index: number;
  target: VocabularyItem;
  cards: FlashcardOption[];
  correctDirection: Direction;
  wrongAttemptsOnFork: number;
}

export interface ListenPickState {
  status: 'playing' | 'won' | 'lost';
  phase: ListenPickPhase;
  questionMode: QuestionMode;
  forks: ForkQuestion[];
  currentForkIndex: number;
  lives: number;
  maxLives: number;
  score: number;
  exactHits: number;
  exactStreak: number;
  misses: number;
  clearedForks: number;
  difficulty: DifficultyConfig;
  mistakeMap: Record<string, MistypedWordSummary>;
  history: Direction[];
}

export interface FlashcardPickOutcome {
  state: ListenPickState;
  outcome: 'correct' | 'wrong' | 'ignored';
  scoreDelta: number;
  comboTriggered: boolean;
  feedbackText: string;
  guidedDirection: Direction | null;
  lostNow: boolean;
}

export interface DirectionOutcome {
  state: ListenPickState;
  moved: boolean;
  won: boolean;
  wrongDirection: boolean;
}

export const MAX_LIVES = 3;
const SCORE_CLEAN_HIT = 120;
const SCORE_RECOVERED_HIT = 80;
const SCORE_COMBO_BONUS = 60;
const PRAISES = ['Great!', 'Purr-fect!', 'Awesome!', 'Meow! Good job!'];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildCardsForTarget(
  target: VocabularyItem,
  allItems: VocabularyItem[],
  forkIndex: number
): FlashcardOption[] {
  const targetAnswer = getPrimaryAnswer(target).trim().toLowerCase();
  const sameType = allItems.filter(
    (item) => item.id !== target.id && item.itemType === target.itemType
  );

  // Never mix vocab (0) and phrase (1) cards on the same fork;
  // also prefer distinct answer labels among the same itemType.
  const distractors: VocabularyItem[] = [];
  const seenAnswers = new Set<string>([targetAnswer]);
  const shuffledSameType = shuffleArray(sameType);

  for (const candidate of shuffledSameType) {
    const ans = getPrimaryAnswer(candidate).trim().toLowerCase();
    if (!seenAnswers.has(ans)) {
      seenAnswers.add(ans);
      distractors.push(candidate);
      if (distractors.length === 2) break;
    }
  }

  if (distractors.length < 2) {
    const chosenIds = new Set(distractors.map((d) => d.id));
    for (const candidate of shuffledSameType) {
      if (!chosenIds.has(candidate.id)) {
        distractors.push(candidate);
        chosenIds.add(candidate.id);
        if (distractors.length === 2) break;
      }
    }
  }

  const chosen = shuffleArray([target, ...distractors]);
  return chosen.map((item, idx) => ({
    id: `fork-${forkIndex}-card-${idx}-${item.id}`,
    item,
    hidden: false,
  }));
}

function recordMistake(
  map: Record<string, MistypedWordSummary>,
  item: VocabularyItem
): Record<string, MistypedWordSummary> {
  const existing = map[item.id];
  return {
    ...map,
    [item.id]: {
      word: getPrimaryAnswer(item),
      hint: item.itemType === 1 ? item.word : item.hint,
      language: item.language,
      audio: item.audio,
      nearCount: existing?.nearCount ?? 0,
      missCount: (existing?.missCount ?? 0) + 1,
    },
  };
}

export function createListenPickState(
  lessonPack: LessonPack,
  wordCount: number,
  difficulty: DifficultyConfig,
  questionMode: QuestionMode = 'both'
): ListenPickState {
  const countByType = new Map<number, number>();
  for (const item of lessonPack.items) {
    countByType.set(item.itemType, (countByType.get(item.itemType) ?? 0) + 1);
  }
  // Prefer item types that have at least 3 items so every fork has 3 same-type choices
  const eligiblePool = lessonPack.items.filter(
    (item) => (countByType.get(item.itemType) ?? 0) >= 3
  );
  const targetPool = eligiblePool.length > 0 ? eligiblePool : lessonPack.items;

  const picked = pickRandomWords(targetPool, wordCount);
  const ordered = difficulty.preferShortFirst
    ? [...picked].sort((a, b) => a.word.length - b.word.length)
    : picked;

  const forks: ForkQuestion[] = ordered.map((target, index) => ({
    index,
    target,
    cards: buildCardsForTarget(target, lessonPack.items, index),
    correctDirection: Math.random() < 0.5 ? 'left' : 'right',
    wrongAttemptsOnFork: 0,
  }));

  return {
    status: forks.length === 0 ? 'won' : 'playing',
    phase: forks.length === 0 ? 'finished' : 'answering',
    questionMode,
    forks,
    currentForkIndex: 0,
    lives: MAX_LIVES,
    maxLives: MAX_LIVES,
    score: 0,
    exactHits: 0,
    exactStreak: 0,
    misses: 0,
    clearedForks: 0,
    difficulty,
    mistakeMap: {},
    history: [],
  };
}

export function getCurrentFork(state: ListenPickState): ForkQuestion | null {
  return state.forks[state.currentForkIndex] ?? null;
}

export function selectFlashcard(
  state: ListenPickState,
  cardId: string
): FlashcardPickOutcome {
  if (state.status !== 'playing' || state.phase !== 'answering') {
    return {
      state,
      outcome: 'ignored',
      scoreDelta: 0,
      comboTriggered: false,
      feedbackText: '',
      guidedDirection: null,
      lostNow: false,
    };
  }

  const currentFork = getCurrentFork(state);
  if (!currentFork) {
    return {
      state,
      outcome: 'ignored',
      scoreDelta: 0,
      comboTriggered: false,
      feedbackText: '',
      guidedDirection: null,
      lostNow: false,
    };
  }

  const pickedCard = currentFork.cards.find((c) => c.id === cardId);
  if (!pickedCard || pickedCard.hidden) {
    return {
      state,
      outcome: 'ignored',
      scoreDelta: 0,
      comboTriggered: false,
      feedbackText: '',
      guidedDirection: null,
      lostNow: false,
    };
  }

  if (pickedCard.item.id === currentFork.target.id) {
    const cleanFork = currentFork.wrongAttemptsOnFork === 0;
    const nextStreak = cleanFork ? state.exactStreak + 1 : 0;
    const comboTriggered =
      cleanFork &&
      nextStreak > 0 &&
      nextStreak % state.difficulty.comboTrigger === 0;

    const baseScore = cleanFork ? SCORE_CLEAN_HIT : SCORE_RECOVERED_HIT;
    const scoreDelta = baseScore + (comboTriggered ? SCORE_COMBO_BONUS : 0);

    const nextState: ListenPickState = {
      ...state,
      phase: 'guided',
      score: state.score + scoreDelta,
      exactHits: state.exactHits + 1,
      exactStreak: nextStreak,
    };

    const praise = PRAISES[(state.currentForkIndex + state.exactHits) % PRAISES.length];
    return {
      state: nextState,
      outcome: 'correct',
      scoreDelta,
      comboTriggered,
      feedbackText: comboTriggered ? `Combo x${nextStreak}!` : praise,
      guidedDirection: currentFork.correctDirection,
      lostNow: false,
    };
  }

  // Wrong flashcard: hide it and lose 1 heart
  const nextLives = Math.max(0, state.lives - 1);
  const lostNow = nextLives <= 0;
  const nextScore = Math.max(0, state.score + state.difficulty.missPenalty);
  const scoreDelta = nextScore - state.score;

  const updatedFork: ForkQuestion = {
    ...currentFork,
    wrongAttemptsOnFork: currentFork.wrongAttemptsOnFork + 1,
    cards: currentFork.cards.map((c) =>
      c.id === cardId ? { ...c, hidden: true } : c
    ),
  };

  const nextForks = state.forks.map((fork, idx) =>
    idx === state.currentForkIndex ? updatedFork : fork
  );

  const nextState: ListenPickState = {
    ...state,
    status: lostNow ? 'lost' : 'playing',
    phase: lostNow ? 'finished' : 'answering',
    forks: nextForks,
    lives: nextLives,
    score: nextScore,
    exactStreak: 0,
    misses: state.misses + 1,
    mistakeMap: recordMistake(state.mistakeMap, currentFork.target),
  };

  return {
    state: nextState,
    outcome: 'wrong',
    scoreDelta,
    comboTriggered: false,
    feedbackText: lostNow ? 'Mèo con bị lạc mất rồi!' : 'Chưa đúng rồi! Thử lại nhé!',
    guidedDirection: null,
    lostNow,
  };
}

export function confirmDirection(
  state: ListenPickState,
  direction: Direction
): DirectionOutcome {
  if (state.status !== 'playing' || state.phase !== 'guided') {
    return {
      state,
      moved: false,
      won: false,
      wrongDirection: false,
    };
  }

  const currentFork = getCurrentFork(state);
  if (!currentFork) {
    return {
      state,
      moved: false,
      won: false,
      wrongDirection: false,
    };
  }

  if (direction !== currentFork.correctDirection) {
    return {
      state,
      moved: false,
      won: false,
      wrongDirection: true,
    };
  }

  const nextCleared = state.clearedForks + 1;
  const won = nextCleared >= state.forks.length;

  const nextState: ListenPickState = {
    ...state,
    status: won ? 'won' : 'playing',
    phase: won ? 'finished' : 'answering',
    currentForkIndex: won ? state.currentForkIndex : state.currentForkIndex + 1,
    clearedForks: nextCleared,
    history: [...state.history, direction],
  };

  return {
    state: nextState,
    moved: true,
    won,
    wrongDirection: false,
  };
}

export function buildListenPickResult(
  state: ListenPickState
): GameSessionResult {
  return {
    minigameId: 'listen-pick',
    minigameName: 'Lost Kitty',
    won: state.status === 'won',
    score: state.score,
    totalTargetWords: state.forks.length,
    clearedWords: state.clearedForks,
    exactHits: state.exactHits,
    nearHits: 0,
    misses: state.misses,
    mistypedWords: Object.values(state.mistakeMap),
  };
}
