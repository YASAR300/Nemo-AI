import { AlertCircle, RefreshCw } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { fonts, getTheme, radius, spacing } from '@/theme/tokens';
import { hapticLight } from '@/utils/haptics';

/**
 * Reusable error state card with optional retry action.
 * @param {Object} props
 * @param {string} [props.title='Something went wrong']
 * @param {string} props.message
 * @param {() => void} [props.onRetry]
 */
export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  const scheme = useColorScheme();
  const theme = getTheme(scheme);

  const handleRetry = () => {
    hapticLight();
    onRetry?.();
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={[styles.iconWrap, { backgroundColor: `${theme.danger}1A` }]}>
        <AlertCircle size={20} color={theme.danger} />
      </View>
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.message, { color: theme.textMuted }]}>{message}</Text>
      {onRetry ? (
        <Pressable
          onPress={handleRetry}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.primarySoft, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <RefreshCw size={15} color={theme.primaryDeep} />
          <Text style={[styles.buttonText, { color: theme.primaryDeep }]}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.base,
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 15,
  },
  message: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  button: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  buttonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
  },
});
