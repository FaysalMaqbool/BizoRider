import {I18n} from 'i18n-js';
import * as Localization from 'expo-localization';
import {en} from './translations/en';
import {ur} from './translations/ur';

export type AppLanguage = 'en' | 'ur';

const i18n = new I18n({en, ur});

i18n.enableFallback = true;
i18n.defaultLocale = 'en';

/** The phone's language when the rider has not picked one in Settings. */
export const deviceLanguage = (): AppLanguage =>
  Localization.getLocales()[0]?.languageCode === 'ur' ? 'ur' : 'en';

i18n.locale = deviceLanguage();

/** Culture sent to the API. Server data (product names etc.) is in English. */
export const getCultureCode = (): string => 'en-US';

export default i18n;
