import React, { useEffect, useRef, useState } from 'react';
import { generateSampleCsv } from '../core/csv/converter';
import { loadFilesToLessonPack } from '../core/csv/browserLoader';
import { SproutMascot } from '../core/mascot/SproutMascot';
import { LessonPack } from '../core/types/lesson';
import { CatMascot } from '../minigames/listen-pick/CatMascot';
import { MINIGAME_REGISTRY } from '../minigames/registry';

interface HubScreenProps {
  lessonPack: LessonPack;
  wordCount: number;
  soundEnabled: boolean;
  onUpdateLessonPack: (pack: LessonPack, revokeFn: () => void) => void;
  onResetDefaultPack: () => void;
  onChangeWordCount: (count: number) => void;
  onToggleSound: () => void;
  onStartMinigame: (minigameId: string) => void;
}

interface MinigameVisualMeta {
  coverImage: string;
  skillTag: string;
  accent: 'green' | 'amber' | 'blue' | 'rose' | 'teal';
}

const MINIGAME_VISUALS: Record<string, MinigameVisualMeta> = {
  'word-defense': {
    coverImage: '/assets/pvz-yard-map.jpg',
    skillTag: '⌨️ Gõ từ & Chính tả',
    accent: 'green',
  },
  'listen-pick': {
    coverImage: '/assets/kitty-lost-story.jpg',
    skillTag: '🎧🃏 Nghe & Flashcard',
    accent: 'amber',
  },
  'mystery-tiles': {
    coverImage: '/assets/mystery-tiles-cover.jpg',
    skillTag: '🧩🔍 Lật ô đoán từ',
    accent: 'blue',
  },
  'silly-catch': {
    coverImage: '/assets/silly-catch-cover.svg',
    skillTag: '⚡✅ Phản xạ Yes / No',
    accent: 'rose',
  },
  'word-race': {
    coverImage: '/assets/word-race-meadow.jpg',
    skillTag: '🐎🏁 Đối kháng 2 đội',
    accent: 'teal',
  },
};

export const HubScreen: React.FC<HubScreenProps> = ({
  lessonPack,
  wordCount,
  soundEnabled,
  onUpdateLessonPack,
  onResetDefaultPack,
  onChangeWordCount,
  onToggleSound,
  onStartMinigame,
}) => {
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [loadStatus, setLoadStatus] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(() => {
    if (typeof window === 'undefined') return 3;
    if (window.innerWidth < 640) return 1;
    if (window.innerWidth < 960) return 2;
    return 3;
  });
  const [carouselIndex, setCarouselIndex] = useState(0);

  const maxStartIndex = Math.max(0, MINIGAME_REGISTRY.length - visibleCount);

  useEffect(() => {
    const updateCount = () => {
      const next =
        window.innerWidth < 640 ? 1 : window.innerWidth < 960 ? 2 : 3;
      setVisibleCount(next);
      setCarouselIndex((prev) =>
        Math.min(prev, Math.max(0, MINIGAME_REGISTRY.length - next))
      );
    };
    window.addEventListener('resize', updateCount);
    return () => window.removeEventListener('resize', updateCount);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') {
        setCarouselIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        setCarouselIndex((i) => Math.min(maxStartIndex, i + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [maxStartIndex]);

  const processCsvFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;

    const { lessonPack: nextPack, revokeUrls } =
      await loadFilesToLessonPack(files);
    if (nextPack.items.length > 0) {
      onUpdateLessonPack(nextPack, revokeUrls);
      setLoadStatus({
        text: `Đã nạp "${nextPack.title}" (${nextPack.items.length} mục).`,
      });
    } else {
      revokeUrls();
      setLoadStatus({
        text: nextPack.warnings[0] ?? 'Không đọc được bài học từ CSV.',
        isError: true,
      });
    }
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await processCsvFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDropCsv = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processCsvFiles(e.dataTransfer.files);
    }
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
      {/* Hero Header with Both Mascots & Quick Status */}
      <header className="hub-hero">
        <div className="hero-left">
          <div className="hero-mascots-pair" aria-hidden="true">
            <SproutMascot mood="happy" size={88} />
            <CatMascot mood="happy" size={80} />
          </div>
          <div className="hero-text">
            <span className="hero-badge">SproutWord • Language Learning Hub</span>
            <h1>Học Ngoại Ngữ Qua Minigame</h1>
            <p>
              Nạp 1 bộ từ vựng CSV dùng chung — luyện từ vựng, chính tả và nghe
              hiểu qua các trò chơi sinh động.
            </p>
          </div>
        </div>

        <div className="hero-summary-pills">
          <div className="hero-stat-pill">
            <span>📚 Bộ từ</span>
            <strong>{lessonPack.items.length} từ ({lessonPack.language.toUpperCase()})</strong>
          </div>
          <div className="hero-stat-pill">
            <span>🎯 Mỗi ván</span>
            <strong>{effectiveWordCount} từ</strong>
          </div>
          <button
            type="button"
            className={`hero-sound-pill ${soundEnabled ? 'is-on' : 'is-off'}`}
            onClick={onToggleSound}
            title="Bật/tắt tự động đọc phát âm"
          >
            {soundEnabled ? '🔊 Âm thanh: Bật' : '🔇 Âm thanh: Tắt'}
          </button>
        </div>
      </header>

      {/* Section 1: Single-Row Minigame Carousel with Left / Right Controls */}
      <section className="hub-games-section" aria-label="Chọn Minigame">
        <div className="hub-section-head">
          <h2>🎮 Chọn Minigame để chơi ngay</h2>
          <span className="hub-section-sub">
            Dùng chung bộ <strong>{lessonPack.title}</strong> • {effectiveWordCount} từ mỗi ván
          </span>
        </div>

        <div className="hub-carousel-shell">
          <button
            type="button"
            className="carousel-nav-btn"
            onClick={() => setCarouselIndex((i) => Math.max(0, i - 1))}
            disabled={carouselIndex === 0}
            aria-label="Game trước"
            title="Qua trái (←)"
          >
            ◀
          </button>

          <div className="carousel-viewport">
            <div
              className="carousel-track"
              style={
                {
                  '--visible-count': visibleCount,
                  transform: `translateX(calc(-100% * ${carouselIndex} / ${visibleCount}))`,
                } as React.CSSProperties
              }
            >
              {MINIGAME_REGISTRY.map((mg) => {
                const visual = MINIGAME_VISUALS[mg.id];
                return (
                  <div key={mg.id} className="carousel-slide">
                    <article
                      className={`minigame-card-v2 ${
                        mg.available ? 'is-available' : 'is-upcoming'
                      } accent-${visual?.accent ?? 'green'}`}
                    >
                      <div className="mg-cover-wrap">
                        {visual && (
                          <img
                            src={visual.coverImage}
                            alt={mg.title}
                            className="mg-cover-img"
                            draggable={false}
                          />
                        )}
                        <div className="mg-cover-overlay" />
                        <div className="mg-cover-badges">
                          <span className="mg-skill-tag">
                            {visual?.skillTag ?? '🎯 Minigame'}
                          </span>
                          <span
                            className={`mg-badge ${
                              mg.available ? 'badge-live' : 'badge-soon'
                            }`}
                          >
                            {mg.badge}
                          </span>
                        </div>
                        <div className="mg-cover-mascot">
                          {mg.id === 'listen-pick' ||
                          mg.id === 'silly-catch' ||
                          mg.id === 'word-race' ? (
                            <CatMascot
                              mood={mg.id === 'word-race' ? 'home' : 'curious'}
                              size={76}
                            />
                          ) : (
                            <SproutMascot mood="happy" size={72} />
                          )}
                        </div>
                      </div>

                      <div className="mg-card-body">
                        <h3>{mg.title}</h3>
                        <p>{mg.subtitle}</p>
                        {mg.available ? (
                          <button
                            type="button"
                            className={`btn-play mg-play-btn accent-${visual?.accent ?? 'green'}`}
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
                    </article>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            className="carousel-nav-btn"
            onClick={() =>
              setCarouselIndex((i) => Math.min(maxStartIndex, i + 1))
            }
            disabled={carouselIndex >= maxStartIndex}
            aria-label="Game tiếp theo"
            title="Qua phải (→)"
          >
            ▶
          </button>
        </div>

        <div className="carousel-footer">
          <div className="carousel-dots" role="tablist" aria-label="Trang minigame">
            {Array.from({ length: maxStartIndex + 1 }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`carousel-dot ${
                  idx === carouselIndex ? 'active' : ''
                }`}
                onClick={() => setCarouselIndex(idx)}
                aria-label={`Xem nhóm game ${idx + 1}`}
              />
            ))}
          </div>
          <span className="carousel-counter">
            Hiển thị {carouselIndex + 1}–
            {Math.min(carouselIndex + visibleCount, MINIGAME_REGISTRY.length)}{' '}
            / {MINIGAME_REGISTRY.length} minigame
          </span>
        </div>
      </section>

      {/* Section 2: Teacher CSV Pipeline & Session Config */}
      <div className="hub-grid">
        {/* Left Panel: Single-CSV Lesson Pack Loader */}
        <section className="hub-panel">
          <div className="panel-title-row">
            <h2>📂 1. Bộ từ vựng buổi học (1 File CSV)</h2>
            {lessonPack.source !== 'builtin' && (
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  onResetDefaultPack();
                  setLoadStatus({
                    text: 'Đã quay về bộ từ vựng mẫu mặc định.',
                  });
                }}
              >
                ↺ Dùng lại bộ mẫu
              </button>
            )}
          </div>

          <div className="lesson-summary-box">
            <div>
              <div className="lesson-title">{lessonPack.title}</div>
              <div className="lesson-meta">
                Tổng số mục: <strong>{lessonPack.items.length}</strong> (
                {lessonPack.items.filter((i) => i.itemType === 0).length} vocab •{' '}
                {lessonPack.items.filter((i) => i.itemType === 1).length} phrase)
                • Ngôn ngữ: <strong>{lessonPack.language.toUpperCase()}</strong>
              </div>
            </div>
            <span className="lesson-source-tag">
              {lessonPack.source === 'builtin' ? 'Bộ mẫu sẵn' : 'CSV tùy chỉnh'}
            </span>
          </div>

          {/* Single CSV file input */}
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={handleFilesSelected}
          />

          <div
            className={`csv-dropzone-box ${isDragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDropCsv}
          >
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
                className="btn-link"
                onClick={handleDownloadSampleCsv}
              >
                ⬇ Tải CSV mẫu
              </button>
            </div>
            <p className="helper-note">
              <strong>Bắt buộc:</strong> <code>word</code>,{' '}
              <code>language</code>, <code>accepted_answers</code> (cách nhau{' '}
              <code>|</code>), <code>type</code> (<code>0</code> = vocab hiện
              ảnh, <code>1</code> = phrase hiện chữ). <strong>Tùy chọn:</strong>{' '}
              <code>image</code> (link URL, để trống sẽ lấy <code>word</code>{' '}
              thay thế), <code>hint</code>. Hỗ trợ kéo-thả &amp; dấu{' '}
              <code>,</code> hoặc <code>;</code>.
            </p>
          </div>

          {loadStatus && (
            <div
              className={`status-toast ${
                loadStatus.isError ? 'is-error' : ''
              }`}
            >
              {loadStatus.text}
            </div>
          )}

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
            className="btn-preview-toggle"
            onClick={() => setShowPreview((p) => !p)}
          >
            {showPreview
              ? '▲ Ẩn danh sách từ vựng'
              : `▼ Xem trước ${lessonPack.items.length} mục đã nạp`}
          </button>

          {showPreview && (
            <div className="vocab-preview-grid">
              {lessonPack.items.map((item) => (
                <div key={item.id} className="vocab-chip">
                  <img src={item.image} alt={item.word} />
                  <div>
                    <strong>{item.word}</strong>
                    <small>
                      [{item.itemType === 1 ? 'Phrase' : 'Vocab'}] →{' '}
                      {item.acceptedAnswers[0]}
                    </small>
                    {item.hint && <small>{item.hint}</small>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Panel: Session Config & Quick Rules */}
        <section className="hub-panel">
          <h2>⚙️ 2. Cấu hình ván chơi</h2>

          <div className="setting-card">
            <div className="setting-row-head">
              <label htmlFor="word-count-range">Số từ random cho ván này</label>
              <span className="count-badge">
                {effectiveWordCount} / {maxWords} từ
              </span>
            </div>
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
                      {preset === maxWords ? `Tất cả (${preset})` : `${preset} từ`}
                    </button>
                  ))}
              </div>
            </div>
          </div>

          <div className="setting-card setting-sound-card">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={onToggleSound}
              />
              <div>
                <strong>Tự động đọc phát âm từ (Audio / TTS) trong game</strong>
                <small>Phát âm tiếng Anh/ngoại ngữ tự động khi chuyển câu hoặc chọn mục tiêu</small>
              </div>
            </label>
          </div>

          <div className="rules-quickref">
            <h3>📖 Luật chơi nhanh</h3>
            <div className="rules-cards-mini">
              <div className="rule-mini-item">
                <strong>🥬 Word Defense</strong>
                <p>
                  Click zombie để chọn mục tiêu, gõ đúng 100% để hạ zombie (gần
                  đúng/trượt zombie tiến 1 ô).
                </p>
              </div>
              <div className="rule-mini-item">
                <strong>🐱 Lost Kitty</strong>
                <p>
                  Tại mỗi ngã ba, nghe/đọc từ và chọn đúng 1 trong 3 flashcard để
                  nhận chỉ dẫn rẽ Trái/Phải về nhà (sai ẩn thẻ &amp; mất 1 ❤️).
                </p>
              </div>
              <div className="rule-mini-item">
                <strong>🧩 Mystery Tiles</strong>
                <p>
                  64 ô che ảnh mở dần theo thời gian: đoán càng nhanh điểm càng
                  cao; mở hết ô sẽ hiện gợi ý chữ cái.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
