import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  playHitSfx,
  playMissSfx,
  playWinSfx,
} from '../../core/audio/sfx';
import { speakVocabulary, stopSpeech } from '../../core/audio/tts';
import { getPrimaryAnswer } from '../../core/matching/wordMatcher';
import { MinigameProps } from '../../core/types/lesson';
import { CatMascot } from '../listen-pick/CatMascot';
import {
  advanceWordRaceTurn,
  buildWordRaceResult,
  createWordRaceState,
  submitWordRaceAnswer,
  TeamIndex,
  WordRaceMode,
  WordRaceState,
} from './engine';

const TRACK_W = 600;
const TRACK_H = 440;

interface TrackPoint {
  x: number;
  y: number;
}

/**
 * Smooth meandering left-to-right winding curve inside 600x440 meadow.
 * Keeps both horses facing right while giving generous step spacing.
 */
function sampleWindingTrack(samples = 240): {
  points: TrackPoint[];
  cumLengths: number[];
  totalLength: number;
} {
  const waypoints: TrackPoint[] = [
    { x: 64, y: 342 },
    { x: 120, y: 230 },
    { x: 178, y: 128 },
    { x: 235, y: 232 },
    { x: 292, y: 340 },
    { x: 350, y: 230 },
    { x: 408, y: 128 },
    { x: 468, y: 205 },
    { x: 512, y: 215 },
  ];

  // Catmull-Rom spline interpolation for a smooth winding ribbon
  const points: TrackPoint[] = [];
  const segCount = waypoints.length - 1;
  const stepsPerSeg = Math.max(8, Math.floor(samples / segCount));

  for (let i = 0; i < segCount; i++) {
    const p0 = waypoints[Math.max(0, i - 1)];
    const p1 = waypoints[i];
    const p2 = waypoints[i + 1];
    const p3 = waypoints[Math.min(waypoints.length - 1, i + 2)];

    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      points.push({ x, y });
    }
  }
  points.push(waypoints[waypoints.length - 1]);

  const cumLengths = [0];
  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    totalLength += Math.hypot(dx, dy);
    cumLengths.push(totalLength);
  }

  return { points, cumLengths, totalLength };
}

function getPointAtProgress(
  sampled: ReturnType<typeof sampleWindingTrack>,
  ratio: number
): TrackPoint {
  const clamped = Math.max(0, Math.min(1, ratio));
  const targetLen = clamped * sampled.totalLength;
  const { points, cumLengths } = sampled;

  for (let i = 1; i < cumLengths.length; i++) {
    if (cumLengths[i] >= targetLen) {
      const prevLen = cumLengths[i - 1];
      const segLen = cumLengths[i] - prevLen || 1;
      const localT = (targetLen - prevLen) / segLen;
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * localT,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * localT,
      };
    }
  }
  return points[points.length - 1];
}

export const WordRaceGame: React.FC<MinigameProps> = ({
  lessonPack,
  wordCount,
  soundEnabled,
  onFinish,
  onExitToHub,
}) => {
  const [showSetup, setShowSetup] = useState(true);
  const [team1Name, setTeam1Name] = useState('Đội 1');
  const [team2Name, setTeam2Name] = useState('Đội 2');
  const [startingTeam, setStartingTeam] = useState<TeamIndex>(0);
  const [goalSteps, setGoalSteps] = useState<number>(5);
  const [mode, setMode] = useState<WordRaceMode>('flashcard');

  const [game, setGame] = useState<WordRaceState>(() =>
    createWordRaceState(lessonPack, wordCount, {
      team1Name: 'Đội 1',
      team2Name: 'Đội 2',
      startingTeam: 0,
      goalSteps: 5,
      mode: 'flashcard',
    })
  );
  const [inputText, setInputText] = useState('');
  const [feedback, setFeedback] = useState<{
    id: number;
    text: string;
    tone: 'exact' | 'miss';
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const finishedRef = useRef(false);
  const turnTimerRef = useRef<number | null>(null);

  const trackCurve = useMemo(() => sampleWindingTrack(), []);
  const trackPathD = useMemo(
    () =>
      trackCurve.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' '),
    [trackCurve]
  );

  // Focus typing box whenever a new turn starts
  useEffect(() => {
    if (!showSetup && game.status === 'playing' && !game.roundResolved) {
      inputRef.current?.focus();
    }
  }, [showSetup, game.status, game.turnCount, game.roundResolved]);

  // Auto-speak ONLY in audio mode when a new turn begins
  useEffect(() => {
    if (
      showSetup ||
      game.status !== 'playing' ||
      game.roundResolved ||
      game.mode !== 'audio' ||
      !game.currentItem
    ) {
      return;
    }

    if (game.currentItem.itemType === 1) {
      stopSpeech();
      return;
    }

    speakVocabulary(
      getPrimaryAnswer(game.currentItem),
      game.currentItem.language || 'en',
      game.currentItem.audio,
      soundEnabled
    );
  }, [
    showSetup,
    game.status,
    game.turnCount,
    game.roundResolved,
    game.mode,
    game.currentItem,
    soundEnabled,
  ]);

  useEffect(() => {
    return () => {
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
    };
  }, []);

  // Trigger final result when one horse reaches the finish line
  useEffect(() => {
    if (finishedRef.current || game.status !== 'won') return;
    finishedRef.current = true;
    playWinSfx(soundEnabled);
    const timer = window.setTimeout(() => {
      onFinish(buildWordRaceResult(game));
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [game, soundEnabled, onFinish]);

  const handleStartRace = (e: React.FormEvent) => {
    e.preventDefault();
    finishedRef.current = false;
    if (turnTimerRef.current !== null) {
      window.clearTimeout(turnTimerRef.current);
      turnTimerRef.current = null;
    }
    const cleanSteps = Math.max(2, Math.min(30, Number(goalSteps) || 5));
    setGoalSteps(cleanSteps);
    setInputText('');
    setFeedback(null);
    setGame(
      createWordRaceState(lessonPack, wordCount, {
        team1Name,
        team2Name,
        startingTeam,
        goalSteps: cleanSteps,
        mode,
      })
    );
    setShowSetup(false);
  };

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (showSetup || game.status !== 'playing' || game.roundResolved) return;
    if (!inputText.trim()) {
      inputRef.current?.focus();
      return;
    }

    const current = game.currentItem;
    const outcome = submitWordRaceAnswer(game, inputText);
    setGame(outcome.state);
    setInputText('');

    const fbId = Date.now();
    setFeedback({
      id: fbId,
      text: outcome.feedbackText,
      tone: outcome.isCorrect ? 'exact' : 'miss',
    });

    if (outcome.isCorrect) {
      playHitSfx(soundEnabled);
    } else {
      playMissSfx(soundEnabled);
    }

    if (current && current.itemType !== 1) {
      speakVocabulary(
        getPrimaryAnswer(current),
        current.language || 'en',
        current.audio,
        soundEnabled
      );
    }

    if (outcome.state.status === 'playing') {
      const delay = outcome.isCorrect ? 1100 : 1750;
      turnTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        setGame((prev) => advanceWordRaceTurn(prev));
      }, delay);
    }
  };

  const handleReplayAudio = () => {
    if (!game.currentItem || game.currentItem.itemType === 1) return;
    speakVocabulary(
      getPrimaryAnswer(game.currentItem),
      game.currentItem.language || 'en',
      game.currentItem.audio,
      true
    );
    inputRef.current?.focus();
  };

  const team1 = game.teams[0];
  const team2 = game.teams[1];
  const activeTeamObj = game.teams[game.activeTeam];
  const kittyMood =
    game.status === 'won'
      ? 'home'
      : game.roundResolved
      ? game.lastTurnCorrect
        ? 'happy'
        : 'oops'
      : 'curious';

  const stepPoints = useMemo(
    () =>
      Array.from({ length: game.goalSteps + 1 }, (_, step) => ({
        step,
        ...getPointAtProgress(trackCurve, step / game.goalSteps),
      })),
    [trackCurve, game.goalSteps]
  );

  const horse1Pos = getPointAtProgress(
    trackCurve,
    team1.position / game.goalSteps
  );
  const horse2Pos = getPointAtProgress(
    trackCurve,
    team2.position / game.goalSteps
  );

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
            ← Về Hub
          </button>
          <span className="hud-pill">📚 {lessonPack.title}</span>
          {!showSetup && (
            <button
              type="button"
              className="btn-secondary btn-help"
              onClick={() => setShowSetup(true)}
            >
              ⚙ Thiết lập lại
            </button>
          )}
        </div>
        <div className="wd-hud-stats">
          <span className="hud-pill wr-pill-team1">
            🐎 {team1.name}: <strong>{team1.position}</strong>/{game.goalSteps}
          </span>
          <span className="hud-pill wr-pill-team2">
            🐎 {team2.name}: <strong>{team2.position}</strong>/{game.goalSteps}
          </span>
          <span className="hud-pill">
            {game.mode === 'audio' ? '🎧 Chế độ Nghe' : '🃏 Flashcard'}
          </span>
        </div>
      </header>

      {/* 16:9 Stage: Left = Winding Race Track, Right = Flashcard / Audio Question */}
      <section className="wr-stage" aria-label="Đường đua Word Race">
        <div className="wr-split-layout">
          {/* Left Side: Lush Meadow + Winding Race Track + Cute Ponies + Cat Referee */}
          <div className="wr-track-panel">
            <img
              src="/assets/word-race-meadow.jpg"
              alt="Đồng cỏ đường đua"
              className="wr-meadow-bg"
              draggable={false}
            />

            {/* Winding SVG Dirt Ribbon + Numbered Stepping Stones */}
            <svg
              className="wr-curve-svg"
              viewBox={`0 0 ${TRACK_W} ${TRACK_H}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {/* Outer wooden border */}
              <path
                d={trackPathD}
                fill="none"
                stroke="#78350f"
                strokeWidth="52"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Warm sandy track */}
              <path
                d={trackPathD}
                fill="none"
                stroke="#e9b872"
                strokeWidth="42"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Center dashed divider */}
              <path
                d={trackPathD}
                fill="none"
                stroke="#fef3c7"
                strokeWidth="3"
                strokeDasharray="10 10"
                strokeLinecap="round"
              />

              {/* Stepping Stones */}
              {stepPoints.map(({ step, x, y }) => {
                const isStart = step === 0;
                const isFinish = step === game.goalSteps;
                return (
                  <g key={step} transform={`translate(${x}, ${y})`}>
                    <circle
                      r={isFinish ? 17 : 13}
                      fill={
                        isFinish
                          ? '#facc15'
                          : isStart
                          ? '#22c55e'
                          : '#ffffff'
                      }
                      stroke={isFinish ? '#854d0e' : '#78350f'}
                      strokeWidth="2.5"
                    />
                    <text
                      y="4"
                      textAnchor="middle"
                      fontSize={isStart ? '8.5' : '11'}
                      fontWeight="900"
                      fill={isStart ? '#ffffff' : '#1e293b'}
                    >
                      {isStart ? 'GO' : isFinish ? '🏁' : step}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Pony 1 (Red) */}
            <div
              className={`wr-pony-marker is-pony1 ${
                !showSetup && game.activeTeam === 0 && game.status === 'playing'
                  ? 'is-active-pony'
                  : ''
              }`}
              style={{
                left: `${(horse1Pos.x / TRACK_W) * 100}%`,
                top: `${(horse1Pos.y / TRACK_H) * 100}%`,
              }}
              title={team1.name}
            >
              <img
                src="/assets/horse-red.png"
                alt={team1.name}
                className="wr-pony-img"
                draggable={false}
              />
            </div>

            {/* Pony 2 (Blue) */}
            <div
              className={`wr-pony-marker is-pony2 ${
                !showSetup && game.activeTeam === 1 && game.status === 'playing'
                  ? 'is-active-pony'
                  : ''
              }`}
              style={{
                left: `${(horse2Pos.x / TRACK_W) * 100}%`,
                top: `${(horse2Pos.y / TRACK_H) * 100}%`,
              }}
              title={team2.name}
            >
              <img
                src="/assets/horse-blue.png"
                alt={team2.name}
                className="wr-pony-img"
                draggable={false}
              />
            </div>

            {/* Cat Referee waving checkered flag right beside finish */}
            <div className="wr-cat-referee">
              <span className="wr-waving-flag" aria-hidden="true">
                🏁
              </span>
              <CatMascot mood={kittyMood} size={74} />
            </div>
          </div>

          {/* Right Side: Concise Turn Label + Flashcard / Audio Panel */}
          <div className="wr-question-panel">
            {!showSetup && game.currentItem && (
              <>
                <div
                  className={`wr-turn-banner ${
                    game.activeTeam === 0 ? 'is-team1' : 'is-team2'
                  }`}
                >
                  Lượt của: <strong>{activeTeamObj.name}</strong>
                </div>

                <div className="wr-card-stage">
                  {game.mode === 'audio' &&
                  !game.roundResolved &&
                  game.currentItem.itemType !== 1 ? (
                    <div className="wr-audio-mystery">
                      <div className="wr-audio-wave">🎧</div>
                      <div className="wr-audio-prompt">
                        Nghe và gõ đúng từ tiếng Anh!
                      </div>
                      <button
                        type="button"
                        className="btn-audio"
                        onClick={handleReplayAudio}
                      >
                        🔊 Nghe lại
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`wr-flashcard-box ${
                        game.roundResolved
                          ? game.lastTurnCorrect
                            ? 'is-correct'
                            : 'is-wrong'
                          : ''
                      }`}
                    >
                      <img
                        src={game.currentItem.image}
                        alt="Flashcard"
                        className="wr-flashcard-img"
                        draggable={false}
                      />
                      {game.roundResolved && (
                        <div className="wr-revealed-word">
                          {getPrimaryAnswer(game.currentItem)}
                        </div>
                      )}
                    </div>
                  )}

                  {feedback && (
                    <div
                      key={feedback.id}
                      className={`wr-feedback-toast tone-${feedback.tone}`}
                    >
                      {feedback.text}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Teacher Pre-Race Setup Overlay */}
        {showSetup && (
          <div className="intro-overlay" role="dialog" aria-modal="true">
            <form className="wr-setup-card" onSubmit={handleStartRace}>
              <h2>🏁 Thiết lập cuộc đua Word Race</h2>
              <p className="wr-setup-sub">
                2 đội thi đấu công bằng theo lượt — trả lời đúng tiến +1 bước,
                sai đứng im!
              </p>

              <div className="wr-setup-grid">
                <div className="wr-setup-field">
                  <label htmlFor="wr-t1">Tên Đội 1 (Ngựa Đỏ)</label>
                  <input
                    id="wr-t1"
                    type="text"
                    value={team1Name}
                    onChange={(e) => setTeam1Name(e.target.value)}
                    placeholder="Đội 1"
                    maxLength={24}
                  />
                </div>

                <div className="wr-setup-field">
                  <label htmlFor="wr-t2">Tên Đội 2 (Ngựa Xanh)</label>
                  <input
                    id="wr-t2"
                    type="text"
                    value={team2Name}
                    onChange={(e) => setTeam2Name(e.target.value)}
                    placeholder="Đội 2"
                    maxLength={24}
                  />
                </div>
              </div>

              <div className="wr-setup-row">
                <span className="wr-setup-label">Đội đi trước:</span>
                <div className="wr-chip-group">
                  <button
                    type="button"
                    className={`chip-btn ${startingTeam === 0 ? 'active' : ''}`}
                    onClick={() => setStartingTeam(0)}
                  >
                    🐎 {team1Name.trim() || 'Đội 1'} đi trước
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${startingTeam === 1 ? 'active' : ''}`}
                    onClick={() => setStartingTeam(1)}
                  >
                    🐎 {team2Name.trim() || 'Đội 2'} đi trước
                  </button>
                </div>
              </div>

              <div className="wr-setup-row">
                <span className="wr-setup-label">Số bước về đích:</span>
                <div className="wr-steps-picker">
                  <div className="wr-chip-group">
                    {[5, 8, 10].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className={`chip-btn ${
                          goalSteps === preset ? 'active' : ''
                        }`}
                        onClick={() => setGoalSteps(preset)}
                      >
                        {preset} bước
                      </button>
                    ))}
                  </div>
                  <label className="wr-custom-steps">
                    Tùy chỉnh:
                    <input
                      type="number"
                      min={2}
                      max={30}
                      value={goalSteps}
                      onChange={(e) => setGoalSteps(Number(e.target.value))}
                    />
                  </label>
                </div>
              </div>

              <div className="wr-setup-row">
                <span className="wr-setup-label">Chế độ câu hỏi:</span>
                <div className="wr-chip-group">
                  <button
                    type="button"
                    className={`chip-btn ${
                      mode === 'flashcard' ? 'active' : ''
                    }`}
                    onClick={() => setMode('flashcard')}
                  >
                    🃏 Flashcard (Nhìn ảnh)
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${mode === 'audio' ? 'active' : ''}`}
                    onClick={() => setMode('audio')}
                  >
                    🎧 Nghe (Ẩn ảnh, gửi xong mới hiện)
                  </button>
                </div>
              </div>

              <div className="wr-setup-actions">
                <button type="submit" className="btn-play intro-start-btn">
                  Bắt đầu đua! 🏁
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* Bottom Word Input Bar */}
      <footer className="mt-controls">
        <form className="word-input-form" onSubmit={handleSubmitGuess}>
          <input
            ref={inputRef}
            type="text"
            className="word-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              showSetup
                ? 'Thiết lập đội ở trên để bắt đầu...'
                : `${activeTeamObj.name} nhập đáp án rồi nhấn Enter...`
            }
            disabled={showSetup || game.status !== 'playing' || game.roundResolved}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button
            type="submit"
            className="btn-fire"
            disabled={showSetup || game.status !== 'playing' || game.roundResolved}
          >
            Gửi đáp án! 🐎
          </button>
        </form>
      </footer>
    </div>
  );
};
