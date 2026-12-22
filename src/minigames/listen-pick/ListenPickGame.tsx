import React, { useEffect, useRef, useState } from 'react';
import {
  playComboSfx,
  playHitSfx,
  playMissSfx,
  playPanicSfx,
  playThrowSfx,
  playWinSfx,
} from '../../core/audio/sfx';
import { speakVocabulary, stopSpeech } from '../../core/audio/tts';
import { getPrimaryAnswer } from '../../core/matching/wordMatcher';
import { MinigameProps } from '../../core/types/lesson';
import { CatMascot, CatMood } from './CatMascot';
import {
  buildListenPickResult,
  confirmDirection,
  createListenPickState,
  Direction,
  getCurrentFork,
  ListenPickState,
  QuestionMode,
  selectFlashcard,
} from './engine';

interface ModeOption {
  id: QuestionMode;
  icon: string;
  label: string;
  desc: string;
}

const MODE_OPTIONS: ModeOption[] = [
  {
    id: 'both',
    icon: '🔊📖',
    label: 'Nghe & Đọc chữ',
    desc: 'Vừa hiện từ vựng vừa tự động phát âm để bé dễ làm quen.',
  },
  {
    id: 'audio',
    icon: '🎧',
    label: 'Chỉ nghe (Audio)',
    desc: 'Ẩn chữ, chỉ nghe phát âm rồi chọn hình đúng — luyện phản xạ nghe.',
  },
  {
    id: 'text',
    icon: '📖',
    label: 'Chỉ đọc chữ',
    desc: 'Hiển thị từ vựng trên biển báo để bé tự đọc và chọn hình.',
  },
];

export const ListenPickGame: React.FC<MinigameProps> = ({
  lessonPack,
  wordCount,
  difficulty,
  soundEnabled,
  onFinish,
  onExitToHub,
}) => {
  const [questionMode, setQuestionMode] = useState<QuestionMode>('both');
  const [game, setGame] = useState<ListenPickState>(() =>
    createListenPickState(lessonPack, wordCount, difficulty, 'both')
  );
  const [showIntro, setShowIntro] = useState(true);
  const [introStep, setIntroStep] = useState<0 | 1 | 2>(0);
  const [questionReady, setQuestionReady] = useState(false);
  const [catMood, setCatMood] = useState<CatMood>('curious');
  const [walkingDir, setWalkingDir] = useState<Direction | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    id: number;
    text: string;
    tone: 'good' | 'warn' | 'combo';
  } | null>(null);

  const finishedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

  const currentFork = getCurrentFork(game);

  // Auto-speak target word once flashcards appear at a fork (in 'both' or 'audio' mode)
  useEffect(() => {
    if (
      showIntro ||
      !questionReady ||
      game.status !== 'playing' ||
      game.phase !== 'answering'
    ) {
      return;
    }
    if (
      !currentFork ||
      game.questionMode === 'text' ||
      currentFork.target.itemType === 1
    ) {
      stopSpeech();
      return;
    }

    const timerId = window.setTimeout(() => {
      speakVocabulary(
        getPrimaryAnswer(currentFork.target),
        currentFork.target.language || 'en',
        currentFork.target.audio,
        soundEnabled
      );
    }, 180);

    return () => window.clearTimeout(timerId);
  }, [
    showIntro,
    questionReady,
    game.status,
    game.phase,
    game.currentForkIndex,
    game.questionMode,
    currentFork,
    soundEnabled,
  ]);

  // Trigger game result modal once won or lost
  useEffect(() => {
    if (finishedRef.current) return;
    if (game.status === 'won') {
      finishedRef.current = true;
      setCatMood('home');
      playWinSfx(soundEnabled);
      scheduleTimer(() => {
        onFinish(buildListenPickResult(game));
      }, 1700);
    } else if (game.status === 'lost') {
      finishedRef.current = true;
      setCatMood('oops');
      playPanicSfx(soundEnabled);
      scheduleTimer(() => {
        onFinish(buildListenPickResult(game));
      }, 950);
    }
  }, [game, soundEnabled, onFinish]);

  const showToast = (text: string, tone: 'good' | 'warn' | 'combo') => {
    const id = Date.now() + Math.random();
    setFeedbackBanner({ id, text, tone });
    scheduleTimer(() => {
      setFeedbackBanner((prev) => (prev?.id === id ? null : prev));
    }, 1500);
  };

  const handleStartGame = () => {
    finishedRef.current = false;
    setWalkingDir(null);
    setQuestionReady(false);
    setCatMood('curious');
    setFeedbackBanner(null);
    setGame(createListenPickState(lessonPack, wordCount, difficulty, questionMode));
    setShowIntro(false);
  };

  const handleSpeakCurrent = () => {
    if (!currentFork || currentFork.target.itemType === 1) return;
    speakVocabulary(
      getPrimaryAnswer(currentFork.target),
      currentFork.target.language || 'en',
      currentFork.target.audio,
      true
    );
  };

  const handlePickCard = (cardId: string) => {
    if (showIntro || !questionReady || walkingDir !== null) return;
    if (game.status !== 'playing' || game.phase !== 'answering') return;

    const result = selectFlashcard(game, cardId);
    if (result.outcome === 'ignored') return;

    setGame(result.state);

    if (result.outcome === 'correct') {
      setCatMood('happy');
      if (result.comboTriggered) {
        playComboSfx(soundEnabled);
      } else {
        playHitSfx(soundEnabled);
      }
      const dirLabel =
        result.guidedDirection === 'left' ? 'Rẽ Trái ⬅️' : 'Rẽ Phải ➡️';
      showToast(
        `${result.feedbackText} (+${result.scoreDelta}) • Hãy ${dirLabel}`,
        result.comboTriggered ? 'combo' : 'good'
      );
    } else {
      setCatMood('oops');
      playMissSfx(soundEnabled);
      showToast(
        result.lostNow
          ? 'Hết 3 mạng rồi! Mèo con bị lạc mất rồi 😿'
          : `Sai rồi! Còn ${result.state.lives} ❤️`,
        'warn'
      );
      if (!result.lostNow) {
        scheduleTimer(() => setCatMood('curious'), 700);
      }
    }
  };

  const handleChooseDirection = (direction: Direction) => {
    if (showIntro || walkingDir !== null) return;
    if (game.status !== 'playing' || game.phase !== 'guided') return;

    const outcome = confirmDirection(game, direction);
    if (outcome.wrongDirection) {
      playMissSfx(soundEnabled);
      const hintDir =
        currentFork?.correctDirection === 'left' ? 'Rẽ Trái ⬅️' : 'Rẽ Phải ➡️';
      showToast(`Biển chỉ dẫn bảo ${hintDir} đó bé!`, 'warn');
      return;
    }

    if (!outcome.moved) return;

    playThrowSfx(soundEnabled);
    setWalkingDir(direction);
    setCatMood(outcome.won ? 'home' : 'happy');

    scheduleTimer(() => {
      setWalkingDir(null);
      setGame(outcome.state);
      if (!outcome.won) {
        setQuestionReady(true);
        setCatMood('curious');
      }
    }, 460);
  };

  // Keyboard shortcuts: 1/2/3 to pick visible flashcard, ArrowLeft/ArrowRight when guided
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showIntro || walkingDir !== null || game.status !== 'playing') return;

      if (game.phase === 'answering' && !questionReady) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setQuestionReady(true);
        }
      } else if (game.phase === 'answering' && questionReady && currentFork) {
        if (e.key === '1' || e.key === '2' || e.key === '3') {
          const card = currentFork.cards[Number(e.key) - 1];
          if (card && !card.hidden) {
            handlePickCard(card.id);
          }
        } else if (e.key === 'r' || e.key === 'R') {
          handleSpeakCurrent();
        }
      } else if (game.phase === 'guided') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleChooseDirection('left');
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleChooseDirection('right');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const totalForks = game.forks.length;
  const currentStepDisplay = Math.min(game.currentForkIndex + 1, totalForks);
  const progressPercent =
    totalForks > 0 ? Math.round((game.clearedForks / totalForks) * 100) : 0;

  const showFlashcardsOverlay =
    currentFork !== null &&
    game.status === 'playing' &&
    game.phase === 'answering' &&
    questionReady;

  const showArrivalBubble =
    currentFork !== null &&
    game.status === 'playing' &&
    game.phase === 'answering' &&
    game.currentForkIndex === 0 &&
    !questionReady;

  if (showIntro) {
    return (
      <div className="lp-shell">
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
          </div>
          <div className="wd-hud-stats">
            <span className="hud-pill hud-progress">
              🐾 Số ngã ba: <strong>{wordCount}</strong>
            </span>
            <span className="hud-pill hud-hearts">❤️❤️❤️ 3 mạng</span>
          </div>
        </header>

        <section
          className="lp-setup-screen"
          aria-label="Cốt truyện, hướng dẫn và chọn chế độ chơi"
        >
          <div className="intro-card lp-intro-card lp-setup-card">
            {/* Step Progress Dots */}
            <div className="lp-story-dots" aria-label="Tiến trình cốt truyện">
              <span className={`lp-story-pill ${introStep === 0 ? 'active' : ''}`}>
                1. Cốt truyện
              </span>
              <span className={`lp-story-pill ${introStep === 1 ? 'active' : ''}`}>
                2. Ngã ba &amp; Luật chơi
              </span>
              <span className={`lp-story-pill ${introStep === 2 ? 'active' : ''}`}>
                3. Chọn kiểu câu hỏi
              </span>
            </div>

            {introStep === 0 && (
              <div className="lp-story-panel">
                <div className="lp-story-art-frame">
                  <img
                    src="/assets/kitty-lost-story.jpg"
                    alt="Chú mèo con mải đuổi bươm bướm bị lạc trong rừng"
                    className="lp-story-art"
                  />
                  <span className="lp-story-caption-badge">
                    🦋 Mải chơi trong rừng...
                  </span>
                </div>
                <div className="lp-story-copy">
                  <h2>Meow... Mèo Con Bị Đi Lạc Rồi!</h2>
                  <p>
                    Sáng nay, chú mèo con mải đuổi theo chú bươm bướm xinh đẹp nên
                    đi sâu vào khu rừng lạ. Xa xa kia là mái nhà ấm áp, nhưng
                    muốn về tới nơi mèo con phải băng qua{' '}
                    <strong>{wordCount} ngã ba</strong> đầy thử thách!
                  </p>
                </div>
              </div>
            )}

            {introStep === 1 && (
              <div className="lp-story-panel">
                <div className="lp-story-art-frame">
                  <img
                    src="/assets/kitty-crossroads-map.jpg"
                    alt="Ngã ba đường trong rừng với biển chỉ đường"
                    className="lp-story-art"
                  />
                  <div className="lp-story-mini-cat">
                    <CatMascot mood="curious" size={78} />
                  </div>
                  <span className="lp-story-caption-badge">
                    🪧 Tới ngã ba, hỏi đường về nhà!
                  </span>
                </div>
                <div className="lp-story-copy">
                  <h2>Vượt Qua Ngã Ba Như Thế Nào?</h2>
                  <div className="lp-guide-steps">
                    <div className="lp-guide-step">
                      <span className="lp-step-num">1</span>
                      <div>
                        <strong>Đến ngã ba</strong>
                        <p>Câu hỏi từ vựng &amp; 3 flashcard hình ảnh sẽ hiện ra.</p>
                      </div>
                    </div>
                    <div className="lp-guide-step">
                      <span className="lp-step-num">2</span>
                      <div>
                        <strong>Chọn đúng flashcard</strong>
                        <p>
                          Biển chỉ đường sẽ bật sáng hướng{' '}
                          <strong>Rẽ Trái / Rẽ Phải</strong>. Sai bị ẩn thẻ &amp;
                          mất 1 ❤️!
                        </p>
                      </div>
                    </div>
                    <div className="lp-guide-step">
                      <span className="lp-step-num">3</span>
                      <div>
                        <strong>Về tới nhà</strong>
                        <p>Qua hết {wordCount} ngã ba trước khi hết 3 ❤️ là thắng!</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {introStep === 2 && (
              <>
                <div className="lp-intro-top">
                  <CatMascot mood="curious" size={92} />
                  <div>
                    <span className="intro-badge">Minigame 2 • Lost Kitty</span>
                    <h2 className="lp-intro-title">Lost Kitty — Chọn Kiểu Câu Hỏi</h2>
                    <p className="lp-intro-desc">
                      Hãy chọn cách hiển thị câu hỏi ở mỗi ngã ba rồi cùng mèo con
                      lên đường nhé!
                    </p>
                  </div>
                </div>

                <div className="lp-mode-section">
                  <div className="lp-mode-grid">
                    {MODE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`lp-mode-card ${
                          questionMode === opt.id ? 'active' : ''
                        }`}
                        onClick={() => setQuestionMode(opt.id)}
                      >
                        <span className="lp-mode-icon">{opt.icon}</span>
                        <strong>{opt.label}</strong>
                        <small>{opt.desc}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="intro-footer">
              <div className="lp-footer-left">
                {introStep > 0 ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() =>
                      setIntroStep((prev) => (prev === 2 ? 1 : 0))
                    }
                  >
                    ← Quay lại
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={onExitToHub}
                  >
                    ← Về Hub
                  </button>
                )}
                {introStep < 2 && (
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => setIntroStep(2)}
                  >
                    Bỏ qua cốt truyện →
                  </button>
                )}
              </div>

              {introStep < 2 ? (
                <button
                  type="button"
                  className="btn-play"
                  onClick={() => setIntroStep((prev) => (prev === 0 ? 1 : 2))}
                >
                  Tiếp theo →
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-play intro-play-btn"
                  onClick={handleStartGame}
                >
                  Bắt đầu hành trình! 🐾
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="lp-shell">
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
              setIntroStep(2);
              setShowIntro(true);
            }}
            title="Cài đặt chế độ & Hướng dẫn"
          >
            ⚙ Chế độ / Luật chơi
          </button>
        </div>

        <div className="wd-hud-stats">
          <span className="hud-pill hud-hearts" title="Số mạng còn lại">
            {Array.from({ length: game.maxLives }).map((_, idx) => (
              <span
                key={idx}
                className={idx < game.lives ? 'heart-on' : 'heart-off'}
              >
                {idx < game.lives ? '❤️' : '🤍'}
              </span>
            ))}
          </span>
          {game.exactStreak >= 2 && (
            <span className="hud-pill hud-streak">
              🔥 Streak: <strong>{game.exactStreak}</strong>
            </span>
          )}
          <span className="hud-pill hud-progress">
            🐾 Ngã ba: <strong>{currentStepDisplay}</strong> / {totalForks}
          </span>
          <span className="hud-pill hud-score">
            ⭐ Điểm: <strong>{game.score}</strong>
          </span>
        </div>
      </header>

      {/* Journey Trail Progress Bar to Home */}
      <section className="lp-journey-bar" aria-label="Tiến trình về nhà">
        <span className="lp-journey-badge">🌲 Rừng lạc</span>
        <div className="lp-trail-track">
          <div
            className="lp-trail-fill"
            style={{ width: `${progressPercent}%` }}
          />
          <div className="lp-trail-dots">
            {game.forks.map((fork, idx) => (
              <span
                key={fork.index}
                className={`lp-trail-dot ${
                  idx < game.clearedForks
                    ? 'is-done'
                    : idx === game.currentForkIndex && game.status === 'playing'
                    ? 'is-current'
                    : ''
                }`}
                title={`Ngã ba ${idx + 1}`}
              />
            ))}
          </div>
        </div>
        <span className="lp-journey-badge lp-home-badge">🏠 Về nhà</span>
      </section>

      {/* Crossroads Illustrated Stage (with embedded Flashcard overlay when answering) */}
      <section
        className={`lp-stage ${showFlashcardsOverlay ? 'has-flashcards' : ''}`}
        aria-label="Ngã ba tìm đường về nhà"
      >
        {/* Background layer: Crossroads map (or Cozy Cottage Home when won!) + Signpost + Kitty */}
        <div className="lp-stage-backdrop">
          <img
            src={
              game.status === 'won'
                ? '/assets/kitty-home-cottage.jpg'
                : '/assets/kitty-crossroads-map.jpg'
            }
            alt={
              game.status === 'won'
                ? 'Ngôi nhà ấm áp của mèo con'
                : 'Ngã ba đường trong rừng'
            }
            className="lp-map-bg"
            draggable={false}
          />
          <div className="lp-map-scrim" aria-hidden="true" />

          {/* Signpost badge in middle of fork (hidden once kitty arrives home) */}
          {game.status !== 'won' && (
            <div
              className={`lp-signpost ${
                game.phase === 'guided' ? 'is-revealed' : ''
              }`}
            >
              <div className="lp-sign-board">
                {game.phase === 'guided' && currentFork ? (
                  currentFork.correctDirection === 'left' ? (
                    <span className="lp-sign-dir dir-left">⬅️ RẼ TRÁI</span>
                  ) : (
                    <span className="lp-sign-dir dir-right">RẼ PHẢI ➡️</span>
                  )
                ) : (
                  <span className="lp-sign-wait">Ngã ba #{currentStepDisplay}</span>
                )}
              </div>
            </div>
          )}

          {/* Lost / Reunited Kitty Character */}
          <div
            className={`lp-cat-actor ${
              walkingDir === 'left'
                ? 'walk-left'
                : walkingDir === 'right'
                ? 'walk-right'
                : ''
            } ${game.status === 'won' ? 'at-home' : ''}`}
          >
            <CatMascot mood={catMood} size={160} />
          </div>
        </div>

        {/* Home Victory Banner when kitty stands in front of house */}
        {game.status === 'won' && (
          <div className="lp-home-victory-banner" role="status">
            Meow! Mèo con đã đứng trước cửa nhà rồi! 🏠💕
          </div>
        )}

        {/* Arrival Story Bubble (only on very first fork until user clicks open) */}
        {showArrivalBubble && (
          <div className="lp-story-bubble" role="status">
            <p>
              Meow! Tới ngã ba đầu tiên rồi — trả lời đúng câu hỏi để tìm đường
              về nhà thôi!
            </p>
            <button
              type="button"
              className="lp-bubble-skip"
              onClick={() => setQuestionReady(true)}
            >
              Mở câu hỏi ngay →
            </button>
          </div>
        )}

        {/* Embedded Flashcards & Question Overlay (shown while answering, hidden once turn ends) */}
        {showFlashcardsOverlay && currentFork && (
            <div className="lp-flashcard-overlay">
              <div className="lp-prompt-bar">
                <div className="lp-prompt-main">
                  {game.questionMode !== 'text' &&
                    currentFork.target.itemType !== 1 && (
                      <button
                        type="button"
                        className="lp-speak-btn"
                        onClick={handleSpeakCurrent}
                        title="Nghe lại phát âm (phím R)"
                      >
                        🔊 {game.questionMode === 'audio' ? 'Nghe từ vựng' : 'Nghe'}
                      </button>
                    )}

                  {game.questionMode === 'audio' &&
                  currentFork.target.itemType !== 1 ? (
                    <div className="lp-audio-only-prompt">
                      <strong>Nghe từ và chọn đúng flashcard!</strong>
                      <span>Mỗi lần chọn sai mất 1 ❤️ và ẩn thẻ đó đi</span>
                    </div>
                  ) : (
                    <div className="lp-word-display">
                      <span className="lp-word-label">
                        {currentFork.target.itemType === 1
                          ? 'Chọn đáp án cho câu:'
                          : 'Tìm hình cho từ:'}
                      </span>
                      <strong className="lp-word-text">
                        {currentFork.target.itemType === 1
                          ? currentFork.target.word
                          : getPrimaryAnswer(currentFork.target)}
                      </strong>
                    </div>
                  )}

                  {game.questionMode === 'text' &&
                    currentFork.target.itemType !== 1 && (
                      <button
                        type="button"
                        className="btn-audio"
                        onClick={handleSpeakCurrent}
                        title="Nghe phát âm hỗ trợ"
                      >
                        🔊
                      </button>
                    )}
                </div>
              </div>

              <div className="lp-cards-grid">
                {currentFork.cards.map((card, idx) => {
                  if (card.hidden) {
                    return (
                      <div
                        key={card.id}
                        className="lp-flashcard is-hidden"
                        aria-hidden="true"
                      >
                        <span>❌ Đã ẩn</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={card.id}
                      type="button"
                      className="lp-flashcard"
                      disabled={walkingDir !== null}
                      onClick={() => handlePickCard(card.id)}
                    >
                      <span className="lp-card-hotkey">{idx + 1}</span>
                      <div className="lp-card-img-wrap">
                        {currentFork.target.itemType === 1 ? (
                          <div className="lp-card-answer-text">
                            {getPrimaryAnswer(card.item)}
                          </div>
                        ) : (
                          <img src={card.item.image} alt={`Lựa chọn ${idx + 1}`} />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        {/* Left & Right Path Direction Buttons & Guidance (unblurred view after correct pick) */}
        {game.status === 'playing' && game.phase === 'guided' && currentFork && (
          <>
            <div className="lp-direction-controls">
              <button
                type="button"
                className={`lp-dir-btn lp-dir-left ${
                  currentFork.correctDirection === 'left'
                    ? 'is-guided'
                    : 'is-muted'
                }`}
                onClick={() => handleChooseDirection('left')}
              >
                ⬅️ Rẽ Trái
              </button>
              <button
                type="button"
                className={`lp-dir-btn lp-dir-right ${
                  currentFork.correctDirection === 'right'
                    ? 'is-guided'
                    : 'is-muted'
                }`}
                onClick={() => handleChooseDirection('right')}
              >
                Rẽ Phải ➡️
              </button>
            </div>
            <div className="lp-guided-floating">
              Chính xác! Hãy bấm{' '}
              <strong>
                {currentFork.correctDirection === 'left'
                  ? '⬅️ Rẽ Trái'
                  : 'Rẽ Phải ➡️'}
              </strong>{' '}
              để mèo con đi tiếp!
            </div>
          </>
        )}

        {/* Floating Feedback Banner */}
        {feedbackBanner && (
          <div
            key={feedbackBanner.id}
            className={`lp-feedback-pill tone-${feedbackBanner.tone}`}
          >
            {feedbackBanner.text}
          </div>
        )}
      </section>
    </div>
  );
};
