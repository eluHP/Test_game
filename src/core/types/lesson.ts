export type MatchStatus = 'exact' | 'near' | 'miss';

export type DifficultyId = 'easy' | 'normal' | 'hard';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  description: string;
  /** Max concurrent zombies on lawn in [start, middle, near-end] phases */
  phaseMaxZombies: [number, number, number];
  grassLanes: number;
  gridCols: number;
  /** Initial spawn column (0..gridCols-1). Lower = closer to house */
  startCol: number;
  /** Score delta for near match (<= 0) */
  nearPenalty: number;
  /** Score delta for miss (<= 0) */
  missPenalty: number;
  /** Sort shorter words earlier in the round */
  preferShortFirst: boolean;
  /** Consecutive exact hits needed to trigger Combo pushback */
  comboTrigger: number;
}

export interface VocabularyItem {
  id: string;
  /** 0 = vocab (show image, fallback to word), 1 = phrase (always show word) */
  itemType: number;
  word: string;
  normalizedWord: string;
  acceptedAnswers: string[];
  image: string;
  rawImage: string;
  language: string;
  audio?: string;
  hint?: string;
}

export interface LessonPack {
  id: string;
  title: string;
  language: string;
  items: VocabularyItem[];
  source: 'builtin' | 'csv' | 'folder';
  warnings: string[];
}

export interface MistypedWordSummary {
  word: string;
  hint?: string;
  language?: string;
  audio?: string;
  nearCount: number;
  missCount: number;
}

export interface GameSessionResult {
  minigameId: string;
  minigameName: string;
  won: boolean;
  score: number;
  totalTargetWords: number;
  clearedWords: number;
  exactHits: number;
  nearHits: number;
  misses: number;
  mistypedWords: MistypedWordSummary[];
  customHeading?: string;
  customSubtitle?: string;
  customStats?: Array<{ value: string | number; label: string }>;
}

export interface MinigameProps {
  lessonPack: LessonPack;
  wordCount: number;
  difficulty: DifficultyConfig;
  soundEnabled: boolean;
  onFinish: (result: GameSessionResult) => void;
  onExitToHub: () => void;
}

export interface MinigameDescriptor {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  available: boolean;
}
