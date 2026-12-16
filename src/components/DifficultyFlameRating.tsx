import React from 'react';
import { Flame } from 'lucide-react';
import { DifficultyRating } from '../types';

interface DifficultyFlameRatingProps {
  value?: DifficultyRating;
  onChange?: (rating: DifficultyRating) => void;
  disabled?: boolean;
  readOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const DifficultyFlameRating: React.FC<DifficultyFlameRatingProps> = ({
  value,
  onChange,
  disabled = false,
  readOnly = false,
  size = 'md',
}) => {
  const levels: { rating: DifficultyRating; label: string; sizeClass: string; iconSize: number }[] = [
    { rating: 1, label: 'Sangat Ringan', sizeClass: 'text-xs', iconSize: 14 },
    { rating: 2, label: 'Ringan', sizeClass: 'text-xs', iconSize: 18 },
    { rating: 3, label: 'Sedang', sizeClass: 'text-xs', iconSize: 22 },
    { rating: 4, label: 'Berat', sizeClass: 'text-xs', iconSize: 26 },
    { rating: 5, label: 'Sangat Berat', sizeClass: 'text-xs', iconSize: 30 },
  ];

  if (readOnly) {
    const currentLevel = levels.find((l) => l.rating === value);
    return (
      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 text-[#315B96] dark:text-[#60A5FA] text-xs font-medium tabular-nums" title={currentLevel ? `Kesulitan: Level ${value} (${currentLevel.label})` : undefined}>
        <Flame className="w-3.5 h-3.5 fill-[#315B96] dark:fill-[#60A5FA]" />
        <span>RPE {value || '-'}/5</span>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between text-xs font-semibold text-[#687386] dark:text-[#B0C0D8]">
        <span>Tingkat Kesulitan yang Dirasakan (RPE Subjektif):</span>
        {value && (
          <span className="text-[#315B96] dark:text-[#60A5FA]">
            Level {value} — {levels.find((l) => l.rating === value)?.label}
          </span>
        )}
      </div>

      {/* Horizontal row of 5 difficulty buttons with increasing flame sizes */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {levels.map((item) => {
          const isSelected = value === item.rating;
          return (
            <button
              key={item.rating}
              type="button"
              disabled={disabled}
              onClick={() => onChange && onChange(item.rating)}
              className={`p-2 sm:p-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-between min-h-[78px] sm:min-h-[86px] cursor-pointer ${
                disabled ? 'opacity-40 cursor-not-allowed' : ''
              } ${
                isSelected
                  ? 'bg-[#EAF1FB] dark:bg-gradient-to-b dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-sm ring-1 ring-[#315B96] dark:ring-[#3B82F6]'
                  : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] hover:border-[#315B96]/50 dark:hover:border-[#3B82F6]/50 hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52]'
              }`}
            >
              {/* Top rating number */}
              <span className={`text-xs font-bold tabular-nums ${isSelected ? 'text-[#315B96] dark:text-[#60A5FA]' : 'text-[#687386] dark:text-[#B0C0D8]'}`}>
                {item.rating}
              </span>

              {/* Flame icon with gradually increasing size */}
              <div className="my-1 flex items-center justify-center h-8">
                <Flame
                  style={{ width: `${item.iconSize}px`, height: `${item.iconSize}px` }}
                  className={`transition-transform duration-200 ${
                    isSelected
                      ? 'text-[#315B96] dark:text-[#60A5FA] fill-[#315B96] dark:fill-[#60A5FA] scale-110'
                      : 'text-slate-400 dark:text-[#5B7399] hover:text-[#315B96]'
                  }`}
                />
              </div>

              {/* Label */}
              <span className="text-xs leading-tight text-center font-medium line-clamp-1">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
