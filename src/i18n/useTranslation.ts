import { useContext } from 'react';
import { I18nContext } from './I18nContext';

export function useT() {
  const { t, lang, toggleLang } = useContext(I18nContext);
  return { t, lang, toggleLang };
}
