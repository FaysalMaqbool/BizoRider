import {I18nManager} from 'react-native';
import {I18n} from 'i18n-js';
import * as Localization from 'expo-localization';
import {en} from './translations/en';
import {ar} from './translations/ar';

const i18n = new I18n({en, ar});

i18n.enableFallback = true;
i18n.defaultLocale = 'en';

const deviceLocale = Localization.getLocales()[0]?.languageCode ?? 'en';
i18n.locale = I18nManager.isRTL ? 'ar' : deviceLocale.startsWith('ar') ? 'ar' : 'en';

export const getCultureCode = (): string =>
  i18n.locale === 'ar' ? 'ar-SA' : 'en-US';

export default i18n;
