import React from 'react';

export type MascotMood =
  | 'idle'
  | 'shooting'
  | 'happy'
  | 'encourage'
  | 'oops'
  | 'panic';

interface SproutMascotProps {
  mood?: MascotMood;
  size?: number;
  className?: string;
}

/**
 * Signature Mascot: Cây Bắp Cải tri thức (Cabbage-pult phong cách PvZ đeo kính).
 */
export const SproutMascot: React.FC<SproutMascotProps> = ({
  mood = 'idle',
  size = 110,
  className = '',
}) => {
  return (
    <div
      className={`cabbage-mascot sprout-mood-${mood} ${className}`}
      style={{ width: size, height: size }}
      aria-label="Cây Bắp Cải Mascot"
    >
      <img
        src="/assets/cabbage-plant.png"
        alt="Cây Bắp Cải đeo kính"
        className="cabbage-mascot-img"
        draggable={false}
      />
    </div>
  );
};
