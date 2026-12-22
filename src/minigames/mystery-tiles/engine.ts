import { pickRandomWords } from '../../core/csv/converter';
import {
  evaluateGuess,
  getPrimaryAnswer,
} from '../../core/matching/wordMatcher';
import {
  DifficultyConfig,
  GameSessionResult,
  LessonPack,
  MatchStatus,
  MistypedWordSummary,
  VocabularyItem,
} from '../../core/types/lesson';

export const TOTAL_TILES = 64;
export const GRID_SIZE = 8;
export const MAX_EXACT_SCORE = 300;
export const PENALTY_PER_REVEALED_TILE = 5;

export function calculateTileScore(revealedCount: number): number {
  return Math.max(0, MAX_EXACT_SCORE - revealedCount * PENALTY_PER_REVEALED_TILE);
}

export interface MysteryTilesState {
  status: 'playing' | 'won' | 'lost';
  items: VocabularyItem[];
  currentIndex: number;
  coveredTiles: boolean[];
  revealOrder: number[];
  revealedCount: number;
  hintUnlocked: boolean;
  roundCleared: boolean;
  score: number;
  exactHits: number;
  nearHits: number;
  misses: number;
  skippedWords: number;
  clearedWords: number;
  mistakeMap: Record<string, MistypedWordSummary>;
}

export interface TileGuessOutcome {
  state: MysteryTilesState;
  matchStatus: MatchStatus;
  scoreDelta: number;
  remainingCoveredTiles: number;
  feedbackText: string;
}

function createShuffledRevealOrder(): number[] {
  const order = Array.from({ length: TOTAL_TILES }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * Builds a 1-2 letter hint once all 64 tiles have been uncovered:
 * - <= 4 letters: reveals 1 starting letter (e.g. "c _ t" -> "c _ _")
 * - >= 5 letters: reveals 2 starting letters (e.g. "apple" -> "a p _ _ _")
 * - Multi-word phrase: reveals 1 starting letter for each of the first 2 words.
 */
export function buildLetterHint(word: string): string {
  const parts = word.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';

  if (parts.length > 1) {
    return parts
      .map((part, partIdx) => {
        const chars = Array.from(part);
        return chars
          .map((ch, charIdx) => (partIdx < 2 && charIdx === 0 ? ch : '_'))
          .join(' ');
      })
      .join('   ');
  }

  const chars = Array.from(parts[0]);
  const revealCount = chars.length <= 4 ? 1 : 2;
  return chars
    .map((ch, idx) => (idx < revealCount ? ch : '_'))
    .join(' ');
}

function recordMistake(
  map: Record<string, MistypedWordSummary>,
  item: VocabularyItem,
  kind: 'near' | 'miss'
): Record<string, MistypedWordSummary> {
  const existing = map[item.id];
  return {
    ...map,
    [item.id]: {
      word: getPrimaryAnswer(item),
      hint: item.itemType === 1 ? item.word : item.hint,
      language: item.language,
      audio: item.audio,
      nearCount: (existing?.nearCount ?? 0) + (kind === 'near' ? 1 : 0),
      missCount: (existing?.missCount ?? 0) + (kind === 'miss' ? 1 : 0),
    },
  };
}

export function isMysteryTileEligible(item: VocabularyItem): boolean {
  if (item.itemType !== 0) return false;
  const raw = item.rawImage.trim();
  const img = item.image.trim();
  if (!raw || !img) return false;
  // Exclude items where CSV converter fell back to a text-only SVG card
  if (raw !== img && img.startsWith('data:image/svg+xml')) {
    return false;
  }
  return true;
}

export function createMysteryTilesState(
  lessonPack: LessonPack,
  wordCount: number,
  difficulty: DifficultyConfig
): MysteryTilesState {
  const eligibleItems = lessonPack.items.filter(isMysteryTileEligible);
  const picked = pickRandomWords(eligibleItems, wordCount);
  const ordered = difficulty.preferShortFirst
    ? [...picked].sort(
        (a, b) => getPrimaryAnswer(a).length - getPrimaryAnswer(b).length
      )
    : picked;

  return {
    status: ordered.length === 0 ? 'won' : 'playing',
    items: ordered,
    currentIndex: 0,
    coveredTiles: new Array<boolean>(TOTAL_TILES).fill(true),
    revealOrder: createShuffledRevealOrder(),
    revealedCount: 0,
    hintUnlocked: false,
    roundCleared: false,
    score: 0,
    exactHits: 0,
    nearHits: 0,
    misses: 0,
    skippedWords: 0,
    clearedWords: 0,
    mistakeMap: {},
  };
}

export function getCurrentTileItem(
  state: MysteryTilesState
): VocabularyItem | null {
  return state.items[state.currentIndex] ?? null;
}

export function revealNextTiles(
  state: MysteryTilesState,
  count = 1
): MysteryTilesState {
  if (
    state.status !== 'playing' ||
    state.roundCleared ||
    state.revealedCount >= TOTAL_TILES
  ) {
    return state;
  }

  const nextCovered = [...state.coveredTiles];
  let nextRevealed = state.revealedCount;

  const limit = Math.min(TOTAL_TILES, state.revealedCount + Math.max(1, count));
  while (nextRevealed < limit) {
    const tileIdx = state.revealOrder[nextRevealed];
    nextCovered[tileIdx] = false;
    nextRevealed += 1;
  }

  const allRevealed = nextRevealed >= TOTAL_TILES;
  return {
    ...state,
    coveredTiles: nextCovered,
    revealedCount: nextRevealed,
    hintUnlocked: state.hintUnlocked || allRevealed,
  };
}

export function submitTileGuess(
  state: MysteryTilesState,
  rawInput: string
): TileGuessOutcome {
  const currentItem = getCurrentTileItem(state);
  if (state.status !== 'playing' || state.roundCleared || !currentItem) {
    return {
      state,
      matchStatus: 'miss',
      scoreDelta: 0,
      remainingCoveredTiles: TOTAL_TILES - state.revealedCount,
      feedbackText: '',
    };
  }

  const remainingCovered = Math.max(0, TOTAL_TILES - state.revealedCount);
  const evaluation = evaluateGuess(rawInput, currentItem);

  if (evaluation.status === 'exact') {
    const points = calculateTileScore(state.revealedCount);
    const nextState: MysteryTilesState = {
      ...state,
      coveredTiles: new Array<boolean>(TOTAL_TILES).fill(false),
      revealedCount: TOTAL_TILES,
      roundCleared: true,
      score: state.score + points,
      exactHits: state.exactHits + 1,
      clearedWords: state.clearedWords + 1,
    };

    const feedbackText =
      remainingCovered >= 40
        ? 'Siêu nhanh! ⚡'
        : remainingCovered >= 20
        ? 'Tuyệt vời! 🌟'
        : 'Chính xác! 🎉';

    return {
      state: nextState,
      matchStatus: 'exact',
      scoreDelta: points,
      remainingCoveredTiles: remainingCovered,
      feedbackText,
    };
  }

  if (evaluation.status === 'near') {
    const revealedBonusState = revealNextTiles(
      {
        ...state,
        nearHits: state.nearHits + 1,
        mistakeMap: recordMistake(state.mistakeMap, currentItem, 'near'),
      },
      2
    );

    return {
      state: revealedBonusState,
      matchStatus: 'near',
      scoreDelta: 0,
      remainingCoveredTiles: Math.max(
        0,
        TOTAL_TILES - revealedBonusState.revealedCount
      ),
      feedbackText: 'Gần đúng rồi! Thử lại nhé!',
    };
  }

  return {
    state: {
      ...state,
      misses: state.misses + 1,
      mistakeMap: recordMistake(state.mistakeMap, currentItem, 'miss'),
    },
    matchStatus: 'miss',
    scoreDelta: 0,
    remainingCoveredTiles: remainingCovered,
    feedbackText: 'Chưa đúng rồi! Nhìn kỹ hơn nhé!',
  };
}

export function advanceToNextCard(
  state: MysteryTilesState
): MysteryTilesState {
  if (state.status !== 'playing') return state;

  const nextIndex = state.currentIndex + 1;
  if (nextIndex >= state.items.length) {
    return {
      ...state,
      status: 'won',
      roundCleared: false,
    };
  }

  return {
    ...state,
    currentIndex: nextIndex,
    coveredTiles: new Array<boolean>(TOTAL_TILES).fill(true),
    revealOrder: createShuffledRevealOrder(),
    revealedCount: 0,
    hintUnlocked: false,
    roundCleared: false,
  };
}

export function skipCurrentCard(state: MysteryTilesState): MysteryTilesState {
  const currentItem = getCurrentTileItem(state);
  if (state.status !== 'playing' || !currentItem) return state;

  const updated: MysteryTilesState = {
    ...state,
    skippedWords: state.skippedWords + 1,
    misses: state.misses + 1,
    mistakeMap: recordMistake(state.mistakeMap, currentItem, 'miss'),
  };
  return advanceToNextCard(updated);
}

export function buildMysteryTilesResult(
  state: MysteryTilesState
): GameSessionResult {
  return {
    minigameId: 'mystery-tiles',
    minigameName: 'Mystery Tiles',
    won: state.exactHits > 0,
    score: state.score,
    totalTargetWords: state.items.length,
    clearedWords: state.clearedWords,
    exactHits: state.exactHits,
    nearHits: state.nearHits,
    misses: state.misses,
    mistypedWords: Object.values(state.mistakeMap),
  };
}
