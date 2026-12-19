import { KeyRound, PenLine, RefreshCw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Nemo } from '@/components/nemo';
import { Badge, Button, Card, Input, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { getStatementErrorCopy } from './constants';

/**
 * Distinct worried-Nemo error card for all 6 failure modes, with inline password unlock
 * when PASSWORD_REQUIRED, plus "Try another file" and "Enter details manually instead".
 */
export function StatementErrorState({
  errorCode,
  errorMessage,
  password,
  onChangePassword,
  onSubmitPassword,
  submittingPassword,
  onTryAnotherFile,
  onEnterManually,
}) {
  const { colors, fonts } = useTheme();
  const copy = getStatementErrorCopy(errorCode, errorMessage);
  const isPasswordLocked = copy.code === 'PASSWORD_REQUIRED';

  return (
    <Card padding={22} elevation="md">
      <View style={styles.wrap}>
        <Nemo expression="worried" mood="worried" size={102} interactive={false} />

        <Badge label={copy.badge} tone="warning" />

        <Text variant="h2" align="center" style={{ fontFamily: fonts.displayBold }}>
          {copy.title}
        </Text>

        <Text variant="bodySmall" muted align="center" style={{ lineHeight: 20 }}>
          {errorMessage && isPasswordLocked ? errorMessage : copy.message}
        </Text>

        {isPasswordLocked && onSubmitPassword ? (
          <View style={styles.passwordWrap}>
            <Input
              label="PDF Password"
              value={password}
              onChangeText={onChangePassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Enter password to unlock PDF"
              leftIcon={<KeyRound size={17} color={colors.inkMuted} />}
            />
            <Button
              title="Unlock & Retry"
              size="lg"
              fullWidth
              loading={submittingPassword}
              disabled={!password?.trim()}
              onPress={onSubmitPassword}
            />
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button
            title="Try another file"
            variant={isPasswordLocked ? 'secondary' : 'primary'}
            size="lg"
            fullWidth
            leftIcon={
              <RefreshCw
                size={17}
                color={isPasswordLocked ? colors.ink : colors.white}
              />
            }
            onPress={onTryAnotherFile}
          />
          <Button
            title="Enter details manually instead"
            variant="ghost"
            size="md"
            fullWidth
            leftIcon={<PenLine size={16} color={colors.brandDark} />}
            onPress={onEnterManually}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 12,
  },
  passwordWrap: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  actions: {
    width: '100%',
    gap: 8,
    marginTop: 6,
  },
});
