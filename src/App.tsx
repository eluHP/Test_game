import React, { useEffect, useRef, useState } from 'react';
import { stopSpeech } from './core/audio/tts';
import { SAMPLE_LESSON_PACK } from './core/data/sampleLesson';
import { DIFFICULTIES } from './core/types/difficulty';
import { GameSessionResult, LessonPack } from './core/types/lesson';
import { HubScreen } from './hub/HubScreen';
import { ResultModal } from './hub/ResultModal';
import { ListenPickGame } from './minigames/listen-pick/ListenPickGame';
import { MysteryTilesGame } from './minigames/mystery-tiles/MysteryTilesGame';
import { SillyCatchGame } from './minigames/silly-catch/SillyCatchGame';
import { WordDefenseGame } from './minigames/word-defense/WordDefenseGame';
import { WordRaceGame } from './minigames/word-race/WordRaceGame';

export const App: React.FC = () => {
  const [lessonPack, setLessonPack] = useState<LessonPack>(SAMPLE_LESSON_PACK);
  const [wordCount, setWordCount] = useState<number>(10);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeMinigameId, setActiveMinigameId] = useState<string | null>(null);
  const [sessionKey, setSessionKey] = useState<number>(1);
  const [lastResult, setLastResult] = useState<GameSessionResult | null>(null);

  const revokePreviousUrlsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const handleUpdateLessonPack = (pack: LessonPack, revokeFn: () => void) => {
    revokePreviousUrlsRef.current?.();
    revokePreviousUrlsRef.current = revokeFn;
    setLessonPack(pack);
    setWordCount((prev) => Math.min(prev, Math.max(1, pack.items.length)));
  };

  const handleResetDefaultPack = () => {
    revokePreviousUrlsRef.current?.();
    revokePreviousUrlsRef.current = null;
    setLessonPack(SAMPLE_LESSON_PACK);
    setWordCount(Math.min(10, SAMPLE_LESSON_PACK.items.length));
  };

  const handleStartMinigame = (minigameId: string) => {
    stopSpeech();
    setLastResult(null);
    setSessionKey((k) => k + 1);
    setActiveMinigameId(minigameId);
  };

  const handleReplay = () => {
    stopSpeech();
    setLastResult(null);
    setSessionKey((k) => k + 1);
  };

  const handleBackToHub = () => {
    stopSpeech();
    setLastResult(null);
    setActiveMinigameId(null);
  };

  return (
    <main className="app-root">
      {activeMinigameId === 'word-defense' ? (
        <WordDefenseGame
          key={sessionKey}
          lessonPack={lessonPack}
          wordCount={Math.min(wordCount, lessonPack.items.length)}
          difficulty={DIFFICULTIES.easy}
          soundEnabled={soundEnabled}
          onFinish={setLastResult}
          onExitToHub={handleBackToHub}
        />
      ) : activeMinigameId === 'listen-pick' ? (
        <ListenPickGame
          key={sessionKey}
          lessonPack={lessonPack}
          wordCount={Math.min(wordCount, lessonPack.items.length)}
          difficulty={DIFFICULTIES.easy}
          soundEnabled={soundEnabled}
          onFinish={setLastResult}
          onExitToHub={handleBackToHub}
        />
      ) : activeMinigameId === 'mystery-tiles' ? (
        <MysteryTilesGame
          key={sessionKey}
          lessonPack={lessonPack}
          wordCount={Math.min(wordCount, lessonPack.items.length)}
          difficulty={DIFFICULTIES.easy}
          soundEnabled={soundEnabled}
          onFinish={setLastResult}
          onExitToHub={handleBackToHub}
        />
      ) : activeMinigameId === 'silly-catch' ? (
        <SillyCatchGame
          key={sessionKey}
          lessonPack={lessonPack}
          wordCount={Math.min(wordCount, lessonPack.items.length)}
          difficulty={DIFFICULTIES.easy}
          soundEnabled={soundEnabled}
          onFinish={setLastResult}
          onExitToHub={handleBackToHub}
        />
      ) : activeMinigameId === 'word-race' ? (
        <WordRaceGame
          key={sessionKey}
          lessonPack={lessonPack}
          wordCount={Math.min(wordCount, lessonPack.items.length)}
          difficulty={DIFFICULTIES.easy}
          soundEnabled={soundEnabled}
          onFinish={setLastResult}
          onExitToHub={handleBackToHub}
        />
      ) : (
        <HubScreen
          lessonPack={lessonPack}
          wordCount={wordCount}
          soundEnabled={soundEnabled}
          onUpdateLessonPack={handleUpdateLessonPack}
          onResetDefaultPack={handleResetDefaultPack}
          onChangeWordCount={setWordCount}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onStartMinigame={handleStartMinigame}
        />
      )}

      {lastResult && (
        <ResultModal
          result={lastResult}
          onReplay={handleReplay}
          onBackToHub={handleBackToHub}
        />
      )}
    </main>
  );
};

export default App;
