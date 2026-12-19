import React from 'react';
import { ActiveZombie } from './engine';

interface ZombieSpriteProps {
  zombie: ActiveZombie;
  selected: boolean;
  retreating?: boolean;
  onClick?: () => void;
}

export const ZombieSprite: React.FC<ZombieSpriteProps> = ({
  zombie,
  selected,
  retreating = false,
  onClick,
}) => {
  const hpColor =
    zombie.hp > 50 ? '#22c55e' : zombie.hp > 15 ? '#f59e0b' : '#ef4444';
  const isNearDanger = zombie.col <= 1 && !retreating;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`zombie-unit ${selected ? 'is-selected' : ''} ${
        zombie.blinking ? 'is-blinking' : ''
      } ${retreating ? 'is-retreating' : ''}`}
      title="Click to target & listen (or press Tab / ↑ ↓)"
    >
      {isNearDanger && (
        <span className="zombie-danger-badge" aria-live="polite">
          Watch out! ⚠️
        </span>
      )}

      {/* Object card on zombie's head (no Vietnamese text hint) */}
      <div className="zombie-head-item">
        <img
          src={zombie.item.image}
          alt="vocabulary object"
          className="zombie-item-img"
          draggable={false}
        />
      </div>

      {/* HP bar */}
      <div className="zombie-hp-track" aria-label={`HP ${zombie.hp}%`}>
        <div
          className="zombie-hp-fill"
          style={{ width: `${zombie.hp}%`, backgroundColor: hpColor }}
        />
      </div>

      {/* Classic Basic Browncoat Zombie Sprite */}
      <img
        src="/assets/basic-zombie.png"
        alt="Basic Zombie"
        className="zombie-sprite-img"
        draggable={false}
      />

      {selected && !retreating && (
        <span className="target-reticle" aria-hidden="true">
          🎯
        </span>
      )}
    </button>
  );
};
