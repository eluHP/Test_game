import React, { useEffect, useRef, useState } from 'react';
import {
  playHitSfx,
  playMissSfx,
  playNearSfx,
  playWinSfx,
} from '../../core/audio/sfx';
import { speakVocabulary } from '../../core/audio/tts';
import { getPrimaryAnswer } from '../../core/matching/wordMatcher';
import { MascotMood, SproutMascot } from '../../core/mascot/SproutMascot';
import { MinigameProps } from '../../core/types/lesson';
import {
  advanceToNextCard,
  buildLetterHint,
  buildMysteryTilesResult,
  calculateTileScore,
  createMysteryTilesState,
  getCurrentTileItem,
  isMysteryTileEligible,
  MysteryTilesState,
  revealNextTiles,
  skipCurrentCard,
  submitTileGuess,
  TOTAL_TILES,
} from './engine';

const TILE_REVEAL_INTERVAL_MS = 500;

export const MysteryTilesGame: React.FC<MinigameProps> = ({
  lessonPack,
  wordCount,
  difficulty,
  soundEnabled,
  onFinish,
  onExitToHub,
}) => {
  const [game, setGame] = useState<MysteryTilesState>(() =>
    createMysteryTilesState(lessonPack, wordCount, difficulty)
  );
  const [showIntro, setShowIntro] = useState(true);
  const [inputText, setInputText] = useState('');
  const [mood, setMood] = useState<MascotMood>('idle');
  const [feedback, setFeedback] = useState<{
    id: number;
    text: string;
    tone: 'exact' | 'near' | 'miss';
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const finishedRef = useRef(false);

  const currentItem = getCurrentTileItem(game);
  const eligibleCount = lessonPack.items.filter(isMysteryTileEligible).length;

  // Focus input when entering game or advancing to next card
  useEffect(() => {
    if (!showIntro && game.status === 'playing' && !game.roundCleared) {
      inputRef.current?.focus();
    }
  }, [showIntro, game.status, game.currentIndex, game.roundCleared]);

  // Periodically uncover 1 of the 64 tiles while guessing
  useEffect(() => {
    if (
      showIntro ||
      game.status !== 'playing' ||
      game.roundCleared ||
      game.revealedCount >= TOTAL_TILES
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setGame((prev) => revealNextTiles(prev, 1));
    }, TILE_REVEAL_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [showIntro, game.status, game.roundCleared, game.revealedCount]);

  // Trigger final result modal when all cards finished
  useEffect(() => {
    if (finishedRef.current || game.items.length === 0) return;
    if (game.status === 'won' || game.status === 'lost') {
      finishedRef.current = true;
      setMood('happy');
      playWinSfx(soundEnabled);
      const t = window.setTimeout(() => {
        onFinish(buildMysteryTilesResult(game));
      }, 650);
      return () => window.clearTimeout(t);
    }
  }, [game, soundEnabled, onFinish]);

  const showToast = (text: string, tone: 'exact' | 'near' | 'miss') => {
    const id = Date.now() + Math.random();
    setFeedback({ id, text, tone });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.id === id ? null : prev));
    }, 1300);
  };

  const handleStart = () => {
    finishedRef.current = false;
    setInputText('');
    setFeedback(null);
    setMood('idle');
    setGame(createMysteryTilesState(lessonPack, wordCount, difficulty));
    setShowIntro(false);
  };

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showIntro || game.status !== 'playing' || game.roundCleared) return;
    if (!inputText.trim()) {
      inputRef.current?.focus();
      return;
    }

    const outcome = submitTileGuess(game, inputText);
    setGame(outcome.state);
    setInputText('');

    if (outcome.matchStatus === 'exact') {
      setMood('happy');
      playHitSfx(soundEnabled);
      showToast(
        `${outcome.feedbackText} (+${outcome.scoreDelta}đ)`,
        'exact'
      );
      if (currentItem && currentItem.itemType !== 1) {
        speakVocabulary(
          getPrimaryAnswer(currentItem),
          currentItem.language || 'en',
          currentItem.audio,
          soundEnabled
        );
      }

      window.setTimeout(() => {
        setMood('idle');
        setGame((prev) => advanceToNextCard(prev));
      }, 1150);
    } else if (outcome.matchStatus === 'near') {
      setMood('encourage');
      playNearSfx(soundEnabled);
      showToast(outcome.feedbackText, 'near');
      window.setTimeout(() => setMood('idle'), 700);
      inputRef.current?.focus();
    } else {
      setMood('oops');
      playMissSfx(soundEnabled);
      showToast(outcome.feedbackText, 'miss');
      window.setTimeout(() => setMood('idle'), 700);
      inputRef.current?.focus();
    }
  };

  const handleSkip = () => {
    if (game.status !== 'playing' || game.roundCleared) return;
    setInputText('');
    setFeedback(null);
    setMood('idle');
    setGame((prev) => skipCurrentCard(prev));
  };

  const handleListenHint = () => {
    if (!currentItem || currentItem.itemType === 1) return;
    speakVocabulary(
      getPrimaryAnswer(currentItem),
      currentItem.language || 'en',
      currentItem.audio,
      true
    );
    inputRef.current?.focus();
  };

  if (showIntro) {
    return (
      <div className="mt-shell">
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
              🧩 Số thẻ: <strong>{Math.min(wordCount, eligibleCount)}</strong>
            </span>
            <span className="hud-pill hud-score">64 ô bí ẩn</span>
          </div>
        </header>

        <section className="lp-setup-screen" aria-label="Hướng dẫn Mystery Tiles">
          <div className="intro-card lp-intro-card lp-setup-card">
            <div className="lp-intro-top">
              <SproutMascot mood="happy" size={92} />
              <div>
                <span className="intro-badge">Minigame 3 • Mystery Tiles</span>
                <h2 className="lp-intro-title">Mystery Tiles — Lật Ô Đoán Chữ</h2>
                <p className="lp-intro-desc">
                  Bức ảnh flashcard bị che kín bởi <strong>64 ô vuông (8×8)</strong>.
                  Các ô sẽ tự động mở dần theo thời gian — hãy gõ đáp án thật
                  nhanh để giành điểm cao nhất!
                </p>
              </div>
            </div>

            <div className="lp-guide-steps">
              <div className="lp-guide-step">
                <span className="lp-step-num">1</span>
                <div>
                  <strong>Quan sát 64 ô mở dần</strong>
                  <p>Cứ mỗi 0.5 giây, 1 ô che ảnh biến mất để hé lộ hình bên dưới.</p>
                </div>
              </div>
              <div className="lp-guide-step">
                <span className="lp-step-num">2</span>
                <div>
                  <strong>Đoán nhanh = điểm cao</strong>
                  <p>
                    Tối đa <strong>300đ/từ</strong>, mỗi ô mở ra trừ <strong>5đ</strong> — đoán
                    càng sớm điểm càng cao!
                  </p>
                </div>
              </div>
              <div className="lp-guide-step">
                <span className="lp-step-num">3</span>
                <div>
                  <strong>Mở hết 64 ô → hiện gợi ý</strong>
                  <p>
                    Nếu mở hết 64 ô vẫn chưa đoán được, game sẽ hiện gợi ý 1–2
                    chữ cái đầu!
                  </p>
                </div>
              </div>
            </div>

            {eligibleCount === 0 && (
              <p className="mt-empty-warning" role="alert" style={{ color: '#b91c1c', fontWeight: 700, marginTop: 10 }}>
                ⚠️ Bộ từ vựng hiện tại chưa có mục Vocab (type = 0) kèm ảnh hợp lệ.
                Mystery Tiles chỉ sử dụng từ vựng có hình ảnh!
              </p>
            )}

            <div className="intro-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={onExitToHub}
              >
                ← Về Hub
              </button>
              <button
                type="button"
                className="btn-play intro-play-btn"
                onClick={handleStart}
                disabled={eligibleCount === 0}
              >
                Bắt đầu lật ô! 🧩
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const remainingCovered = Math.max(0, TOTAL_TILES - game.revealedCount);
  const potentialPoints = calculateTileScore(game.revealedCount);
  const currentDisplayIndex = Math.min(game.currentIndex + 1, game.items.length);

  return (
    <div className="mt-shell">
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
            onClick={() => setShowIntro(true)}
            title="Xem hướng dẫn"
          >
            ? Luật chơi
          </button>
        </div>

        <div className="wd-hud-stats">
          <span className="hud-pill hud-progress">
            🧩 Thẻ: <strong>{currentDisplayIndex}</strong> / {game.items.length}
          </span>
          <span className="hud-pill">
            🟦 Ô còn che: <strong>{remainingCovered}</strong> / {TOTAL_TILES}
          </span>
          <span className="hud-pill hud-score">
            ⭐ Điểm: <strong>{game.score}</strong>
          </span>
        </div>
      </header>

      {/* Main 16:9 Stage with Sunny Daisy Meadow & Wooden Mosaic Frame */}
      <section className="mt-stage" aria-label="Sân chơi lật ô đoán hình">
        <img
          src="/assets/mystery-tiles-bg.jpg"
          alt="Đồng cỏ hoa cúc nắng ấm"
          className="mt-stage-bg"
          draggable={false}
        />
        <div className="mt-stage-scrim" aria-hidden="true" />

        <div className="mt-stage-grid">
          {/* Left: Wooden Storybook Frame with 64 Colorful Pastel Mosaic Tiles */}
          <div className="mt-board-column">
            <div className="mt-wood-bezel">
              <div
                key={`card-${game.currentIndex}-${currentItem?.id ?? 'none'}`}
                className={`mt-picture-frame ${
                  game.roundCleared ? 'is-cleared' : ''
                }`}
              >
                {currentItem && (
                  <img
                    src={currentItem.image}
                    alt={game.roundCleared ? currentItem.word : 'Flashcard bí ẩn'}
                    className={`mt-secret-img ${
                      game.revealedCount === 0 && !game.roundCleared
                        ? 'is-hidden-initial'
                        : ''
                    }`}
                    draggable={false}
                  />
                )}

                {/* 8x8 = 64 Seamless Flat Cover Pieces */}
                <div className="mt-tiles-overlay" aria-hidden="true">
                  {game.coveredTiles.map((isCovered, idx) => (
                    <div
                      key={idx}
                      className={`mt-tile ${
                        isCovered ? 'is-covered' : 'is-revealed'
                      }`}
                    />
                  ))}
                </div>

                {game.roundCleared && currentItem && (
                  <div className="mt-cleared-badge">
                    ✨ {getPrimaryAnswer(currentItem)} ✨
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Bonus Meter, Mascot & Letter Hint */}
          <div className="mt-info-column">
            <div className="mt-mascot-card">
              <SproutMascot mood={mood} size={86} />
              <div>
                <div className="mt-potential-label">Đoán trúng ngay lúc này:</div>
                <div className="mt-potential-score">+{potentialPoints} điểm ⚡</div>
                <div className="mt-tile-progress-track">
                  <div
                    className="mt-tile-progress-fill"
                    style={{
                      width: `${Math.round((remainingCovered / TOTAL_TILES) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {feedback && (
              <div
                key={feedback.id}
                className={`mt-feedback-box tone-${feedback.tone}`}
                role="status"
              >
                {feedback.text}
              </div>
            )}

            {game.hintUnlocked && !game.roundCleared && currentItem ? (
              <div className="mt-hint-box" role="status">
                <div className="mt-hint-title">
                  💡 Đã mở hết 64 ô! Gợi ý chữ cái cho bé:
                </div>
                <div className="mt-hint-letters">
                  {buildLetterHint(getPrimaryAnswer(currentItem))}
                </div>
                <div className="mt-hint-actions">
                  {currentItem.itemType !== 1 && (
                    <button
                      type="button"
                      className="btn-audio"
                      onClick={handleListenHint}
                    >
                      🔊 Nghe phát âm
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleSkip}
                  >
                    Bỏ qua từ này →
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-waiting-tip">
                <strong>Mẹo nhỏ:</strong> Đoán ngay khi mới mở vài ô để nhận điểm
                tốc độ tối đa! Nếu mở hết 64 ô vẫn chưa ra, gợi ý chữ cái sẽ tự
                xuất hiện.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Guess Input Bar */}
      <section className="mt-controls">
        <form className="word-input-form" onSubmit={handleGuessSubmit}>
          <input
            ref={inputRef}
            type="text"
            className="word-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Nhập từ vựng của bức ảnh (nhấn Enter để đoán)..."
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={game.status !== 'playing' || game.roundCleared}
          />
          <button
            type="submit"
            className="btn-fire"
            disabled={game.status !== 'playing' || game.roundCleared}
          >
            Đoán! 🔍
          </button>
        </form>
      </section>
    </div>
  );
};
