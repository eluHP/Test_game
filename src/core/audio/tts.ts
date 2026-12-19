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

export function speakVocabulary(
  text: string,
  language = 'en',
  audioUrl?: string,
  enabled = true
): void {
  if (!enabled || typeof window === 'undefined') return;

  if (audioUrl) {
    try {
      const audio = new Audio(audioUrl);
      void audio.play().catch(() => {
        speakViaTts(text, language);
      });
      return;
    } catch {
      // fallback to TTS
    }
  }

  speakViaTts(text, language);
}

function speakViaTts(text: string, language: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const shortLang = language.toLowerCase().split('-')[0];
    utterance.lang = LANG_LOCALE_MAP[shortLang] ?? language;
    utterance.rate = 0.92;
    utterance.pitch = 1.05;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis restrictions
  }
}
