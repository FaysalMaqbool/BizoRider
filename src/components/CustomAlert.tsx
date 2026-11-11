import React from 'react';
import {
  StyleSheet,
  Modal,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {brand} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface CustomAlertProps {
  displayAlert: boolean;
  alertTitleText?: string;
  alertMessageText: string;
  displayPositiveButton?: boolean;
  positiveButtonText?: string;
  displayNegativeButton?: boolean;
  negativeButtonText?: string;
  onPressPositiveButton: () => void;
  onPressNegativeButton?: () => void;
  loading?: boolean;
}

const CustomAlert: React.FC<CustomAlertProps> = ({
  displayAlert,
  alertTitleText,
  alertMessageText,
  displayPositiveButton = true,
  positiveButtonText = 'OK',
  displayNegativeButton = false,
  negativeButtonText = 'Cancel',
  onPressPositiveButton,
  onPressNegativeButton,
  loading = false,
}) => {
  if (!displayAlert) {
    return null;
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onPressPositiveButton}>
      <View style={styles.mainOuterComponent}>
        {!loading && (
          <View style={styles.mainContainer}>
            {alertTitleText ? (
              <Text style={styles.title}>{alertTitleText}</Text>
            ) : null}
            <Text style={styles.alertMessageTextStyle}>{alertMessageText}</Text>
            <View style={styles.bottomPart}>
              {displayNegativeButton && (
                <TouchableOpacity
                  onPress={onPressNegativeButton}
                  style={styles.negativeButton}>
                  <Text style={styles.negativeButtonText}>
                    {negativeButtonText}
                  </Text>
                </TouchableOpacity>
              )}
              {displayPositiveButton && (
                <TouchableOpacity
                  onPress={onPressPositiveButton}
                  style={styles.positiveButton}>
                  <Text style={styles.positiveButtonText}>
                    {positiveButtonText}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
        {loading && (
          <View style={styles.spinner}>
            <ActivityIndicator size="large" color={brand.orange} />
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  mainOuterComponent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 21, 38, 0.6)',
  },
  mainContainer: {
    width: '82%',
    backgroundColor: brand.white,
    borderRadius: size(20),
    padding: size(24),
  },
  title: {
    fontSize: size(18),
    fontWeight: '700',
    color: brand.navy,
    textAlign: 'center',
    marginBottom: size(8),
  },
  alertMessageTextStyle: {
    color: brand.textMuted,
    textAlign: 'center',
    fontSize: size(15),
    lineHeight: size(22),
    marginBottom: size(20),
  },
  bottomPart: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: size(12),
  },
  positiveButton: {
    flex: 1,
    backgroundColor: brand.orange,
    borderRadius: size(12),
    paddingVertical: size(14),
    alignItems: 'center',
  },
  positiveButtonText: {
    color: brand.white,
    fontWeight: '700',
    fontSize: size(15),
  },
  negativeButton: {
    flex: 1,
    borderRadius: size(12),
    paddingVertical: size(14),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: brand.border,
  },
  negativeButtonText: {
    color: brand.navy,
    fontWeight: '600',
    fontSize: size(15),
  },
  spinner: {
    padding: size(40),
    backgroundColor: brand.white,
    borderRadius: size(16),
  },
});

export default CustomAlert;
