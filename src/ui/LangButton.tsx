/// <reference lib="esnext" />
import * as React from 'react';
import { LANG_FLAGS, setLang, t } from '../app/i18n';
import { useLang } from './useLang';

/** the language (the fidelity-accounts LangButton): the flag of the one in use, a click takes the other */
export function LangButton() {
  const language = useLang();
  const text = t('Language: English (click for Russian)');
  return (
    <button type="button" className="tb" aria-label={text} title={text} data-lang-button={language} onClick={() => setLang(language === 'en' ? 'ru' : 'en')}>
      <span aria-hidden="true" className="text-base leading-none">{LANG_FLAGS[language]}</span>
    </button>
  );
}
