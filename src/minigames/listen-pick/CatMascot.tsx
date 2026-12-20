import React from 'react';

export type CatMood = 'curious' | 'happy' | 'oops' | 'home';

interface CatMascotProps {
  mood?: CatMood;
  size?: number;
}

const MOOD_BADGE: Record<CatMood, string | null> = {
  curious: '❓',
  happy: '✨',
  oops: '😿',
  home: '🏠',
};

export const CatMascot: React.FC<CatMascotProps> = ({
  mood = 'curious',
  size = 104,
}) => {
  const badge = MOOD_BADGE[mood];

  return (
    <div
      className={`cat-mascot cat-mood-${mood}`}
      style={{ width: size, height: size }}
      aria-label="Chú mèo con dễ thương"
    >
      <img
        src="/assets/cute-lost-cat.png"
        alt="Chú mèo con"
        className="cat-mascot-img"
        draggable={false}
      />
      {badge && (
        <span className={`cat-mood-badge badge-${mood}`} aria-hidden="true">
          {badge}
        </span>
      )}
    </div>
  );
};
