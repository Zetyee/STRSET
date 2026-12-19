import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Globe, Search, Check, ChevronDown, X } from 'lucide-react';
import { INTERNATIONAL_COUNTRIES, findCountryByCodeOrName } from '../data/countries';

interface CountrySelectorProps {
  value?: string;
  onChange: (countryCode: string) => void;
  language?: 'en' | 'id';
  disabled?: boolean;
  ariaLabel?: string;
  compact?: boolean;
}

export const CountrySelector: React.FC<CountrySelectorProps> = ({
  value,
  onChange,
  language = 'id',
  disabled = false,
  ariaLabel = 'Country of Origin (for Dietary Preferences)',
  compact = false,
}) => {
  const isEn = language === 'en';
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuPos, setMenuPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ left: 0, width: 280, maxHeight: 280 });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedCountry = useMemo(() => findCountryByCodeOrName(value), [value]);

  const sortedCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = [...INTERNATIONAL_COUNTRIES].sort((a, b) => {
      const aName = isEn ? a.nameEn : a.nameId;
      const bName = isEn ? b.nameEn : b.nameId;
      return aName.localeCompare(bName);
    });
    if (!q) return list;
    return list.filter(
      (c) =>
        c.nameEn.toLowerCase().includes(q) ||
        c.nameId.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.aliases?.some((al) => al.toLowerCase().includes(q))
    );
  }, [searchQuery, isEn]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setIsOpen(false);
      return;
    }

    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openBelow = spaceBelow >= 240 || spaceBelow >= spaceAbove;
    const clampedWidth = Math.max(240, Math.min(rect.width, viewportWidth - 16));
    const clampedLeft = Math.max(8, Math.min(rect.left, viewportWidth - clampedWidth - 8));

    if (openBelow) {
      setMenuPos({
        top: rect.bottom + 6,
        bottom: undefined,
        left: clampedLeft,
        width: clampedWidth,
        maxHeight: Math.max(180, Math.min(300, spaceBelow)),
      });
    } else {
      setMenuPos({
        top: undefined,
        bottom: viewportHeight - rect.top + 6,
        left: clampedLeft,
        width: clampedWidth,
        maxHeight: Math.max(180, Math.min(300, spaceAbove)),
      });
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    setTimeout(() => searchInputRef.current?.focus(), 20);

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, updatePosition]);

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          onClick={() => {
            if (!disabled) {
              setIsOpen((prev) => !prev);
            }
          }}
          className={`w-full ${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer disabled:opacity-60 ${
            isOpen
              ? 'border-[#315B96] dark:border-[#3B82F6] ring-2 ring-[#315B96]/15 dark:ring-[#3B82F6]/25'
              : 'border-[#C8D3E2] dark:border-[#2B436B] hover:border-[#C5D0E0] dark:hover:border-[#334E80]'
          } bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC]`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Globe className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA] shrink-0" />
            <span className={`truncate ${selectedCountry ? 'font-medium' : 'text-[#687386] dark:text-[#8FA2BE]'}`}>
              {selectedCountry
                ? `${isEn ? selectedCountry.nameEn : selectedCountry.nameId} (${selectedCountry.code})`
                : isEn
                ? 'Not selected — Use international foods (Optional)'
                : 'Belum dipilih — Gunakan menu internasional (Opsional)'}
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-[#687386] dark:text-[#8FA2BE] transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[#315B96] dark:text-[#60A5FA]' : ''
            }`}
          />
        </button>

        {selectedCountry && !disabled && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setSearchQuery('');
            }}
            aria-label={isEn ? 'Clear country selection' : 'Hapus pilihan negara'}
            title={isEn ? 'Clear (optional)' : 'Kosongkan (opsional)'}
            className="p-2 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#081020] text-[#687386] dark:text-[#8FA2BE] hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              maxHeight: `${menuPos.maxHeight}px`,
              zIndex: 90,
            }}
            className="flex flex-col rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#111D35] shadow-xl dark:shadow-[0_16px_40px_-8px_rgba(2,6,23,0.9)] overflow-hidden"
          >
            <div className="p-2 border-b border-[#C8D3E2] dark:border-[#243B61] bg-[#F8FAFC] dark:bg-[#0B1426]">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#687386] dark:text-[#8FA2BE] absolute left-2.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Search any country...' : 'Cari negara asal...'}
                  aria-label={isEn ? 'Search country' : 'Cari negara'}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#081020] text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                />
              </div>
            </div>

            <div className="overflow-y-auto p-1.5 space-y-0.5 flex-1">
              <button
                type="button"
                role="option"
                aria-selected={!selectedCountry}
                onClick={() => {
                  onChange('');
                  setIsOpen(false);
                  setSearchQuery('');
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                  !selectedCountry
                    ? 'bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] font-semibold'
                    : 'text-[#687386] dark:text-[#8FA2BE] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                }`}
              >
                <span>
                  {isEn
                    ? 'No country specified (International general)'
                    : 'Tidak dipilih (Rekomendasi internasional umum)'}
                </span>
                {!selectedCountry && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>

              {sortedCountries.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[#687386] dark:text-[#8FA2BE]">
                  {isEn ? 'No matching countries found.' : 'Negara tidak ditemukan.'}
                </div>
              ) : (
                sortedCountries.map((country) => {
                  const isSel = selectedCountry?.code === country.code;
                  return (
                    <button
                      key={country.code}
                      type="button"
                      role="option"
                      aria-selected={isSel}
                      onClick={() => {
                        onChange(country.code);
                        setIsOpen(false);
                        setSearchQuery('');
                      }}
                      className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                        isSel
                          ? 'bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] font-semibold'
                          : 'text-[#202938] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                      }`}
                    >
                      <span className="truncate">
                        {isEn ? country.nameEn : country.nameId}{' '}
                        <span className="text-xs opacity-65">({country.code})</span>
                      </span>
                      {isSel && <Check className="w-3.5 h-3.5 shrink-0 text-[#315B96] dark:text-[#60A5FA]" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
