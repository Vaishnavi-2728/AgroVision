import React, { createContext, useContext } from 'react';
import { SupportedLanguage } from '../types';
import { translate, TranslationKey } from './translations';

interface LanguageContextValue {
  language: SupportedLanguage;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'English',
  t: (key, vars) => translate('English', key, vars),
});

export function LanguageProvider({
  language,
  children,
}: {
  language: SupportedLanguage;
  children: React.ReactNode;
}) {
  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    translate(language, key, vars);

  return (
    <LanguageContext.Provider value={{ language, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  return useContext(LanguageContext);
}
