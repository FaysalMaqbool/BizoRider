import React, {useCallback, useState} from 'react';
import {
  View,
  StatusBar,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Keyboard,
  TouchableWithoutFeedback,
  StyleSheet,
  Platform,
  ScrollView,
} from 'react-native';
import {Feather} from '@/components/icons';
import {Formik} from 'formik';
import * as yup from 'yup';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {AuthStackParamList} from '@/types/navigation';
import {CommonActions} from '@react-navigation/native';
import {useCheckDomainMutation, useLoginMutation} from '@/features/api/apiSlice';
import {setCredentials, setDomainUrl} from '@/features/auth/authSlice';
import {useAppDispatch} from '@/store/hooks';
import CustomAlert from '@/components/CustomAlert';
import AppGradient from '@/components/AppGradient';
import BizoBrandMark from '@/components/BizoBrandMark';
import {Button, Input} from '@/components/ui';
import i18n, {getCultureCode} from '@/i18n';
import {brand, fontSize, typography, radii, shadows} from '@/theme';
import {size} from '@/utils/sizeHelper';
import {
  buildTenantDomain,
  DEFAULT_TENANT_SUBDOMAIN,
  TENANT_DOMAIN_SUFFIX,
} from '@/constants/api';
import {normalizeUserData} from '@/utils/apiResponse';

type Props = NativeStackScreenProps<AuthStackParamList, 'login'>;

const loginValidationSchema = yup.object().shape({
  userName: yup.string().required('Name is required'),
  password: yup
    .string()
    .min(6, 'Password must be at least of 6 characters')
    .required('Password is required'),
});

const LoginScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const [checkDomain] = useCheckDomainMutation();
  const [login] = useLoginMutation();

  const [urlView, setUrlView] = useState(true);
  const [domainUrl, setDomainUrlLocal] = useState(DEFAULT_TENANT_SUBDOMAIN);
  const [dialogue, setDialogue] = useState(false);
  const [isLoading, setLoading] = useState(false);
  const [alertContent, setAlertContent] = useState<[string, string]>(['', '']);
  const [isVisiblePassword, setVisiblePassword] = useState(false);

  const showError = useCallback((title: string, message: string) => {
    setAlertContent([title, message]);
    setDialogue(true);
  }, []);

  const navigateToHome = useCallback(() => {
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
  }, [navigation]);

  const handleCheckDomain = async () => {
    setLoading(true);
    const fullUrl = buildTenantDomain(domainUrl);

    try {
      const response = await checkDomain(fullUrl).unwrap();

      const success = response.IsSuccess ?? response.isSuccess;
      if (success) {
        dispatch(setDomainUrl(fullUrl));
        setUrlView(false);
      } else {
        showError(
          'Error',
          response.ReturnMessage ?? response.message ?? 'Domain check failed',
        );
      }
    } catch (error) {
      showError(
        'Error',
        error && typeof error === 'object' && 'message' in error
          ? String((error as {message: string}).message)
          : 'Domain check failed',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (values: {userName: string; password: string}) => {
    setLoading(true);
    const fullDomain = buildTenantDomain(domainUrl);

    try {
      const response = await login({
        username: values.userName.trim(),
        password: values.password,
        url: fullDomain,
        isAdmin: false,
        cultureCode: getCultureCode(),
      }).unwrap();

      if (response.IsSuccess && response.Data) {
        const user = normalizeUserData(response.Data);
        if (!user) {
          showError('Error', 'Invalid login response from server');
          return;
        }
        dispatch(setCredentials({user, domainUrl: fullDomain}));
        navigateToHome();
      } else {
        showError('Error', response.ReturnMessage ?? 'Login failed');
      }
    } catch (error) {
      showError(
        'Error',
        error && typeof error === 'object' && 'message' in error
          ? String((error as {message: string}).message)
          : 'Login failed',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.root}>
        <StatusBar barStyle="light-content" backgroundColor={brand.orange} />
        <CustomAlert
          displayAlert={dialogue}
          alertTitleText={alertContent[0]}
          alertMessageText={alertContent[1]}
          onPressPositiveButton={() => setDialogue(false)}
        />

        <AppGradient preset="heroAuth" glow style={styles.topSection}>
          {!urlView && (
            <TouchableOpacity style={styles.back} onPress={() => setUrlView(true)}>
              <Feather name="arrow-left" size={22} color={brand.white} />
            </TouchableOpacity>
          )}
          <BizoBrandMark variant="hero" showPortal onDark />
          <Text style={styles.tagline}>{i18n.t('loginSubtitle')}</Text>
        </AppGradient>

        <KeyboardAvoidingView
          style={styles.body}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <View style={styles.card}>
              <Text style={styles.title}>{i18n.t('welcomeBack')}</Text>

              {urlView ? (
                <View>
                  <Input
                    label={i18n.t('restaurantDomain')}
                    value={domainUrl}
                    placeholder={DEFAULT_TENANT_SUBDOMAIN}
                    onChangeText={setDomainUrlLocal}
                    autoCapitalize="none"
                    suffix={TENANT_DOMAIN_SUFFIX}
                    leftIcon={<Feather name="globe" size={18} color={brand.orange} />}
                  />
                  <Button
                    label={i18n.t('go')}
                    loading={isLoading}
                    onPress={handleCheckDomain}
                  />
                </View>
              ) : (
                <Formik
                  validationSchema={loginValidationSchema}
                  initialValues={{userName: '', password: ''}}
                  onSubmit={handleLogin}>
                  {({handleChange, handleSubmit, values, errors}) => (
                    <View>
                      <Input
                        label={i18n.t('username')}
                        onChangeText={handleChange('userName')}
                        placeholder="Enter username"
                        value={values.userName}
                        error={errors.userName}
                        leftIcon={<Feather name="user" size={18} color={brand.orange} />}
                      />

                      <Input
                        label={i18n.t('password')}
                        onChangeText={handleChange('password')}
                        secureTextEntry={!isVisiblePassword}
                        placeholder="Enter password"
                        value={values.password}
                        error={errors.password}
                        leftIcon={
                          <TouchableOpacity onPress={() => setVisiblePassword(v => !v)}>
                            <Feather
                              name={isVisiblePassword ? 'eye' : 'eye-off'}
                              size={18}
                              color={brand.orange}
                            />
                          </TouchableOpacity>
                        }
                      />

                      <Button
                        label={i18n.t('login')}
                        loading={isLoading}
                        onPress={() => handleSubmit()}
                        style={styles.loginBtn}
                      />
                    </View>
                  )}
                </Formik>
              )}
            </View>

            <Text style={styles.footer}>Powered by Squarecod</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: brand.offWhite,
  },
  topSection: {
    paddingTop: size(60),
    paddingBottom: size(48),
    paddingHorizontal: size(24),
    alignItems: 'center',
    borderBottomLeftRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
  },
  back: {
    position: 'absolute',
    top: size(52),
    left: size(16),
    zIndex: 2,
    padding: size(8),
  },
  tagline: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: fontSize.md,
    textAlign: 'center',
    marginTop: size(8),
    fontFamily: typography.regular,
  },
  body: {
    flex: 1,
    marginTop: -size(32),
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: size(24),
    paddingBottom: size(32),
  },
  card: {
    backgroundColor: brand.white,
    borderRadius: radii.xl,
    padding: size(24),
    ...shadows.lg,
  },
  title: {
    fontSize: fontSize.xxl,
    fontFamily: typography.bold,
    color: brand.text,
    marginBottom: size(20),
  },
  loginBtn: {marginTop: size(8)},
  footer: {
    textAlign: 'center',
    color: brand.textMuted,
    fontSize: fontSize.xs,
    marginTop: size(24),
    letterSpacing: 0.3,
  },
});

export default LoginScreen;
