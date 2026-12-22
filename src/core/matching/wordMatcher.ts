import { MatchStatus, VocabularyItem } from '../types/lesson';

export interface MatchEvaluation {
  status: MatchStatus;
  matchedAnswer?: string;
  distance?: number;
}

/**
 * Normalize text for comparison:
 * trims edges, collapses internal whitespace, and lowercases.
 */
export function normalizeAnswer(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

/**
 * Optimal String Alignment (restricted Damerau-Levenshtein) distance.
 * Counts insertions, deletions, substitutions, and adjacent transpositions.
 */
export function damerauLevenshtein(a: string, b: string): number {
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0)
  );

  for (let i = 0; i <= lenA; i++) dp[i][0] = i;
  for (let j = 0; j <= lenB; j++) dp[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );

      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }

  return dp[lenA][lenB];
}

/**
 * Returns max allowed edit distance for near match:
 * - < 4 non-space chars: 0 (no near match)
 * - 4..6 non-space chars: 1
 * - >= 7 non-space chars: 2
 */
export function getNearMatchThreshold(normalizedCandidate: string): number {
  const letterCount = normalizedCandidate.replace(/\s+/g, '').length;
  if (letterCount < 4) return 0;
  if (letterCount <= 6) return 1;
  return 2;
}

/**
 * Returns the primary expected answer from acceptedAnswers.
 */
export function getPrimaryAnswer(
  item: Pick<VocabularyItem, 'word' | 'acceptedAnswers'>
): string {
  return item.acceptedAnswers[0] ?? item.word;
}

/**
 * Evaluate player's typed input strictly against acceptedAnswers.
 */
export function evaluateGuess(
  guess: string,
  item: Pick<VocabularyItem, 'acceptedAnswers'>
): MatchEvaluation {
  const normGuess = normalizeAnswer(guess);
  if (!normGuess) {
    return { status: 'miss' };
  }

  const candidates = item.acceptedAnswers.map(normalizeAnswer).filter(Boolean);

  for (const candidate of candidates) {
    if (normGuess === candidate) {
      return { status: 'exact', matchedAnswer: candidate, distance: 0 };
    }
  }

  let bestNear: MatchEvaluation | null = null;
  for (const candidate of candidates) {
    const threshold = getNearMatchThreshold(candidate);
    if (threshold === 0) continue;

    const distance = damerauLevenshtein(normGuess, candidate);
    if (distance <= threshold) {
      if (!bestNear || distance < (bestNear.distance ?? Infinity)) {
        bestNear = { status: 'near', matchedAnswer: candidate, distance };
      }
    }
  }

  return bestNear ?? { status: 'miss' };
}
