import React, { useEffect, useRef, useState } from 'react';
import {
  playComboSfx,
  playHitSfx,
  playMissSfx,
  playNearSfx,
  playPanicSfx,
  playThrowSfx,
  playWinSfx,
} from '../../core/audio/sfx';
import { speakVocabulary, stopSpeech } from '../../core/audio/tts';
import { getPrimaryAnswer } from '../../core/matching/wordMatcher';
import { MascotMood, SproutMascot } from '../../core/mascot/SproutMascot';
import { MinigameProps } from '../../core/types/lesson';
import {
  ActiveZombie,
  buildMaskedWordHint,
  buildSessionResult,
  createWordDefenseState,
  cycleZombieTarget,
  selectZombieTarget,
  submitShot,
  WordDefenseState,
} from './engine';
import { ZombieSprite } from './ZombieSprite';

interface ShotAnimation {
  id: number;
  status: 'exact' | 'near' | 'miss';
  targetLane: number;
  targetCol: number;
}

interface FloatingBanner {
  id: number;
  text: string;
  tone: 'exact' | 'near' | 'miss' | 'combo';
}

interface TutorialSlide {
  badge: string;
  visual: string;
  enTitle: string;
  viSub: string;
  example?: string;
}

const TUTORIAL_SLIDES: TutorialSlide[] = [
  {
    badge: 'Step 1 / 3',
    visual: '🧟‍♂️ 🎯 🔊',
    enTitle: 'Click a zombie (or press Tab / ↑ ↓) and listen!',
    viSub:
      'Click chuột vào zombie (hoặc bấm Tab / mũi tên lên xuống) để đổi mục tiêu và nghe phát âm.',
    example: 'Target → Hear "apple"',
  },
  {
    badge: 'Step 2 / 3',
    visual: '🍎 → "apple" → 🥬',
    enTitle: 'Type the word and press Shoot!',
    viSub:
      'Gõ đúng 100% để hạ zombie (Great!). Đúng 3 lần liên tiếp kích hoạt Combo đẩy lùi zombie!',
    example: '3 exact in a row = Combo Push Back!',
  },
  {
    badge: 'Step 3 / 3',
    visual: '🥬 ⚠️ 🚪',
    enTitle: 'Stop zombies before the red line!',
    viSub:
      'Bắn trượt hoặc gần đúng sẽ bị trừ điểm và zombie tiến 1 ô. Đừng để zombie vượt qua vạch đỏ!',
    example: 'Blinking zombie = Spelling hint unlocked!',
  },
];

const MiniCabbageBullet: React.FC = () => (
  <svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="16" fill="#4ade80" stroke="#14532d" strokeWidth="2.5" />
    <path
      d="M12 14 Q20 10 28 16 M10 24 Q20 20 30 25 M16 8 Q18 20 14 32 M24 8 Q22 20 26 32"
      fill="none"
      stroke="#dcfce7"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const WordDefenseGame: React.FC<MinigameProps> = ({
  lessonPack,
  wordCount,
  difficulty,
  soundEnabled,
  onFinish,
  onExitToHub,
}) => {
  const [game, setGame] = useState<WordDefenseState>(() =>
    createWordDefenseState(lessonPack, wordCount, difficulty)
  );
  const [showIntro, setShowIntro] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);
  const [inputText, setInputText] = useState('');
  const [mood, setMood] = useState<MascotMood>('idle');
  const [banner, setBanner] = useState<FloatingBanner | null>(null);
  const [shotAnim, setShotAnim] = useState<ShotAnimation | null>(null);
  const [retreatingZombies, setRetreatingZombies] = useState<ActiveZombie[]>([]);
  const [plantEscaping, setPlantEscaping] = useState(false);
  const [isFlashcardZoomed, setIsFlashcardZoomed] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const finishedRef = useRef(false);
  const autoSpeakTimerRef = useRef<number | null>(null);
  const autoZoomTimerRef = useRef<number | null>(null);

  const clearAutoZoomTimer = () => {
    if (autoZoomTimerRef.current !== null) {
      window.clearTimeout(autoZoomTimerRef.current);
      autoZoomTimerRef.current = null;
    }
  };

  const scheduleAutoZoom = () => {
    clearAutoZoomTimer();
    autoZoomTimerRef.current = window.setTimeout(() => {
      autoZoomTimerRef.current = null;
      setIsFlashcardZoomed(true);
    }, 2000);
  };

  useEffect(() => {
    if (!showIntro && game.status === 'playing') {
      inputRef.current?.focus();
    }
  }, [game.selectedZombieId, game.status, isFlashcardZoomed, showIntro]);

  useEffect(() => {
    if (!isFlashcardZoomed) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFlashcardZoomed(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isFlashcardZoomed]);

  useEffect(() => {
    return () => {
      if (autoSpeakTimerRef.current !== null) {
        window.clearTimeout(autoSpeakTimerRef.current);
      }
      clearAutoZoomTimer();
    };
  }, []);

  useEffect(() => {
    if (game.status === 'playing' || finishedRef.current) return;
    finishedRef.current = true;
    clearAutoZoomTimer();
    setIsFlashcardZoomed(false);

    if (game.status === 'lost') {
      setMood('panic');
      setPlantEscaping(true);
      playPanicSfx(soundEnabled);
      const timer = window.setTimeout(() => {
        onFinish(buildSessionResult(game));
      }, 1500);
      return () => window.clearTimeout(timer);
    }

    setMood('happy');
    playWinSfx(soundEnabled);
    const timer = window.setTimeout(() => {
      onFinish(buildSessionResult(game));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [game, onFinish, soundEnabled]);

  const selectedZombie =
    game.activeZombies.find((z) => z.id === game.selectedZombieId) ?? null;

  const hasUrgentZombie = game.activeZombies.some((z) => z.col <= 1);

  const speakTarget = (zombie: ActiveZombie | null | undefined) => {
    if (!zombie || zombie.item.itemType === 1) {
      stopSpeech();
      return;
    }
    speakVocabulary(
      zombie.item.word,
      zombie.item.language || 'en',
      zombie.item.audio,
      soundEnabled
    );
  };

  const handleStartFromSlides = () => {
    setShowIntro(false);
    setSlideIndex(0);
    speakTarget(selectedZombie);
    if (selectedZombie) {
      scheduleAutoZoom();
    }
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleNextSlide = () => {
    if (slideIndex < TUTORIAL_SLIDES.length - 1) {
      setSlideIndex((idx) => idx + 1);
    } else {
      handleStartFromSlides();
    }
  };

  const handlePrevSlide = () => {
    setSlideIndex((idx) => Math.max(0, idx - 1));
  };

  const handleSelectZombie = (zombie: ActiveZombie) => {
    if (autoSpeakTimerRef.current !== null) {
      window.clearTimeout(autoSpeakTimerRef.current);
      autoSpeakTimerRef.current = null;
    }
    clearAutoZoomTimer();
    setGame((prev) => selectZombieTarget(prev, zombie.id));
    setIsFlashcardZoomed(true);
    speakTarget(zombie);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleCloseZoom = () => {
    clearAutoZoomTimer();
    setIsFlashcardZoomed(false);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (showIntro || game.status !== 'playing') return;
    if (e.key === 'Tab' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (game.activeZombies.length <= 1) {
        if (e.key === 'Tab') e.preventDefault();
        return;
      }
      e.preventDefault();
      const dir: 1 | -1 =
        e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
      const next = cycleZombieTarget(
        game.activeZombies,
        game.selectedZombieId,
        dir
      );
      if (next && next.id !== game.selectedZombieId) {
        handleSelectZombie(next);
      }
    }
  };

  const handleFire = (e: React.FormEvent) => {
    e.preventDefault();
    if (showIntro) {
      handleNextSlide();
      return;
    }
    if (game.status !== 'playing') return;
    if (!inputText.trim()) {
      inputRef.current?.focus();
      return;
    }

    if (autoSpeakTimerRef.current !== null) {
      window.clearTimeout(autoSpeakTimerRef.current);
      autoSpeakTimerRef.current = null;
    }
    clearAutoZoomTimer();

    playThrowSfx(soundEnabled);
    const outcome = submitShot(game, inputText);
    setGame(outcome.state);
    setInputText('');

    const animId = Date.now();
    if (outcome.targetedZombie) {
      setShotAnim({
        id: animId,
        status: outcome.matchStatus,
        targetLane: outcome.targetedZombie.lane,
        targetCol: outcome.targetedZombie.col,
      });
      window.setTimeout(() => {
        setShotAnim((prev) => (prev?.id === animId ? null : prev));
      }, 520);
    }

    const deltaLabel =
      outcome.scoreDelta > 0
        ? ` (+${outcome.scoreDelta})`
        : outcome.scoreDelta < 0
        ? ` (${outcome.scoreDelta})`
        : '';

    setBanner({
      id: animId,
      text: `${outcome.feedbackText}${deltaLabel}`,
      tone: outcome.comboTriggered ? 'combo' : outcome.matchStatus,
    });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.id === animId ? null : prev));
    }, 1250);

    if (outcome.matchStatus === 'exact') {
      setIsFlashcardZoomed(false);
      setMood('happy');
      if (outcome.comboTriggered) {
        playComboSfx(soundEnabled);
      } else {
        playHitSfx(soundEnabled);
      }

      if (outcome.defeatedZombie) {
        const defeated = outcome.defeatedZombie;
        setRetreatingZombies((prev) => [...prev, defeated]);
        window.setTimeout(() => {
          setRetreatingZombies((prev) =>
            prev.filter((z) => z.id !== defeated.id)
          );
        }, 700);
      }

      if (outcome.state.status === 'playing') {
        const nextTarget =
          outcome.state.activeZombies.find(
            (z) => z.id === outcome.state.selectedZombieId
          ) ?? null;
        if (nextTarget) {
          autoSpeakTimerRef.current = window.setTimeout(() => {
            speakTarget(nextTarget);
          }, 450);
          scheduleAutoZoom();
        }
      }
    } else if (outcome.matchStatus === 'near') {
      setMood('encourage');
      playNearSfx(soundEnabled);
    } else {
      setMood('oops');
      playMissSfx(soundEnabled);
    }

    if (outcome.state.status === 'playing') {
      window.setTimeout(() => setMood('idle'), 750);
    }
    inputRef.current?.focus();
  };

  const handlePlayHintAudio = () => {
    if (!selectedZombie || selectedZombie.item.itemType === 1) return;
    speakVocabulary(
      selectedZombie.item.word,
      selectedZombie.item.language || 'en',
      selectedZombie.item.audio,
      true
    );
    inputRef.current?.focus();
  };

  const totalCols = game.difficulty.gridCols;
  const currentSlide = TUTORIAL_SLIDES[slideIndex];
  const isLastSlide = slideIndex === TUTORIAL_SLIDES.length - 1;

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
              clearAutoZoomTimer();
              setIsFlashcardZoomed(false);
              setSlideIndex(0);
              setShowIntro(true);
            }}
            title="How to play"
          >
            ? Guide
          </button>
        </div>
        <div className="wd-hud-stats">
          {game.exactStreak >= 2 && (
            <span className="hud-pill hud-streak">
              🔥 Streak: <strong>{game.exactStreak}</strong>/
              {game.difficulty.comboTrigger}
            </span>
          )}
          <span className="hud-pill hud-progress">
            🎯 Words: <strong>{game.clearedWords}</strong> / {game.totalTargetWords}
          </span>
          <span className="hud-pill hud-score">
            ⭐ Score: <strong>{game.score}</strong>
          </span>
          <span className="hud-pill">
            🧟 Zombies: <strong>{game.activeZombies.length}</strong>
          </span>
        </div>
      </header>

      {/* Authentic PvZ Illustrated Front-Yard Map Stage */}
      <section className="pvz-stage" aria-label="Word Defense Arena">
        <img
          src="/assets/pvz-yard-map.jpg"
          alt="Plants vs. Zombies Yard Map"
          className="pvz-map-bg"
          draggable={false}
        />

        {plantEscaping && (
          <div className="house-escape-badge">Run inside! 🚪💨</div>
        )}

        {/* 3x8 Interactive Grass Lawn Overlay */}
        <div className="grass-overlay-grid">
          {/* Single Cabbage-pult Defender at center tile closest to house (lane 1, col 0) */}
          <div className={`cabbage-defender ${plantEscaping ? 'plant-run-home' : ''}`}>
            <SproutMascot mood={mood} size={74} />
            {banner && (
              <div key={banner.id} className={`plant-callout tone-${banner.tone}`}>
                {banner.text}
              </div>
            )}
          </div>

          {[0, 1, 2].map((lane) => {
            const laneZombies = game.activeZombies.filter((z) => z.lane === lane);
            const laneRetreating = retreatingZombies.filter((z) => z.lane === lane);

            return (
              <div key={lane} className="grass-overlay-lane">
                {Array.from({ length: totalCols }).map((_, col) => (
                  <div
                    key={col}
                    className={`overlay-cell ${
                      col === 0
                        ? `overlay-danger-cell ${
                            hasUrgentZombie ? 'is-urgent' : ''
                          }`
                        : ''
                    }`}
                  />
                ))}

                {/* Active Zombies (max 1 per lane) */}
                {laneZombies.map((z) => (
                  <div
                    key={z.id}
                    className="zombie-slot"
                    style={{
                      left: `${((z.col + 0.5) / totalCols) * 100}%`,
                    }}
                  >
                    <ZombieSprite
                      zombie={z}
                      selected={z.id === game.selectedZombieId}
                      onClick={() => handleSelectZombie(z)}
                    />
                  </div>
                ))}

                {/* Retreating Defeated Zombies */}
                {laneRetreating.map((z) => (
                  <div
                    key={`retreat-${z.id}`}
                    className="zombie-slot"
                    style={{
                      left: `${((z.col + 0.5) / totalCols) * 100}%`,
                    }}
                  >
                    <ZombieSprite zombie={z} selected={false} retreating />
                  </div>
                ))}
              </div>
            );
          })}

          {/* Cabbage Lob Projectile */}
          {shotAnim && (
            <div
              key={shotAnim.id}
              className={`cabbage-projectile proj-${shotAnim.status}`}
              style={
                {
                  '--target-x': `${((shotAnim.targetCol + 0.45) / totalCols) * 100}%`,
                  '--target-y': `${((shotAnim.targetLane + 0.5) / 3) * 100}%`,
                } as React.CSSProperties
              }
            >
              {shotAnim.status === 'miss' ? (
                <span className="miss-puff">💨</span>
              ) : (
                <MiniCabbageBullet />
              )}
            </div>
          )}
        </div>

        {/* Zoomed Target Flashcard Overlay (inside PvZ arena only) */}
        {isFlashcardZoomed &&
          selectedZombie &&
          game.status === 'playing' &&
          !showIntro && (
            <div
              className="wd-stage-zoom-overlay"
              role="dialog"
              aria-modal="false"
              aria-label="Phóng to flashcard mục tiêu"
              onClick={handleCloseZoom}
            >
              <div
                className="wd-stage-zoom-card"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.focus();
                }}
              >
                <img
                  src={selectedZombie.item.image}
                  alt="Zoomed vocabulary flashcard"
                  className="wd-stage-zoom-image"
                  draggable={false}
                />
              </div>
            </div>
          )}

        {/* Step-by-Step Multi-Slide Tutorial Overlay */}
        {showIntro && (
          <div className="intro-overlay" role="dialog" aria-modal="true">
            <div className="intro-card intro-slide-card">
              <div className="slide-top-bar">
                <span className="slide-step-pill">{currentSlide.badge}</span>
                <div className="slide-dots" aria-hidden="true">
                  {TUTORIAL_SLIDES.map((_, idx) => (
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

              {currentSlide.example && (
                <div className="slide-example-pill">{currentSlide.example}</div>
              )}

              <div className="slide-nav-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handlePrevSlide}
                  disabled={slideIndex === 0}
                >
                  ← Back
                </button>

                {isLastSlide ? (
                  <button
                    type="button"
                    className="btn-play intro-start-btn"
                    onClick={handleStartFromSlides}
                    autoFocus
                  >
                    Play! ▶
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary intro-start-btn"
                    onClick={handleNextSlide}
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

      {/* Bottom Target Card + Word Input Bar */}
      <footer className="wd-controls">
        <div
          className={`target-preview-card ${selectedZombie ? 'is-clickable' : ''}`}
          onClick={() => {
            if (selectedZombie && game.status === 'playing' && !showIntro) {
              setIsFlashcardZoomed(true);
            }
          }}
          title={selectedZombie ? 'Click để phóng to flashcard' : undefined}
        >
          {selectedZombie ? (
            <>
              <img
                src={selectedZombie.item.image}
                alt="Target item"
                className="preview-thumb"
              />
              <div className="preview-meta">
                <span className="preview-label">Target Zombie 🔍</span>
                {selectedZombie.blinking ? (
                  <span className="masked-hint-pill">
                    Hint: {buildMaskedWordHint(getPrimaryAnswer(selectedZombie.item))}
                  </span>
                ) : (
                  <span className="preview-hint">
                    {selectedZombie.item.itemType === 1
                      ? 'Read & type! (Tab / ↑ ↓ to switch)'
                      : 'Listen & type! (Tab / ↑ ↓ to switch)'}
                  </span>
                )}
              </div>
              {selectedZombie.item.itemType !== 1 && (
                <button
                  type="button"
                  className="btn-audio"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePlayHintAudio();
                  }}
                  title="Listen again"
                >
                  🔊 Listen
                </button>
              )}
            </>
          ) : (
            <span className="preview-label">Preparing target...</span>
          )}
        </div>

        <form className="word-input-form" onSubmit={handleFire}>
          <input
            ref={inputRef}
            type="text"
            className="word-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Type the word and press Enter..."
            disabled={game.status !== 'playing' || showIntro}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button
            type="submit"
            className="btn-fire"
            disabled={game.status !== 'playing' || showIntro}
          >
            Shoot! 🥬
          </button>
        </form>
      </footer>
    </div>
  );
};
