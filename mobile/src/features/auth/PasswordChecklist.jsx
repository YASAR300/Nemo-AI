import { Check, X } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';

function RulePill({ met, label }) {
  const { colors, fonts, radius } = useTheme();
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${met ? 'satisfied' : 'not yet met'}`}
      style={[
        styles.rulePill,
        {
          backgroundColor: met ? colors.brandSoft : colors.dangerSoft,
          borderRadius: radius.pill,
          borderColor: met ? colors.brand : colors.danger,
        },
      ]}
    >
      {met ? (
        <Check size={12} color={colors.brand} strokeWidth={2.8} />
      ) : (
        <X size={12} color={colors.danger} strokeWidth={2.8} />
      )}
      <Text
        variant="caption"
        style={{
          fontFamily: met ? fonts.bodyBold : fonts.bodyMedium,
          color: met ? colors.ink : colors.danger,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * Segmented password strength meter and Cross/Check checklist shown after password entry starts.
 * @param {{ password: string }} props
 */
export const PasswordChecklist = memo(function PasswordChecklist({ password }) {
  const { colors, fonts } = useTheme();
  if (!password) return null;

  const hasLen = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const score = [hasLen, hasLetter, hasNumber].filter(Boolean).length;

  const activeColor =
    score === 3 ? colors.success : score === 2 ? colors.warning : colors.danger;
  const label = score === 3 ? 'Strong password' : score === 2 ? 'Almost there' : 'Keep typing';

  return (
    <Animated.View entering={FadeIn.duration(160)} style={styles.wrap}>
      <View style={styles.meterRow}>
        <View style={styles.segmentsRow}>
          {[0, 1, 2].map((segIdx) => (
            <View
              key={segIdx}
              style={[
                styles.segment,
                {
                  backgroundColor: segIdx < score ? activeColor : colors.surfaceMuted,
                },
              ]}
            />
          ))}
        </View>
        <Text
          variant="caption"
          style={{ fontFamily: fonts.bodyBold, color: activeColor }}
        >
          {label}
        </Text>
      </View>

      <View style={styles.rulesRow}>
        <RulePill met={hasLen} label="8+ chars" />
        <RulePill met={hasLetter} label="1 letter" />
        <RulePill met={hasNumber} label="1 number" />
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  meterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  segmentsRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: 999,
  },
  rulesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
});
