import { Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Text } from './Text';

/**
 * Reusable designed empty state card.
 * @param {Object} props
 * @param {string} props.title
 * @param {string} props.description
 * @param {import('react').ReactNode} [props.icon]
 * @param {string} [props.actionLabel]
 * @param {() => void} [props.onAction]
 */
export function EmptyState({ title, description, icon, actionLabel, onAction, style }) {
  const { colors, radius, spacing } = useTheme();

  return (
    <Card style={[styles.card, style]} padding={spacing.xl}>
      <View style={styles.inner}>
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: colors.brandSoft, borderRadius: radius.pill },
          ]}
        >
          {icon || <Sparkles size={22} color={colors.brandDark} />}
        </View>
        <Text variant="h3" align="center">
          {title}
        </Text>
        <Text variant="bodySmall" muted align="center">
          {description}
        </Text>
        {actionLabel && onAction ? (
          <Button title={actionLabel} size="sm" onPress={onAction} style={{ marginTop: spacing.xs }} />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
  },
  inner: {
    alignItems: 'center',
    gap: 8,
  },
  iconWrap: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
});
