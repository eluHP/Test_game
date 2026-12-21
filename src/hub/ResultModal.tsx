import React from 'react';
import { speakVocabulary } from '../core/audio/tts';
import { CatMascot } from '../minigames/listen-pick/CatMascot';
import { SproutMascot } from '../core/mascot/SproutMascot';
import { GameSessionResult } from '../core/types/lesson';

interface ResultModalProps {
  result: GameSessionResult;
  onReplay: () => void;
  onBackToHub: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  result,
  onReplay,
  onBackToHub,
}) => {
  const isKittyGame = result.minigameId === 'listen-pick';
  const isTilesGame = result.minigameId === 'mystery-tiles';
  const isSillyCatchGame = result.minigameId === 'silly-catch';
  const isWordRaceGame = result.minigameId === 'word-race';

  const heading = result.customHeading
    ? result.customHeading
    : isSillyCatchGame
    ? 'Tổng kết'
    : isKittyGame
    ? result.won
      ? 'Mèo con đã về tới nhà! 🏠🐱'
      : 'Mèo con bị đi lạc mất rồi! 😿'
    : isTilesGame
    ? result.won
      ? 'Đoán hình siêu đỉnh! 🧩🎉'
      : 'Hoàn thành lượt lật ô! 🧩'
    : result.won
    ? 'Chiến thắng tuyệt vời! 🎉'
    : 'Cây chạy vô nhà mất rồi! 🚪💨';

  const subtitle = result.customSubtitle
    ? result.customSubtitle
    : isSillyCatchGame
    ? 'Kết quả lượt chơi Silly Catch (Yes / No) của bé.'
    : isKittyGame
    ? result.won
      ? 'Tuyệt vời! Bé đã giúp chú mèo vượt qua mọi ngã ba an toàn!'
      : 'Hết 3 mạng rồi, thử lại lần nữa để dẫn mèo về nhà nhé!'
    : isTilesGame
    ? 'Bé đã khám phá hết các bức ảnh bí ẩn trong bộ từ vựng!'
    : result.won
    ? 'Bé đã bảo vệ khu vườn và hoàn thành toàn bộ từ vựng!'
    : 'Đừng lo, thử lại lần nữa để ghi điểm cao hơn nhé!';

  return (
    <div className="result-backdrop" role="dialog" aria-modal="true">
      <div className="result-card">
        <div className="result-header">
          {isKittyGame || isWordRaceGame ? (
            <CatMascot mood={result.won ? 'home' : 'oops'} size={96} />
          ) : isSillyCatchGame ? (
            <CatMascot mood={result.won ? 'happy' : 'oops'} size={96} />
          ) : (
            <SproutMascot mood={result.won ? 'happy' : 'oops'} size={96} />
          )}
          <div>
            <h2>{heading}</h2>
            <p className="result-sub">{subtitle}</p>
          </div>
        </div>

        <div className="result-stats">
          {result.customStats ? (
            result.customStats.map((stat, idx) => (
              <div key={idx} className="stat-box">
                <span className="stat-num">{stat.value}</span>
                <span className="stat-label">{stat.label}</span>
              </div>
            ))
          ) : (
            <>
              <div className="stat-box">
                <span className="stat-num">{result.score}</span>
                <span className="stat-label">Tổng điểm</span>
              </div>
              <div className="stat-box">
                <span className="stat-num">
                  {result.clearedWords}/{result.totalTargetWords}
                </span>
                <span className="stat-label">
                  {isKittyGame
                    ? 'Ngã ba đã qua'
                    : isSillyCatchGame
                    ? 'Câu đã đúng'
                    : isTilesGame
                    ? 'Ảnh đã đoán'
                    : 'Từ đã hạ'}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-num">{result.exactHits}</span>
                <span className="stat-label">
                  {isKittyGame || isSillyCatchGame ? 'Chọn đúng' : 'Đoán đúng'}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-num">
                  {isKittyGame || isSillyCatchGame ? result.misses : result.nearHits}
                </span>
                <span className="stat-label">
                  {isKittyGame || isSillyCatchGame ? 'Chọn sai' : 'Gần đúng'}
                </span>
              </div>
            </>
          )}
        </div>

        {result.mistypedWords.length > 0 && (
          <div className="review-box">
            <h3>📝 Từ cần ôn lại cùng bé</h3>
            <ul className="review-list">
              {result.mistypedWords.map((item) => (
                <li key={item.word} className="review-item-row">
                  <div>
                    <strong>{item.word}</strong>
                    {item.hint && <span> ({item.hint})</span>}
                    <span className="review-counts">
                      {isKittyGame || isSillyCatchGame || isWordRaceGame
                        ? ` — trả lời sai: ${item.missCount}`
                        : ` — gần đúng: ${item.nearCount}, trượt: ${item.missCount}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-audio-sm"
                    onClick={() =>
                      speakVocabulary(
                        item.word,
                        item.language || 'en',
                        item.audio,
                        true
                      )
                    }
                    title={`Nghe từ ${item.word}`}
                  >
                    🔊 Listen
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="result-actions">
          <button type="button" className="btn-secondary" onClick={onBackToHub}>
            Về Minigame Hub
          </button>
          <button type="button" className="btn-primary" onClick={onReplay}>
            Chơi lại ván mới 🔄
          </button>
        </div>
      </div>
    </div>
  );
};
