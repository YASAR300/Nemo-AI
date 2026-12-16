import { StyleSheet, View } from 'react-native';
import { Button, Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { Nemo } from './Nemo';

/**
 * Friendly empty state featuring Nemo mascot and optional CTA button.
 * @param {Object} props
 * @param {string} [props.expression='sleeping']
 * @param {string} props.title
 * @param {string} props.description
 * @param {string} [props.actionLabel]
 * @param {() => void} [props.onAction]
 */
export function NemoEmptyState({
  expression = 'sleeping',
  title,
  description,
  actionLabel,
  onAction,
  style,
}) {
  const { spacing } = useTheme();

  return (
    <Card style={style} padding={spacing.xl}>
      <View style={styles.inner}>
        <Nemo expression={expression} size={96} />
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
  inner: {
    alignItems: 'center',
    gap: 10,
  },
});
