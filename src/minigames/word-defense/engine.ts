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

export interface ActiveZombie {
  id: string;
  item: VocabularyItem;
  lane: number; // 0, 1, 2 (3 grass lanes)
  col: number; // 0..7 (7 = rightmost spawn, 0 = danger line near plant)
  hp: number; // 100 -> 50 -> 10
  nearStreak: number;
  blinking: boolean;
}

export interface WordDefenseState {
  status: 'playing' | 'won' | 'lost';
  totalTargetWords: number;
  queue: VocabularyItem[];
  activeZombies: ActiveZombie[];
  selectedZombieId: string | null;
  clearedWords: number;
  score: number;
  exactHits: number;
  exactStreak: number;
  nearHits: number;
  misses: number;
  turnCount: number;
  difficulty: DifficultyConfig;
  mistakeMap: Record<string, MistypedWordSummary>;
}

export interface ShotOutcome {
  state: WordDefenseState;
  matchStatus: MatchStatus;
  feedbackText: string;
  scoreDelta: number;
  comboTriggered: boolean;
  exactStreak: number;
  targetedZombie: ActiveZombie | null;
  defeatedZombie: ActiveZombie | null;
  advanced: boolean;
}

const EXACT_PRAISES = ['Great!', 'Good job!', 'Awesome!', 'Well done!'];
const NEAR_PROMPTS = ['Try it!', 'Almost!', 'So close!'];
const MISS_PROMPTS = ['Try again!', 'Missed!'];

const SCORE_EXACT_CLEAN = 120;
const SCORE_EXACT_DAMAGED = 80;
const SCORE_COMBO_BONUS = 60;

/**
 * Generates a spelling scaffold hint when a zombie is blinking at 10% HP,
 * e.g. "apple" -> "a _ _ _ e", "ice cream" -> "i _ e  c _ _ _ m".
 */
export function buildMaskedWordHint(word: string): string {
  return word
    .trim()
    .split(/\s+/)
    .map((part) => {
      const chars = Array.from(part);
      if (chars.length <= 2) return chars.map(() => '_').join(' ');
      return chars
        .map((ch, idx) =>
          idx === 0 || idx === chars.length - 1 ? ch : '_'
        )
        .join(' ');
    })
    .join('   ');
}

export function getPhaseMaxZombies(
  clearedWords: number,
  totalTargetWords: number,
  difficulty: DifficultyConfig
): number {
  if (totalTargetWords <= 0) return difficulty.phaseMaxZombies[0];
  const progress = clearedWords / totalTargetWords;
  if (progress < 0.3) return difficulty.phaseMaxZombies[0];
  if (progress < 0.7) return difficulty.phaseMaxZombies[1];
  return difficulty.phaseMaxZombies[2];
}

function chooseFreeLane(
  activeZombies: ActiveZombie[],
  grassLanes: number
): number | null {
  const occupied = new Set(activeZombies.map((z) => z.lane));
  const freeLanes: number[] = [];
  for (let lane = 0; lane < grassLanes; lane++) {
    if (!occupied.has(lane)) {
      freeLanes.push(lane);
    }
  }
  if (freeLanes.length === 0) return null;
  const randomIdx = Math.floor(Math.random() * freeLanes.length);
  return freeLanes[randomIdx];
}

function spawnUpToPhaseLimit(state: WordDefenseState): WordDefenseState {
  const phaseLimit = getPhaseMaxZombies(
    state.clearedWords,
    state.totalTargetWords,
    state.difficulty
  );
  // Strict rule: max 1 zombie per grass lane (no 2 zombies sharing a row)
  const maxConcurrent = Math.min(phaseLimit, state.difficulty.grassLanes);

  const queue = [...state.queue];
  const activeZombies = [...state.activeZombies];
  let seq = state.turnCount * 10 + state.clearedWords + activeZombies.length;

  while (activeZombies.length < maxConcurrent && queue.length > 0) {
    const lane = chooseFreeLane(activeZombies, state.difficulty.grassLanes);
    if (lane === null) break;

    const nextItem = queue.shift()!;
    seq++;
    activeZombies.push({
      id: `z-${seq}-${nextItem.id}`,
      item: nextItem,
      lane,
      col: state.difficulty.startCol,
      hp: 100,
      nearStreak: 0,
      blinking: false,
    });
  }

  let selectedZombieId = state.selectedZombieId;
  if (
    !selectedZombieId ||
    !activeZombies.some((z) => z.id === selectedZombieId)
  ) {
    const closest = [...activeZombies].sort((a, b) => a.col - b.col)[0];
    selectedZombieId = closest?.id ?? null;
  }

  return {
    ...state,
    queue,
    activeZombies,
    selectedZombieId,
  };
}

export function createWordDefenseState(
  lessonPack: LessonPack,
  requestedWordCount: number,
  difficulty: DifficultyConfig
): WordDefenseState {
  let selectedWords = pickRandomWords(lessonPack.items, requestedWordCount);
  if (difficulty.preferShortFirst) {
    selectedWords = [...selectedWords].sort(
      (a, b) =>
        getPrimaryAnswer(a).length - getPrimaryAnswer(b).length
    );
  }

  const initial: WordDefenseState = {
    status: 'playing',
    totalTargetWords: selectedWords.length,
    queue: selectedWords,
    activeZombies: [],
    selectedZombieId: null,
    clearedWords: 0,
    score: 0,
    exactHits: 0,
    exactStreak: 0,
    nearHits: 0,
    misses: 0,
    turnCount: 0,
    difficulty,
    mistakeMap: {},
  };

  return spawnUpToPhaseLimit(initial);
}

export function selectZombieTarget(
  state: WordDefenseState,
  zombieId: string
): WordDefenseState {
  if (state.status !== 'playing') return state;
  if (!state.activeZombies.some((z) => z.id === zombieId)) return state;
  return {
    ...state,
    selectedZombieId: zombieId,
  };
}

export function cycleZombieTarget(
  activeZombies: ActiveZombie[],
  currentId: string | null,
  direction: 1 | -1
): ActiveZombie | null {
  if (activeZombies.length === 0) return null;
  const sorted = [...activeZombies].sort((a, b) => a.lane - b.lane);
  const currentIdx = sorted.findIndex((z) => z.id === currentId);
  if (currentIdx === -1) return sorted[0];
  const nextIdx = (currentIdx + direction + sorted.length) % sorted.length;
  return sorted[nextIdx];
}

function recordMistake(
  mistakeMap: Record<string, MistypedWordSummary>,
  item: VocabularyItem,
  kind: 'near' | 'miss'
): Record<string, MistypedWordSummary> {
  const answerWord = getPrimaryAnswer(item);
  const prev = mistakeMap[item.id] ?? {
    word: answerWord,
    hint: item.itemType === 1 ? item.word : item.hint,
    language: item.language,
    audio: item.audio,
    nearCount: 0,
    missCount: 0,
  };
  return {
    ...mistakeMap,
    [item.id]: {
      ...prev,
      nearCount: prev.nearCount + (kind === 'near' ? 1 : 0),
      missCount: prev.missCount + (kind === 'miss' ? 1 : 0),
    },
  };
}

export function submitShot(
  state: WordDefenseState,
  rawGuess: string
): ShotOutcome {
  if (state.status !== 'playing') {
    return {
      state,
      matchStatus: 'miss',
      feedbackText: '',
      scoreDelta: 0,
      comboTriggered: false,
      exactStreak: state.exactStreak,
      targetedZombie: null,
      defeatedZombie: null,
      advanced: false,
    };
  }

  const target =
    state.activeZombies.find((z) => z.id === state.selectedZombieId) ??
    state.activeZombies[0] ??
    null;

  if (!target) {
    return {
      state,
      matchStatus: 'miss',
      feedbackText: '',
      scoreDelta: 0,
      comboTriggered: false,
      exactStreak: state.exactStreak,
      targetedZombie: null,
      defeatedZombie: null,
      advanced: false,
    };
  }

  const evaluation = evaluateGuess(rawGuess, target.item);
  const turnCount = state.turnCount + 1;

  if (evaluation.status === 'exact') {
    let remaining = state.activeZombies.filter((z) => z.id !== target.id);
    const clearedWords = state.clearedWords + 1;
    const exactHits = state.exactHits + 1;
    const nextStreak = state.exactStreak + 1;
    const comboTriggered =
      nextStreak > 0 && nextStreak % state.difficulty.comboTrigger === 0;

    // On Combo: push remaining zombies back 1 tile & grant combo bonus
    if (comboTriggered) {
      remaining = remaining.map((z) => ({
        ...z,
        col: Math.min(state.difficulty.gridCols - 1, z.col + 1),
      }));
    }

    const basePoints =
      target.hp === 100 ? SCORE_EXACT_CLEAN : SCORE_EXACT_DAMAGED;
    const bonus = basePoints + (comboTriggered ? SCORE_COMBO_BONUS : 0);
    const won = clearedWords >= state.totalTargetWords;

    const updated = spawnUpToPhaseLimit({
      ...state,
      status: won ? 'won' : 'playing',
      activeZombies: remaining,
      clearedWords,
      exactHits,
      exactStreak: nextStreak,
      score: state.score + bonus,
      turnCount,
      selectedZombieId: null,
    });

    const praise =
      EXACT_PRAISES[(turnCount + clearedWords) % EXACT_PRAISES.length];
    const feedbackText = comboTriggered
      ? `Combo x${nextStreak}! Push back!`
      : praise;

    return {
      state: updated,
      matchStatus: 'exact',
      feedbackText,
      scoreDelta: bonus,
      comboTriggered,
      exactStreak: nextStreak,
      targetedZombie: target,
      defeatedZombie: target,
      advanced: false,
    };
  }

  // Near match or miss: reset streak, update target HP (if near), advance all zombies 1 tile
  let updatedZombies = state.activeZombies.map((z) => {
    if (z.id === target.id && evaluation.status === 'near') {
      const nextNearStreak = z.nearStreak + 1;
      const nextHp = z.hp > 50 ? 50 : 10;
      const nextBlinking = nextNearStreak >= 2 || nextHp <= 10;
      return {
        ...z,
        hp: nextHp,
        nearStreak: nextNearStreak,
        blinking: nextBlinking,
      };
    }
    return z;
  });

  updatedZombies = updatedZombies.map((z) => ({
    ...z,
    col: z.col - 1,
  }));

  const reachedHouse = updatedZombies.some((z) => z.col <= 0);
  const mistakeMap = recordMistake(
    state.mistakeMap,
    target.item,
    evaluation.status === 'near' ? 'near' : 'miss'
  );

  const penalty =
    evaluation.status === 'near'
      ? state.difficulty.nearPenalty
      : state.difficulty.missPenalty;
  const nextScore = Math.max(0, state.score + penalty);
  const scoreDelta = nextScore - state.score;

  const nextState: WordDefenseState = {
    ...state,
    status: reachedHouse ? 'lost' : 'playing',
    activeZombies: updatedZombies,
    exactStreak: 0,
    nearHits: state.nearHits + (evaluation.status === 'near' ? 1 : 0),
    misses: state.misses + (evaluation.status === 'miss' ? 1 : 0),
    score: nextScore,
    turnCount,
    mistakeMap,
  };

  const feedbackText =
    evaluation.status === 'near'
      ? NEAR_PROMPTS[turnCount % NEAR_PROMPTS.length]
      : MISS_PROMPTS[turnCount % MISS_PROMPTS.length];

  const updatedTarget =
    updatedZombies.find((z) => z.id === target.id) ?? target;

  return {
    state: nextState,
    matchStatus: evaluation.status,
    feedbackText,
    scoreDelta,
    comboTriggered: false,
    exactStreak: 0,
    targetedZombie: updatedTarget,
    defeatedZombie: null,
    advanced: true,
  };
}

export function buildSessionResult(
  state: WordDefenseState
): GameSessionResult {
  return {
    minigameId: 'word-defense',
    minigameName: 'Word Defense',
    won: state.status === 'won',
    score: state.score,
    totalTargetWords: state.totalTargetWords,
    clearedWords: state.clearedWords,
    exactHits: state.exactHits,
    nearHits: state.nearHits,
    misses: state.misses,
    mistypedWords: Object.values(state.mistakeMap),
  };
}
