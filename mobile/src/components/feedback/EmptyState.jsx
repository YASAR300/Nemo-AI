import { Sparkles } from 'lucide-react-native';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { fonts, getTheme, radius, spacing } from '@/theme/tokens';

/**
 * Reusable empty state component.
 * @param {Object} props
 * @param {string} props.title
 * @param {string} props.description
 */
export function EmptyState({ title, description }) {
  const scheme = useColorScheme();
  const theme = getTheme(scheme);

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={[styles.iconWrap, { backgroundColor: theme.primarySoft }]}>
        <Sparkles size={20} color={theme.primary} />
      </View>
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.description, { color: theme.textMuted }]}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 16,
  },
  description: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
