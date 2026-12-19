import React, { useRef, useState } from 'react';
import { generateSampleCsv } from '../core/csv/converter';
import { loadFilesToLessonPack } from '../core/csv/browserLoader';
import { SproutMascot } from '../core/mascot/SproutMascot';
import { DIFFICULTIES } from '../core/types/difficulty';
import { DifficultyId, LessonPack } from '../core/types/lesson';
import { MINIGAME_REGISTRY } from '../minigames/registry';

interface HubScreenProps {
  lessonPack: LessonPack;
  wordCount: number;
  difficultyId: DifficultyId;
  soundEnabled: boolean;
  onUpdateLessonPack: (pack: LessonPack, revokeFn: () => void) => void;
  onResetDefaultPack: () => void;
  onChangeWordCount: (count: number) => void;
  onChangeDifficulty: (id: DifficultyId) => void;
  onToggleSound: () => void;
  onStartMinigame: (minigameId: string) => void;
}

export const HubScreen: React.FC<HubScreenProps> = ({
  lessonPack,
  wordCount,
  difficultyId,
  soundEnabled,
  onUpdateLessonPack,
  onResetDefaultPack,
  onChangeWordCount,
  onChangeDifficulty,
  onToggleSound,
  onStartMinigame,
}) => {
  const csvInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [loadStatus, setLoadStatus] = useState<string | null>(null);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const { lessonPack: nextPack, revokeUrls } =
      await loadFilesToLessonPack(files);
    if (nextPack.items.length > 0) {
      onUpdateLessonPack(nextPack, revokeUrls);
      setLoadStatus(
        `Đã nạp "${nextPack.title}" (${nextPack.items.length} từ vựng).`
      );
    } else {
      revokeUrls();
      setLoadStatus(nextPack.warnings[0] ?? 'Không đọc được bài học từ CSV.');
    }
    e.target.value = '';
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob(['\uFEFF' + generateSampleCsv()], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lesson-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxWords = Math.max(1, lessonPack.items.length);
  const effectiveWordCount = Math.min(wordCount, maxWords);

  return (
    <div className="hub-container">
      {/* Hero Banner with Signature Mascot */}
      <header className="hub-hero">
        <div className="hero-mascot">
          <SproutMascot mood="happy" size={115} />
        </div>
        <div className="hero-text">
          <span className="hero-badge">SproutWord • Language Learning Hub</span>
          <h1>Học Ngoại Ngữ Qua Minigame</h1>
          <p>
            Giáo viên nạp 1 bộ bài học CSV duy nhất — học sinh luyện từ vựng,
            chính tả và phát âm qua nhiều minigame sinh động.
          </p>
        </div>
      </header>

      <div className="hub-grid">
        {/* Left Column: Teacher CSV Pipeline & Session Settings */}
        <section className="hub-panel">
          <h2>1. Bộ từ vựng buổi học (CSV + Ảnh)</h2>

          <div className="lesson-summary-box">
            <div>
              <div className="lesson-title">{lessonPack.title}</div>
              <div className="lesson-meta">
                Tổng số từ: <strong>{lessonPack.items.length}</strong> • Ngôn
                ngữ chính: <strong>{lessonPack.language.toUpperCase()}</strong>
              </div>
            </div>
            {lessonPack.source !== 'builtin' && (
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  onResetDefaultPack();
                  setLoadStatus('Đã quay về bộ từ vựng mẫu mặc định.');
                }}
              >
                Dùng lại bộ mẫu
              </button>
            )}
          </div>

          {/* Hidden inputs for Way C (CSV file) & Way A (Folder with CSV + images) */}
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={handleFilesSelected}
          />
          <input
            ref={folderInputRef}
            type="file"
            // @ts-expect-error webkitdirectory is supported in Chromium/Firefox/Edge
            webkitdirectory=""
            directory=""
            multiple
            hidden
            onChange={handleFilesSelected}
          />

          <div className="csv-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => csvInputRef.current?.click()}
            >
              📄 Chọn file CSV
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => folderInputRef.current?.click()}
            >
              📁 Chọn thư mục (CSV + Ảnh)
            </button>
            <button
              type="button"
              className="btn-link"
              onClick={handleDownloadSampleCsv}
            >
              ⬇ Tải CSV mẫu
            </button>
          </div>

          <p className="helper-note">
            Hỗ trợ tên file ảnh trong thư mục (<code>apple.png</code>) hoặc
            link URL ảnh trực tiếp (<code>https://...</code>) trong cột{' '}
            <code>image</code>.
          </p>

          {loadStatus && <div className="status-toast">{loadStatus}</div>}

          {lessonPack.warnings.length > 0 && (
            <div className="warning-box">
              <strong>Lưu ý khi chuyển đổi CSV:</strong>
              <ul>
                {lessonPack.warnings.slice(0, 4).map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            className="btn-link"
            onClick={() => setShowPreview((p) => !p)}
          >
            {showPreview
              ? '▲ Ẩn danh sách từ vựng'
              : `▼ Xem trước ${lessonPack.items.length} từ đã nạp`}
          </button>

          {showPreview && (
            <div className="vocab-preview-grid">
              {lessonPack.items.map((item) => (
                <div key={item.id} className="vocab-chip">
                  <img src={item.image} alt={item.word} />
                  <div>
                    <strong>{item.word}</strong>
                    {item.hint && <small>{item.hint}</small>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <hr className="panel-divider" />

          <h2>2. Cấu hình ván chơi</h2>
          <div className="setting-row">
            <label htmlFor="word-count-range">
              Số từ random cho ván này:{' '}
              <strong>
                {effectiveWordCount} / {maxWords} từ
              </strong>
            </label>
            <div className="count-controls">
              <input
                id="word-count-range"
                type="range"
                min={1}
                max={maxWords}
                value={effectiveWordCount}
                onChange={(e) => onChangeWordCount(Number(e.target.value))}
              />
              <div className="quick-counts">
                {[5, 10, 15, maxWords]
                  .filter((v, i, arr) => v <= maxWords && arr.indexOf(v) === i)
                  .map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`chip-btn ${
                        effectiveWordCount === preset ? 'active' : ''
                      }`}
                      onClick={() => onChangeWordCount(preset)}
                    >
                      {preset === maxWords ? `Tất cả (${preset})` : preset}
                    </button>
                  ))}
              </div>
            </div>
          </div>

          <div className="setting-row">
            <span className="setting-label">Mức độ chơi:</span>
            <div className="difficulty-pills">
              {(Object.keys(DIFFICULTIES) as DifficultyId[]).map((id) => {
                const cfg = DIFFICULTIES[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className={`chip-btn ${difficultyId === id ? 'active' : ''}`}
                    onClick={() => onChangeDifficulty(id)}
                    title={cfg.description}
                  >
                    {cfg.label} ({cfg.phaseMaxZombies.join('→')})
                  </button>
                );
              })}
            </div>
            <p className="helper-note">{DIFFICULTIES[difficultyId].description}</p>
          </div>

          <div className="setting-row inline-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={onToggleSound}
              />
              <span>Tự động đọc phát âm từ (Audio / TTS) khi bắn trúng</span>
            </label>
          </div>
        </section>

        {/* Right Column: Minigames Hub Selection */}
        <section className="hub-panel">
          <h2>3. Chọn Minigame</h2>
          <div className="minigame-list">
            {MINIGAME_REGISTRY.map((mg) => (
              <div
                key={mg.id}
                className={`minigame-card ${
                  mg.available ? 'is-available' : 'is-upcoming'
                }`}
              >
                <div className="minigame-card-top">
                  <h3>{mg.title}</h3>
                  <span
                    className={`mg-badge ${
                      mg.available ? 'badge-live' : 'badge-soon'
                    }`}
                  >
                    {mg.badge}
                  </span>
                </div>
                <p>{mg.subtitle}</p>
                {mg.available ? (
                  <button
                    type="button"
                    className="btn-play"
                    onClick={() => onStartMinigame(mg.id)}
                  >
                    Chơi ngay ({effectiveWordCount} từ) ▶
                  </button>
                ) : (
                  <button type="button" className="btn-disabled" disabled>
                    Đang lên kế hoạch phát triển
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="rules-quickref">
            <h3>📖 Luật nhanh Word Defense</h3>
            <ul>
              <li>Click chuột vào zombie để chọn/đổi mục tiêu.</li>
              <li>
                Gõ đúng 100%: hạ zombie (chạy lùi về sau) &amp; các zombie khác
                dừng lại.
              </li>
              <li>
                Từ ≥ 4 chữ cái gõ gần đúng: lần 1 trừ 50% máu, lần 2 còn 1 chút
                máu và zombie nhấp nháy.
              </li>
              <li>
                Bắn trượt hoặc gần đúng: mọi zombie tiến lên 1 ô. Tới vạch ⚠️ là
                cây chạy vô nhà!
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};
