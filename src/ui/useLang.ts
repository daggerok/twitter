/// <reference lib="esnext" />
import { useSyncExternalStore } from 'react';
import { lang, type Lang } from '../app/i18n';

/** the language in use; a component that calls it draws again on a switch (App calls it, so the whole viewer does) */
export const useLang = (): Lang => useSyncExternalStore(lang.subscribe, lang.get, lang.get);
