import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';

interface FooterProps {
  onOpenTestingGuide: () => void;
  onGoToHome: () => void;
  showTestingGuide?: boolean;
  className?: string;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenTestingGuide,
  onGoToHome,
  showTestingGuide = true,
  className,
}) => {
  const { t } = useLanguage();

  return (
    <footer
      className={
        className ||
        'border-t border-[#E4E8EF] dark:border-[#1D2D4C] bg-white dark:bg-[#0B1426] text-[#687386] dark:text-[#B0C0D8] py-10 px-4 sm:px-6 lg:px-8 mt-16 transition-colors'
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <button
            onClick={onGoToHome}
            className="flex items-center gap-2.5 justify-center md:justify-start group cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#1E40AF] to-[#2563EB] dark:from-[#3B82F6] dark:to-[#1D4ED8] flex items-center justify-center text-white shadow-xs font-display font-extrabold text-base tracking-tight">
              <span>S</span>
            </div>
            <div className="flex flex-col text-left leading-none">
              <span className="font-display font-extrabold text-xl tracking-tight text-[#111827] dark:text-[#F8FAFC]">
                Start<span className="text-[#2563EB] dark:text-[#60A5FA]">Sehat</span>
              </span>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] mt-0.5">
                {t('nav.personalCoaching', 'Personal Coaching')}
              </span>
            </div>
          </button>
          <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] max-w-md leading-relaxed">
            {t(
              'footer.description',
              'Structured personal fitness coaching platform StartSehat. Clear direction, training that fits your capacity, and easy-to-follow steps to shape your body and build strength.'
            )}
          </p>
          <p className="text-xs sm:text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA]">
            {t('brand.tagline', 'Stop Guessing. Start Moving.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm">
          {showTestingGuide && (
            <>
              <button
                onClick={onOpenTestingGuide}
                className="text-[#2563EB] dark:text-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] font-medium transition-colors cursor-pointer"
              >
                {t('nav.testingGuide', 'Testing Guide')}
              </button>
              <span className="text-[#E4E8EF] dark:text-[#223457]">•</span>
            </>
          )}
          <span className="text-[#687386] dark:text-[#B0C0D8]">Firebase Auth & Cloud Sync</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-6 pt-5 border-t border-[#E4E8EF] dark:border-[#1D2D4C] text-center text-xs text-[#8C9BAE] dark:text-[#8FA2BE]">
        <p>
          © {new Date().getFullYear()} StartSehat. {t('footer.copyrightTag', 'Developed on consistency, clear direction, and joint safety.')}
        </p>
      </div>
    </footer>
  );
};
