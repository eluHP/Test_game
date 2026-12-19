import React from 'react';
import { speakVocabulary } from '../core/audio/tts';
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
  return (
    <div className="result-backdrop" role="dialog" aria-modal="true">
      <div className="result-card">
        <div className="result-header">
          <SproutMascot mood={result.won ? 'happy' : 'oops'} size={96} />
          <div>
            <h2>
              {result.won
                ? 'Chiến thắng tuyệt vời! 🎉'
                : 'Cây chạy vô nhà mất rồi! 🚪💨'}
            </h2>
            <p className="result-sub">
              {result.won
                ? 'Bé đã bảo vệ khu vườn và hoàn thành toàn bộ từ vựng!'
                : 'Đừng lo, thử lại lần nữa để ghi điểm cao hơn nhé!'}
            </p>
          </div>
        </div>

        <div className="result-stats">
          <div className="stat-box">
            <span className="stat-num">{result.score}</span>
            <span className="stat-label">Tổng điểm</span>
          </div>
          <div className="stat-box">
            <span className="stat-num">
              {result.clearedWords}/{result.totalTargetWords}
            </span>
            <span className="stat-label">Từ đã hạ</span>
          </div>
          <div className="stat-box">
            <span className="stat-num">{result.exactHits}</span>
            <span className="stat-label">Bắn trúng 100%</span>
          </div>
          <div className="stat-box">
            <span className="stat-num">{result.nearHits}</span>
            <span className="stat-label">Gần đúng</span>
          </div>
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
                      {' '}
                      — gần đúng: {item.nearCount}, trượt: {item.missCount}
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
