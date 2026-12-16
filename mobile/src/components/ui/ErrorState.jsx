import { AlertCircle, RefreshCw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Text } from './Text';

/**
 * Reusable error state card with animated retry button.
 * @param {Object} props
 * @param {string} [props.title='Something went wrong']
 * @param {string} props.message
 * @param {() => void} [props.onRetry]
 */
export function ErrorState({ title = 'Something went wrong', message, onRetry, style }) {
  const { colors, radius, spacing } = useTheme();

  return (
    <Card style={style} padding={spacing.lg}>
      <View style={styles.inner}>
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: colors.dangerSoft, borderRadius: radius.pill },
          ]}
        >
          <AlertCircle size={22} color={colors.danger} />
        </View>
        <Text variant="h3" align="center">
          {title}
        </Text>
        <Text variant="bodySmall" muted align="center">
          {message}
        </Text>
        {onRetry ? (
          <Button
            title="Try again"
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw size={15} color={colors.ink} />}
            onPress={onRetry}
            style={{ marginTop: spacing.xs }}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  inner: {
    alignItems: 'center',
    gap: 8,
  },
  iconWrap: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
});
