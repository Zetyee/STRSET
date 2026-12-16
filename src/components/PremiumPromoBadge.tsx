import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';

export interface PremiumPromoBadgeProps {
  variant?: 'banner' | 'card-badge' | 'modal-banner' | 'pill' | 'price-block';
  featureName?: string;
  className?: string;
  showFeaturesList?: boolean;
}

export const PremiumPromoBadge: React.FC<PremiumPromoBadgeProps> = ({
  variant = 'card-badge',
  className = '',
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  if (variant === 'price-block') {
    return (
      <div className={`flex items-baseline gap-1.5 ${className}`}>
        <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-sport">
          Rp49.999
        </span>
        <span className="text-xs text-slate-500 dark:text-[#B0C0D8]">
          / 30 {isEn ? 'days' : 'hari'}
        </span>
      </div>
    );
  }

  return null;
};
