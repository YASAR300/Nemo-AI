import { useRouter } from 'expo-router';
import { FileUp, Lock, Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Badge, Button, Text } from '@/components/ui';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Chapter 7: Tempting optional Bank Statement upload card + Skip for now.
 */
export function ChapterStatement({ onNext }) {
  const router = useRouter();
  const { colors, fonts, radius } = useTheme();
  const setStatementStatus = useOnboardingStore((s) => s.setStatementStatus);

  const handleUploadPress = () => {
    triggerHaptic('tap');
    router.push('/(onboarding)/statement-placeholder');
  };

  const handleSkip = () => {
    triggerHaptic('select');
    setStatementStatus('skipped');
    onNext?.();
  };

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.promoCard,
          {
            backgroundColor: colors.brandSoft,
            borderColor: '#CBE8D6',
            borderRadius: radius.lg,
          },
        ]}
      >
        <View style={styles.promoTop}>
          <View style={[styles.iconBadge, { backgroundColor: colors.surface }]}>
            <FileUp size={22} color={colors.brandDark} />
          </View>
          <Badge label="Optional • Fast Setup" tone="brand" />
        </View>

        <Text variant="h3" style={{ fontFamily: fonts.displayBold }}>
          Upload your latest statement for a sharper picture
        </Text>
        <Text variant="bodySmall" muted style={{ lineHeight: 20 }}>
          Nemo reads your PDF statement locally on our secure parser, auto-categorizes merchants, and turns rough estimates into real numbers.
        </Text>

        <View style={styles.bullets}>
          <View style={styles.bulletRow}>
            <Sparkles size={14} color={colors.brandDark} />
            <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold }}>
              Spots hidden subscriptions & recurring bills
            </Text>
          </View>
          <View style={styles.bulletRow}>
            <Lock size={14} color={colors.brandDark} />
            <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold }}>
              Zero bank password or net-banking login needed
            </Text>
          </View>
        </View>
      </View>

      <Button
        title="Upload PDF Statement"
        size="lg"
        fullWidth
        leftIcon={<FileUp size={18} color={colors.white} />}
        onPress={handleUploadPress}
        accessibilityLabel="Upload bank statement PDF"
      />

      <Button
        title="Skip for now & Review my plan"
        variant="secondary"
        size="lg"
        fullWidth
        onPress={handleSkip}
        accessibilityLabel="Skip statement upload and go to review"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  promoCard: {
    padding: 16,
    borderWidth: 1,
    gap: 10,
  },
  promoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bullets: {
    gap: 6,
    marginTop: 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
});
