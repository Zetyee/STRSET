import React, { createContext, useContext, useState, useEffect } from 'react';
import { AppLanguage } from '../types';
import { TRANSLATIONS } from './translations';
import { StorageService } from '../services/storageService';

const STORAGE_KEY_LANGUAGE = 'startset_language_v1';

interface LanguageContextType {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (
    key: string,
    fallbackOrParams?: string | Record<string, string | number>,
    params?: Record<string, string | number>
  ) => string;
  formatDate: (date?: Date | string, options?: Intl.DateTimeFormatOptions) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: () => {},
  t: (key, fallbackOrParams) => (typeof fallbackOrParams === 'string' ? fallbackOrParams : key),
  formatDate: () => '',
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    return StorageService.getLanguagePreference();
  });

  const setLanguage = (newLang: AppLanguage) => {
    setLanguageState(newLang);
    StorageService.setLanguagePreference(newLang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = newLang;
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const t = (
    key: string,
    fallbackOrParams?: string | Record<string, string | number>,
    params?: Record<string, string | number>
  ): string => {
    let fallbackText: string | undefined;
    let actualParams: Record<string, string | number> | undefined;

    if (typeof fallbackOrParams === 'string') {
      fallbackText = fallbackOrParams;
      actualParams = params;
    } else if (typeof fallbackOrParams === 'object' && fallbackOrParams !== null) {
      actualParams = fallbackOrParams;
    }

    const currentDict = TRANSLATIONS[language] || TRANSLATIONS.en;
    let template = currentDict?.[key];

    if (!template) {
      if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
        console.warn(`[i18n] Missing translation for key: "${key}" in language: "${language}"`);
      }
      // Explicit English fallback when key is missing in active language
      template = TRANSLATIONS.en?.[key] || (language === 'id' ? TRANSLATIONS.id?.[key] : undefined) || fallbackText || key;
    }

    if (actualParams && typeof template === 'string') {
      for (const [paramKey, paramValue] of Object.entries(actualParams)) {
        template = template.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(paramValue));
      }
    }

    return template || key;
  };

  const formatDate = (date: Date | string = new Date(), options?: Intl.DateTimeFormatOptions): string => {
    try {
      const d = typeof date === 'string' ? new Date(date) : date;
      const locale = language === 'id' ? 'id-ID' : 'en-US';
      const defaultOptions: Intl.DateTimeFormatOptions = options || {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      };
      return d.toLocaleDateString(locale, defaultOptions);
    } catch (e) {
      return String(date);
    }
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, formatDate }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
