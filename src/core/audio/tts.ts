const LANG_LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  vi: 'vi-VN',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
  fr: 'fr-FR',
  es: 'es-ES',
  de: 'de-DE',
};

/** Delay in milliseconds after reading "blank" before continuing the sentence. */
export const BLANK_PAUSE_MS = 1350;

const BLANK_MARKER = '__AGY_BLANK__';
const BLANK_PATTERN = /_{2,}|(?<![\p{L}\p{N}])_(?![\p{L}\p{N}])/gu;

let activeSpeechToken = 0;
let pendingDelayTimer: number | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;

function cleanSpeechSegment(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:)\]}"'”’])/g, '$1')
    .trim();
}

/**
 * Splits a sentence containing fill-in-the-blank underscores into speech segments
 * ending at each "blank" whenever spoken words follow it, so TTS can pause
 * ~1.35s after "blank" before reading the rest of the phrase.
 */
export function splitSpeechSegments(text: string): string[] {
  const normalized = text.replace(BLANK_PATTERN, ` ${BLANK_MARKER} `);
  const tokens = normalized.split(BLANK_MARKER);
  const segments: string[] = [];
  let current = '';

  for (let i = 0; i < tokens.length; i += 1) {
    current += tokens[i];

    if (i < tokens.length - 1) {
      current += ' blank';
      const remaining = tokens.slice(i + 1).join(' ');
      if (/[\p{L}\p{N}]/u.test(remaining)) {
        const cleaned = cleanSpeechSegment(current);
        if (cleaned) segments.push(cleaned);
        current = '';
      }
    }
  }

  const tail = cleanSpeechSegment(current);
  if (tail) {
    segments.push(tail);
  }

  return segments;
}

/**
 * Replaces fill-in-the-blank underscores (e.g. "___") with "blank"
 * so TTS reads "I blank a student." naturally.
 */
export function formatSpeechText(text: string): string {
  return splitSpeechSegments(text).join(' ').replace(/\s+/g, ' ').trim();
}

export function stopSpeech(): void {
  activeSpeechToken += 1;
  if (pendingDelayTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingDelayTimer);
    pendingDelayTimer = null;
  }
  activeUtterance = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speech synthesis restrictions
    }
  }
}

export function speakVocabulary(
  text: string,
  language = 'en',
  audioUrl?: string,
  enabled = true
): void {
  if (!enabled || typeof window === 'undefined') return;

  const segments = splitSpeechSegments(text);
  const spokenText = segments.join(' ').trim();
  if (!spokenText) return;

  stopSpeech();
  const token = activeSpeechToken;

  if (audioUrl) {
    try {
      const audio = new Audio(audioUrl);
      void audio.play().catch(() => {
        if (token === activeSpeechToken) {
          speakSegmentsViaTts(segments, language, token);
        }
      });
      return;
    } catch {
      // fallback to TTS
    }
  }

  speakSegmentsViaTts(segments, language, token);
}

function speakSegmentsViaTts(
  segments: string[],
  language: string,
  token: number
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const SpeechUtteranceCtor = window.SpeechSynthesisUtterance;
  if (!SpeechUtteranceCtor) return;

  const shortLang = language.toLowerCase().split('-')[0];
  const resolvedLang = LANG_LOCALE_MAP[shortLang] ?? language;

  const speakIndex = (index: number) => {
    if (token !== activeSpeechToken || index >= segments.length) {
      activeUtterance = null;
      return;
    }

    try {
      const utterance = new SpeechUtteranceCtor(segments[index]);
      utterance.lang = resolvedLang;
      utterance.rate = 0.92;
      utterance.pitch = 1.05;
      activeUtterance = utterance;

      utterance.onend = () => {
        if (activeUtterance === utterance) {
          activeUtterance = null;
        }
        if (token !== activeSpeechToken) return;
        if (index < segments.length - 1) {
          pendingDelayTimer = window.setTimeout(() => {
            pendingDelayTimer = null;
            speakIndex(index + 1);
          }, BLANK_PAUSE_MS);
        }
      };

      utterance.onerror = () => {
        if (activeUtterance === utterance) {
          activeUtterance = null;
        }
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      activeUtterance = null;
    }
  };

  speakIndex(0);
}
