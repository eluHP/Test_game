import { pickRandomWords } from '../../core/csv/converter';
import { getPrimaryAnswer } from '../../core/matching/wordMatcher';
import {
  GameSessionResult,
  LessonPack,
  MistypedWordSummary,
  VocabularyItem,
} from '../../core/types/lesson';

export type SillyCatchMode = 'audio-and-text' | 'audio-only';

export interface SillyCatchQuestion {
  index: number;
  shownItem: VocabularyItem;
  spokenItem: VocabularyItem;
  isMatch: boolean;
}

export interface SillyCatchState {
  status: 'playing' | 'won' | 'lost';
  mode: SillyCatchMode;
  questions: SillyCatchQuestion[];
  currentIndex: number;
  lives: number;
  maxLives: number;
  score: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  roundResolved: boolean;
  lastAnswerCorrect: boolean | null;
  mistakeMap: Record<string, MistypedWordSummary>;
}

export interface SillyCatchOutcome {
  state: SillyCatchState;
  isCorrect: boolean;
  scoreDelta: number;
  comboTriggered: boolean;
  feedbackText: string;
}

export const SILLY_CATCH_MAX_LIVES = 3;
export const BASE_CORRECT_POINTS = 100;
export const MAX_SPEED_BONUS = 60;
export const COMBO_BONUS_POINTS = 50;
export const WRONG_PENALTY_POINTS = -20;

const PRAISE_TEXTS = ['Great!', 'Good job!', 'Super!', 'Awesome!'];

function pickDistractor(
  target: VocabularyItem,
  pool: VocabularyItem[]
): VocabularyItem | null {
  const others = pool.filter((item) => item.id !== target.id);
  if (others.length === 0) return null;
  const idx = Math.floor(Math.random() * others.length);
  return others[idx];
}

export function buildSillyCatchQuestions(
  lessonPack: LessonPack,
  requestedWordCount: number
): SillyCatchQuestion[] {
  const targets = pickRandomWords(lessonPack.items, requestedWordCount);
  const fullPool = lessonPack.items;

  return targets.map((shownItem, index) => {
    const canMismatch = fullPool.length > 1;
    // Balanced ~50% match / ~50% silly mismatch when >1 words exist
    const shouldMatch = !canMismatch || Math.random() < 0.5;
    const distractor = shouldMatch ? null : pickDistractor(shownItem, fullPool);
    const spokenItem = distractor ?? shownItem;

    return {
      index,
      shownItem,
      spokenItem,
      isMatch: spokenItem.id === shownItem.id,
    };
  });
}

export function createSillyCatchState(
  lessonPack: LessonPack,
  requestedWordCount: number,
  mode: SillyCatchMode = 'audio-and-text'
): SillyCatchState {
  const questions = buildSillyCatchQuestions(lessonPack, requestedWordCount);
  return {
    status: questions.length === 0 ? 'won' : 'playing',
    mode,
    questions,
    currentIndex: 0,
    lives: SILLY_CATCH_MAX_LIVES,
    maxLives: SILLY_CATCH_MAX_LIVES,
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    roundResolved: false,
    lastAnswerCorrect: null,
    mistakeMap: {},
  };
}

export function getCurrentQuestion(
  state: SillyCatchState
): SillyCatchQuestion | null {
  return state.questions[state.currentIndex] ?? null;
}

export function submitYesNoAnswer(
  state: SillyCatchState,
  playerSaidYes: boolean,
  speedRatio = 0
): SillyCatchOutcome {
  if (state.status !== 'playing' || state.roundResolved) {
    return {
      state,
      isCorrect: false,
      scoreDelta: 0,
      comboTriggered: false,
      feedbackText: '',
    };
  }

  const question = getCurrentQuestion(state);
  if (!question) {
    return {
      state,
      isCorrect: false,
      scoreDelta: 0,
      comboTriggered: false,
      feedbackText: '',
    };
  }

  const isCorrect = playerSaidYes === question.isMatch;

  if (isCorrect) {
    const clampedRatio = Math.max(0, Math.min(1, speedRatio));
    const speedBonus = Math.round(clampedRatio * MAX_SPEED_BONUS);
    const nextStreak = state.streak + 1;
    const comboTriggered = nextStreak > 0 && nextStreak % 3 === 0;
    const scoreDelta =
      BASE_CORRECT_POINTS +
      speedBonus +
      (comboTriggered ? COMBO_BONUS_POINTS : 0);

    const praise =
      PRAISE_TEXTS[(state.currentIndex + nextStreak) % PRAISE_TEXTS.length];
    const feedbackText = comboTriggered
      ? `Combo x${nextStreak}! (+${scoreDelta})`
      : `${praise} (+${scoreDelta})`;

    return {
      state: {
        ...state,
        score: state.score + scoreDelta,
        correctCount: state.correctCount + 1,
        streak: nextStreak,
        roundResolved: true,
        lastAnswerCorrect: true,
      },
      isCorrect: true,
      scoreDelta,
      comboTriggered,
      feedbackText,
    };
  }

  // Wrong answer: lose 1 heart, reset streak, deduct gently (floor at 0)
  const nextLives = Math.max(0, state.lives - 1);
  const nextScore = Math.max(0, state.score + WRONG_PENALTY_POINTS);
  const scoreDelta = nextScore - state.score;

  const targetItem = question.shownItem;
  const shownAnswer = getPrimaryAnswer(targetItem);
  const spokenAnswer = getPrimaryAnswer(question.spokenItem);
  const prevMistake = state.mistakeMap[targetItem.id] ?? {
    word: shownAnswer,
    hint: targetItem.itemType === 1 ? targetItem.word : targetItem.hint,
    language: targetItem.language,
    audio: targetItem.audio,
    nearCount: 0,
    missCount: 0,
  };

  const mistakeMap: Record<string, MistypedWordSummary> = {
    ...state.mistakeMap,
    [targetItem.id]: {
      ...prevMistake,
      missCount: prevMistake.missCount + 1,
    },
  };

  return {
    state: {
      ...state,
      status: nextLives <= 0 ? 'lost' : 'playing',
      lives: nextLives,
      score: nextScore,
      wrongCount: state.wrongCount + 1,
      streak: 0,
      roundResolved: true,
      lastAnswerCorrect: false,
      mistakeMap,
    },
    isCorrect: false,
    scoreDelta,
    comboTriggered: false,
    feedbackText: question.isMatch
      ? `Actually YES! (${shownAnswer})`
      : `Actually NO! (${shownAnswer} ≠ ${spokenAnswer})`,
  };
}

export function advanceSillyCatchRound(
  state: SillyCatchState
): SillyCatchState {
  if (state.status !== 'playing' || !state.roundResolved) {
    return state;
  }

  const nextIndex = state.currentIndex + 1;
  if (nextIndex >= state.questions.length) {
    return {
      ...state,
      status: 'won',
      roundResolved: false,
    };
  }

  return {
    ...state,
    currentIndex: nextIndex,
    roundResolved: false,
    lastAnswerCorrect: null,
  };
}

export function buildSillyCatchResult(
  state: SillyCatchState
): GameSessionResult {
  return {
    minigameId: 'silly-catch',
    minigameName: 'Silly Catch (Yes / No)',
    won: state.status === 'won',
    score: state.score,
    totalTargetWords: state.questions.length,
    clearedWords: state.correctCount,
    exactHits: state.correctCount,
    nearHits: 0,
    misses: state.wrongCount,
    mistypedWords: Object.values(state.mistakeMap),
  };
}
