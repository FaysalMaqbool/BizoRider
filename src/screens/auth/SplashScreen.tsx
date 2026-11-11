import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import * as Animatable from 'react-native-animatable';
import {Ionicons} from '@/components/icons';
import NetInfo from '@react-native-community/netinfo';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {CommonActions} from '@react-navigation/native';
import type {AuthStackParamList} from '@/types/navigation';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {setCultureCode, setHasSeenIntro} from '@/features/auth/authSlice';
import {getCultureCode} from '@/i18n';
import i18n from '@/i18n';
import CustomAlert from '@/components/CustomAlert';
import BizoBrandMark from '@/components/BizoBrandMark';
import AppGradient from '@/components/AppGradient';
import {Button} from '@/components/ui';
import {brand, fontSize, typography, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';

type Props = NativeStackScreenProps<AuthStackParamList, 'splash'>;

const ONBOARDING = [
  {
    key: '1',
    titleKey: 'introDeliverTitle',
    bodyKey: 'introDeliverBody',
    icon: 'bicycle-outline' as const,
  },
  {
    key: '2',
    titleKey: 'introNavigateTitle',
    bodyKey: 'introNavigateBody',
    icon: 'navigate-outline' as const,
  },
  {
    key: '3',
    titleKey: 'introEarnTitle',
    bodyKey: 'introEarnBody',
    icon: 'wallet-outline' as const,
  },
];

const SplashScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const token = useAppSelector(state => state.auth.token);
  const hasSeenIntro = useAppSelector(state => state.auth.hasSeenIntro);
  const [showIntro, setShowIntro] = useState(!hasSeenIntro);
  const [slideIndex, setSlideIndex] = useState(0);
  const [dialogue, setDialogue] = useState(false);

  const finishIntro = useCallback(() => {
    setShowIntro(false);
    dispatch(setHasSeenIntro(true));
  }, [dispatch]);

  useEffect(() => {
    dispatch(setCultureCode(getCultureCode()));
  }, [dispatch]);

  useEffect(() => {
    const checkConnection = async () => {
      const state = await NetInfo.fetch();
      if (!state.isConnected) {
        setDialogue(true);
        return;
      }
      if (!showIntro) {
        if (token) {
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [
                {
                  name: 'RiderHome',
                  params: {screen: 'Tabs', params: {screen: 'HomeTab'}},
                },
              ],
            }),
          );
        } else {
          navigation.navigate('login');
        }
      }
    };
    checkConnection();
  }, [showIntro, token, navigation]);

  if (showIntro) {
    const slide = ONBOARDING[slideIndex];
    const isLast = slideIndex === ONBOARDING.length - 1;

    return (
      <AppGradient preset="heroAuth" glow style={styles.intro}>
        <StatusBar barStyle="light-content" backgroundColor={brand.orangeDark} />
        <BizoBrandMark variant="hero" showPortal onDark />
        <View style={styles.introCard}>
          <View style={styles.introIconWrap}>
            <Ionicons name={slide.icon} size={size(40)} color={brand.orange} />
          </View>
          <Text style={styles.introTitle}>{i18n.t(slide.titleKey)}</Text>
          <Text style={styles.introBody}>{i18n.t(slide.bodyKey)}</Text>
        </View>
        <View style={styles.dots}>
          {ONBOARDING.map((_, i) => (
            <View
              key={_.key}
              style={[styles.dot, i === slideIndex && styles.dotActive]}
            />
          ))}
        </View>
        <View style={styles.introActions}>
          <TouchableOpacity onPress={finishIntro}>
            <Text style={styles.skip}>{i18n.t('skip')}</Text>
          </TouchableOpacity>
          <Button
            label={isLast ? i18n.t('go') : i18n.t('next')}
            onPress={() => (isLast ? finishIntro() : setSlideIndex(i => i + 1))}
            variant="ghost"
            fullWidth={false}
            style={styles.nextBtn}
          />
        </View>
      </AppGradient>
    );
  }

  return (
    <AppGradient preset="heroAuth" glow style={styles.splash}>
      <StatusBar barStyle="light-content" backgroundColor={brand.orangeDark} />
      <CustomAlert
        displayAlert={dialogue}
        alertMessageText={i18n.t('offline')}
        onPressPositiveButton={() => setDialogue(false)}
      />
      <Animatable.View animation="fadeIn">
        <BizoBrandMark variant="hero" showPortal onDark />
      </Animatable.View>
      <Animatable.View animation="pulse" iterationCount="infinite" style={styles.loader}>
        <View style={styles.loaderDot} />
      </Animatable.View>
    </AppGradient>
  );
};

const styles = StyleSheet.create({
  intro: {
    flex: 1,
    paddingHorizontal: size(24),
    paddingTop: size(60),
    paddingBottom: size(40),
  },
  introCard: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: size(12),
  },
  introIconWrap: {
    width: size(80),
    height: size(80),
    borderRadius: radii.xl,
    backgroundColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introTitle: {
    color: brand.white,
    fontSize: fontSize.xxl,
    fontFamily: typography.bold,
    textAlign: 'center',
    marginTop: size(24),
  },
  introBody: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: fontSize.base,
    textAlign: 'center',
    marginTop: size(12),
    lineHeight: size(22),
    fontFamily: typography.regular,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: size(8),
    marginBottom: size(24),
  },
  dot: {
    width: size(8),
    height: size(8),
    borderRadius: size(4),
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  dotActive: {
    width: size(24),
    backgroundColor: brand.white,
  },
  introActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skip: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: fontSize.base,
  },
  nextBtn: {
    paddingHorizontal: size(28),
    backgroundColor: brand.white,
    borderColor: brand.white,
  },
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loader: {marginTop: size(40)},
  loaderDot: {
    width: size(12),
    height: size(12),
    borderRadius: size(6),
    backgroundColor: brand.white,
  },
});

export default SplashScreen;
