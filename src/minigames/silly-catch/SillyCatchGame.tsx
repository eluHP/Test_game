import React, { useEffect, useRef, useState } from 'react';
import {
  playComboSfx,
  playHitSfx,
  playMissSfx,
  playPanicSfx,
  playWinSfx,
} from '../../core/audio/sfx';
import { speakVocabulary, stopSpeech } from '../../core/audio/tts';
import { getPrimaryAnswer } from '../../core/matching/wordMatcher';
import { MinigameProps } from '../../core/types/lesson';
import { CatMascot, CatMood } from '../listen-pick/CatMascot';
import {
  advanceSillyCatchRound,
  buildSillyCatchResult,
  createSillyCatchState,
  getCurrentQuestion,
  SillyCatchMode,
  SillyCatchState,
  submitYesNoAnswer,
} from './engine';

const SPEED_BONUS_WINDOW_MS = 6000;

interface TutorialSlide {
  badge: string;
  visual: string;
  enTitle: string;
  viSub: string;
}

const INTRO_SLIDES: TutorialSlide[] = [
  {
    badge: 'Step 1 / 2',
    visual: '🐱 🍎 🗣️ "banana?"',
    enTitle: 'Watch the picture & listen to the word!',
    viSub:
      'Chú Mèo Con sẽ giơ 1 bức tranh và nói một từ tiếng Anh — đôi khi bạn ấy nói nhầm đấy!',
  },
  {
    badge: 'Step 2 / 2',
    visual: '✓ YES   •   ✗ NO',
    enTitle: 'Tap YES if it matches, or NO if silly!',
    viSub:
      'Bấm ✓ YES nếu đúng, ✗ NO nếu nói nhầm! (Có 3 ❤️, hết thanh thưởng tốc độ vẫn trả lời tiếp được).',
  },
];

export const SillyCatchGame: React.FC<MinigameProps> = ({
  lessonPack,
  wordCount,
  soundEnabled,
  onFinish,
  onExitToHub,
}) => {
  const [mode, setMode] = useState<SillyCatchMode>('audio-and-text');
  const [game, setGame] = useState<SillyCatchState>(() =>
    createSillyCatchState(lessonPack, wordCount, 'audio-and-text')
  );
  const [showIntro, setShowIntro] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);
  const [mood, setMood] = useState<CatMood>('curious');
  const [feedback, setFeedback] = useState<{
    id: number;
    text: string;
    tone: 'exact' | 'miss' | 'combo';
  } | null>(null);
  const [speedRatio, setSpeedRatio] = useState(1);

  const roundStartRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);

  const currentQuestion = getCurrentQuestion(game);

  const speakCurrentClaim = (q = currentQuestion) => {
    if (!q || q.spokenItem.itemType === 1) {
      stopSpeech();
      return;
    }
    speakVocabulary(
      getPrimaryAnswer(q.spokenItem),
      q.spokenItem.language || 'en',
      q.spokenItem.audio,
      soundEnabled
    );
  };

  // Auto-speak and start speed-bonus timer whenever a new question begins
  useEffect(() => {
    if (showIntro || game.status !== 'playing' || game.roundResolved) return;
    if (!currentQuestion) return;

    roundStartRef.current = Date.now();
    setSpeedRatio(1);
    speakCurrentClaim(currentQuestion);

    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - roundStartRef.current;
      const remaining = Math.max(0, 1 - elapsed / SPEED_BONUS_WINDOW_MS);
      setSpeedRatio(remaining);
      if (remaining <= 0) {
        window.clearInterval(intervalId);
      }
    }, 80);

    return () => window.clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showIntro, game.status, game.currentIndex, game.roundResolved]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  // Trigger final result modal on win/loss
  useEffect(() => {
    if (finishedRef.current) return;
    if (game.status === 'won' || game.status === 'lost') {
      finishedRef.current = true;
      if (game.status === 'won') {
        setMood('happy');
        playWinSfx(soundEnabled);
      } else {
        setMood('oops');
        playPanicSfx(soundEnabled);
      }
      const timer = window.setTimeout(() => {
        onFinish(buildSillyCatchResult(game));
      }, 950);
      return () => window.clearTimeout(timer);
    }
  }, [game, soundEnabled, onFinish]);

  const handleAnswer = (playerSaidYes: boolean) => {
    if (showIntro || game.status !== 'playing' || game.roundResolved) return;

    const elapsed = Date.now() - roundStartRef.current;
    const ratio = Math.max(0, 1 - elapsed / SPEED_BONUS_WINDOW_MS);
    const outcome = submitYesNoAnswer(game, playerSaidYes, ratio);
    setGame(outcome.state);

    const fbId = Date.now();
    setFeedback({
      id: fbId,
      text: outcome.feedbackText,
      tone: outcome.comboTriggered
        ? 'combo'
        : outcome.isCorrect
        ? 'exact'
        : 'miss',
    });

    if (outcome.isCorrect) {
      setMood('happy');
      if (outcome.comboTriggered) {
        playComboSfx(soundEnabled);
      } else {
        playHitSfx(soundEnabled);
      }
    } else {
      setMood('oops');
      playMissSfx(soundEnabled);
      if (currentQuestion && currentQuestion.shownItem.itemType !== 1) {
        window.setTimeout(() => {
          speakVocabulary(
            getPrimaryAnswer(currentQuestion.shownItem),
            currentQuestion.shownItem.language || 'en',
            currentQuestion.shownItem.audio,
            soundEnabled
          );
        }, 280);
      }
    }

    if (outcome.state.status === 'playing') {
      const delay = outcome.isCorrect ? 1050 : 1650;
      advanceTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        setMood('curious');
        setGame((prev) => advanceSillyCatchRound(prev));
      }, delay);
    }
  };

  // Keyboard shortcuts: Y / 1 / ArrowLeft = YES, N / 2 / ArrowRight = NO, R / Space = Listen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showIntro || game.status !== 'playing') return;
      const key = e.key.toLowerCase();
      if (key === 'y' || key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleAnswer(true);
      } else if (key === 'n' || key === '2' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleAnswer(false);
      } else if (key === 'r' || e.key === ' ') {
        e.preventDefault();
        if (currentQuestion) {
          speakVocabulary(
            getPrimaryAnswer(currentQuestion.spokenItem),
            currentQuestion.spokenItem.language || 'en',
            currentQuestion.spokenItem.audio,
            true
          );
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showIntro, game, currentQuestion]);

  const handleStartGame = (chosenMode: SillyCatchMode = mode) => {
    finishedRef.current = false;
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    setFeedback(null);
    setMood('curious');
    setSlideIndex(0);
    setGame(createSillyCatchState(lessonPack, wordCount, chosenMode));
    setShowIntro(false);
  };

  const currentSlide = INTRO_SLIDES[slideIndex];
  const isLastSlide = slideIndex === INTRO_SLIDES.length - 1;

  return (
    <div className="wd-shell">
      {/* Top HUD */}
      <header className="wd-hud">
        <div className="wd-hud-left">
          <button
            type="button"
            className="btn-secondary"
            onClick={onExitToHub}
          >
            ← Back to Hub
          </button>
          <span className="hud-pill">📚 {lessonPack.title}</span>
          <button
            type="button"
            className="btn-secondary btn-help"
            onClick={() => {
              setSlideIndex(0);
              setShowIntro(true);
            }}
          >
            ? Guide
          </button>
        </div>
        <div className="wd-hud-stats">
          <span className="hud-pill sc-hearts-pill" aria-label={`Lives ${game.lives}`}>
            {'❤️'.repeat(game.lives)}
            {'🤍'.repeat(Math.max(0, game.maxLives - game.lives))}
          </span>
          {game.streak >= 2 && (
            <span className="hud-pill hud-streak">
              🔥 Streak: <strong>{game.streak}</strong>/3
            </span>
          )}
          <span className="hud-pill hud-progress">
            🎯 Question: <strong>{Math.min(game.currentIndex + 1, game.questions.length)}</strong> /{' '}
            {game.questions.length}
          </span>
          <span className="hud-pill hud-score">
            ⭐ Score: <strong>{game.score}</strong>
          </span>
        </div>
      </header>

      {/* 16:9 Stage matching Minigame 1, 2, 3 */}
      <section className="sc-stage" aria-label="Silly Catch Stage">
        {/* Sunny Carnival Meadow Backdrop */}
        <svg
          className="sc-backdrop-svg"
          viewBox="0 0 960 540"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="scSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="68%" stopColor="#fef9c3" />
              <stop offset="100%" stopColor="#dcfce7" />
            </linearGradient>
            <linearGradient id="scGrass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4ade80" />
              <stop offset="100%" stopColor="#16a34a" />
            </linearGradient>
          </defs>
          <rect width="960" height="540" fill="url(#scSky)" />
          <circle cx="96" cy="86" r="44" fill="#fde047" stroke="#facc15" strokeWidth="8" />
          <g fill="#ffffff" opacity="0.9">
            <ellipse cx="300" cy="88" rx="64" ry="26" />
            <ellipse cx="332" cy="72" rx="38" ry="22" />
            <ellipse cx="730" cy="92" rx="70" ry="28" />
            <ellipse cx="768" cy="76" rx="40" ry="22" />
          </g>
          {/* Party bunting */}
          <path d="M0 32 Q480 94 960 32" fill="none" stroke="#64748b" strokeWidth="3.5" />
          <polygon points="80,43 120,49 98,90" fill="#f43f5e" />
          <polygon points="200,58 240,61 218,102" fill="#facc15" />
          <polygon points="320,66 360,68 340,108" fill="#3b82f6" />
          <polygon points="600,68 640,66 620,106" fill="#a855f7" />
          <polygon points="720,60 760,57 742,98" fill="#22c55e" />
          <polygon points="840,48 880,43 862,84" fill="#f97316" />
          {/* Rolling meadow */}
          <path d="M0 370 Q240 326 480 356 T960 342 L960 540 L0 540 Z" fill="url(#scGrass)" />
        </svg>

        {currentQuestion && (
          <div className="sc-play-area">
            {/* Left Side: Silly Zombie Presenter holding the Picture Card */}
            <div className="sc-speaker-zone">
              <div className="sc-speech-bubble">
                <div className="sc-speech-label">
                  {game.mode === 'audio-only' &&
                  !game.roundResolved &&
                  currentQuestion.spokenItem.itemType !== 1
                    ? 'Listen carefully!'
                    : 'Is this...'}
                </div>
                <div className="sc-speech-word">
                  {game.mode === 'audio-only' &&
                  !game.roundResolved &&
                  currentQuestion.spokenItem.itemType !== 1
                    ? '🔊 ???'
                    : `"${getPrimaryAnswer(currentQuestion.spokenItem)}"?`}
                </div>
                {currentQuestion.spokenItem.itemType !== 1 && (
                  <button
                    type="button"
                    className="btn-audio sc-listen-btn"
                    onClick={() =>
                      speakVocabulary(
                        getPrimaryAnswer(currentQuestion.spokenItem),
                        currentQuestion.spokenItem.language || 'en',
                        currentQuestion.spokenItem.audio,
                        true
                      )
                    }
                    title="Listen again (R or Space)"
                  >
                    🔊 Listen
                  </button>
                )}
              </div>

              <div className="sc-presenter-row">
                <div
                  className={`sc-picture-board ${
                    game.roundResolved
                      ? game.lastAnswerCorrect
                        ? 'is-correct'
                        : 'is-wrong'
                      : ''
                  }`}
                >
                  <img
                    src={currentQuestion.shownItem.image}
                    alt="Vocabulary card"
                    className="sc-picture-img"
                    draggable={false}
                  />
                  {game.roundResolved && (
                    <div className="sc-revealed-word">
                      {getPrimaryAnswer(currentQuestion.shownItem)}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Side: Cat Mascot + Speed Bonus + Giant YES / NO Buttons */}
            <div className="sc-answer-zone">
              <div className="sc-mascot-wrap">
                <CatMascot mood={mood} size={102} />
                {feedback && (
                  <div
                    key={feedback.id}
                    className={`plant-callout tone-${feedback.tone}`}
                  >
                    {feedback.text}
                  </div>
                )}
              </div>

              <div className="sc-speed-box">
                <div className="sc-speed-head">
                  <span>⚡ Speed Bonus</span>
                  <span>{speedRatio > 0 ? `+${Math.round(speedRatio * 60)} pts` : 'Take your time!'}</span>
                </div>
                <div className="sc-speed-track">
                  <div
                    className="sc-speed-fill"
                    style={{ width: `${speedRatio * 100}%` }}
                  />
                </div>
              </div>

              <div className="sc-yesno-grid">
                <button
                  type="button"
                  className="sc-btn sc-btn-yes"
                  onClick={() => handleAnswer(true)}
                  disabled={showIntro || game.roundResolved || game.status !== 'playing'}
                >
                  <span className="sc-btn-icon">✓</span>
                  <span className="sc-btn-text">YES</span>
                </button>
                <button
                  type="button"
                  className="sc-btn sc-btn-no"
                  onClick={() => handleAnswer(false)}
                  disabled={showIntro || game.roundResolved || game.status !== 'playing'}
                >
                  <span className="sc-btn-icon">✗</span>
                  <span className="sc-btn-text">NO</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bilingual 2-Slide Intro + Mode Picker */}
        {showIntro && (
          <div className="intro-overlay" role="dialog" aria-modal="true">
            <div className="intro-card intro-slide-card">
              <div className="slide-top-bar">
                <span className="slide-step-pill">{currentSlide.badge}</span>
                <div className="slide-dots" aria-hidden="true">
                  {INTRO_SLIDES.map((_, idx) => (
                    <span
                      key={idx}
                      className={`slide-dot ${idx === slideIndex ? 'active' : ''}`}
                    />
                  ))}
                </div>
              </div>

              <div className="slide-visual">{currentSlide.visual}</div>
              <div className="intro-headline-en">{currentSlide.enTitle}</div>
              <div className="intro-headline-vi">{currentSlide.viSub}</div>

              {isLastSlide && (
                <div className="sc-mode-picker">
                  <button
                    type="button"
                    className={`chip-btn ${
                      mode === 'audio-and-text' ? 'active' : ''
                    }`}
                    onClick={() => setMode('audio-and-text')}
                  >
                    👀🔊 Nghe &amp; Nhìn chữ
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${
                      mode === 'audio-only' ? 'active' : ''
                    }`}
                    onClick={() => setMode('audio-only')}
                  >
                    🎧 Chỉ Nghe (ẩn chữ)
                  </button>
                </div>
              )}

              <div className="slide-nav-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                  disabled={slideIndex === 0}
                >
                  ← Back
                </button>

                {isLastSlide ? (
                  <button
                    type="button"
                    className="btn-play intro-start-btn"
                    onClick={() => handleStartGame(mode)}
                    autoFocus
                  >
                    Play! ▶
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary intro-start-btn"
                    onClick={() => setSlideIndex((i) => i + 1)}
                    autoFocus
                  >
                    Next →
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
