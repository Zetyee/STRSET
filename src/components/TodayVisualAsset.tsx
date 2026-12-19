import React from 'react';
import workoutDumbbellLight from '../assets/images/workout_dumbbell_light_1797655531471_transparent.png';
import workoutDumbbellDark from '../assets/images/workout_dumbbell_dark_1797655531361_transparent.png';
import hydrationDropletLight from '../assets/images/hydration_droplet_light_1797655532582_transparent.png';
import hydrationDropletDark from '../assets/images/hydration_droplet_dark_1797655532947_transparent.png';
import nutritionShakerLight from '../assets/images/nutrition_shaker_light_1797655531735_transparent.png';
import nutritionShakerDark from '../assets/images/nutrition_shaker_dark_1797655532714_transparent.png';

export type TodayVisualVariant = 'dumbbell' | 'hydration' | 'nutrition';

interface TodayVisualAssetProps {
  variant: TodayVisualVariant;
  className?: string;
  alt?: string;
}

const ASSET_MAP: Record<TodayVisualVariant, { light: string; dark: string; defaultAlt: string }> = {
  dumbbell: {
    light: workoutDumbbellLight,
    dark: workoutDumbbellDark,
    defaultAlt: '',
  },
  hydration: {
    light: hydrationDropletLight,
    dark: hydrationDropletDark,
    defaultAlt: '',
  },
  nutrition: {
    light: nutritionShakerLight,
    dark: nutritionShakerDark,
    defaultAlt: '',
  },
};

export const TodayVisualAsset: React.FC<TodayVisualAssetProps> = ({
  variant,
  className = '',
  alt,
}) => {
  const asset = ASSET_MAP[variant];
  const resolvedAlt = alt ?? asset.defaultAlt;
  const isDecorative = resolvedAlt === '';

  return (
    <span
      aria-hidden={isDecorative || undefined}
      data-testid={`today-visual-${variant}`}
      className={`pointer-events-none select-none shrink-0 flex items-center justify-center ${className}`}
    >
      <img
        src={asset.light}
        alt={resolvedAlt}
        referrerPolicy="no-referrer"
        draggable={false}
        className="w-full h-full object-contain dark:hidden drop-shadow-[0_6px_12px_rgba(15,23,42,0.12)]"
      />
      <img
        src={asset.dark}
        alt={resolvedAlt}
        referrerPolicy="no-referrer"
        draggable={false}
        className="w-full h-full object-contain hidden dark:block drop-shadow-[0_8px_16px_rgba(2,6,23,0.55)]"
      />
    </span>
  );
};
