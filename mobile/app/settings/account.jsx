import { useMutation } from '@tanstack/react-query';
import { Download, KeyRound, Mail, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { authApi, normalizeApiError } from '@/api';
import { Button, Card, Header, Input, ScreenContainer, Sheet, Text, showToast } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

async function exportAndShareFile({ filename, content, mimeType, dialogTitle }) {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    return true;
  }

  let File;
  let Paths;
  let Sharing;
  try {
    ({ File, Paths } = require('expo-file-system'));
    Sharing = require('expo-sharing');
  } catch {
    throw new Error('File export requires rebuilding your Android dev client once.');
  }

  const outFile = new File(Paths.cache, filename);
  outFile.create({ overwrite: true });
  await outFile.write(content);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error(`Saved to cache at ${outFile.uri}`);
  }
  await Sharing.shareAsync(outFile.uri, { mimeType, dialogTitle });
  return true;
}

export default function AccountSettingsScreen() {
  const { colors, fonts, spacing } = useTheme();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const logOut = useAuthStore((s) => s.logOut);

  const isLocalUser = (user?.authProvider || 'local') === 'local';

  // Change Email state
  const [newEmail, setNewEmail] = useState(user?.email || '');
  const [emailPassword, setEmailPassword] = useState('');

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Export state
  const [exportingFormat, setExportingFormat] = useState(null);

  // Delete Account state
  const deleteSheetRef = useRef(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteErr, setDeleteErr] = useState('');

  const emailMutation = useMutation({
    mutationFn: () =>
      authApi.changeEmail({
        newEmail: newEmail.trim(),
        password: emailPassword || undefined,
      }),
    onSuccess: (res) => {
      triggerHaptic('success');
      if (res?.user) setUser(res.user);
      setEmailPassword('');
      showToast.success('Email updated', res?.user?.email || newEmail.trim());
    },
    onError: (err) => {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      showToast.error('Could not change email', norm?.message);
    },
  });

  const passwordMutation = useMutation({
    mutationFn: () => {
      if (newPassword !== confirmPassword) {
        throw new Error('New password and confirmation do not match.');
      }
      return authApi.changePassword({ currentPassword, newPassword });
    },
    onSuccess: () => {
      triggerHaptic('success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast.success('Password changed');
    },
    onError: (err) => {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      showToast.error('Could not update password', norm?.message || err?.message);
    },
  });

  const handleExport = async (format) => {
    setExportingFormat(format);
    triggerHaptic('tap');
    try {
      const data = await authApi.exportData();
      const dateStamp = new Date().toISOString().slice(0, 10);
      if (format === 'json') {
        await exportAndShareFile({
          filename: `nemo-ai-export-${dateStamp}.json`,
          content: JSON.stringify(data.json, null, 2),
          mimeType: 'application/json',
          dialogTitle: 'Export Nemo AI JSON backup',
        });
      } else {
        await exportAndShareFile({
          filename: `nemo-ai-transactions-${dateStamp}.csv`,
          content: data.csv || '',
          mimeType: 'text/csv',
          dialogTitle: 'Export Nemo AI CSV transactions',
        });
      }
      triggerHaptic('success');
      showToast.success(`Exported ${format.toUpperCase()}`);
    } catch (err) {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      showToast.error('Export failed', norm?.message || err?.message);
    } finally {
      setExportingFormat(null);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
        throw new Error('Type DELETE in all caps to confirm.');
      }
      if (isLocalUser && !deletePassword) {
        throw new Error('Enter your password to permanently delete your account.');
      }
      return authApi.deleteAccount({
        password: deletePassword || undefined,
        confirmation: deleteConfirmText.trim().toUpperCase(),
      });
    },
    onSuccess: async () => {
      triggerHaptic('warning');
      deleteSheetRef.current?.dismiss();
      await logOut();
      showToast.info('Account permanently deleted');
    },
    onError: (err) => {
      triggerHaptic('error');
      const norm = normalizeApiError(err);
      setDeleteErr(norm?.message || err?.message || 'Could not delete account.');
    },
  });

  return (
    <ScreenContainer
      scroll
      keyboardAware
      header={<Header title="Account & export" showBack />}
      contentContainerStyle={{ gap: spacing.base, paddingBottom: 48 }}
    >
      {/* Email Card */}
      <Card variant="solid" elevation="sm" padding={16} style={{ gap: 12 }}>
        <View style={styles.titleRow}>
          <Mail size={18} color={colors.brandDark} />
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
            Email address
          </Text>
        </View>
        <Input
          label="Email"
          value={newEmail}
          onChangeText={setNewEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {isLocalUser ? (
          <Input
            label="Current password (to confirm)"
            value={emailPassword}
            onChangeText={setEmailPassword}
            secureTextEntry
          />
        ) : null}
        <Button
          title="Update email"
          variant="secondary"
          size="md"
          fullWidth
          loading={emailMutation.isPending}
          disabled={!newEmail.trim() || newEmail.trim().toLowerCase() === (user?.email || '').toLowerCase()}
          onPress={() => emailMutation.mutate()}
        />
      </Card>

      {/* Password Card */}
      {isLocalUser ? (
        <Card variant="solid" elevation="sm" padding={16} style={{ gap: 12 }}>
          <View style={styles.titleRow}>
            <KeyRound size={18} color={colors.ink} />
            <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
              Change password
            </Text>
          </View>
          <Input
            label="Current password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
          />
          <Input
            label="New password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
          />
          <Input
            label="Confirm new password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
          />
          <Button
            title="Update password"
            variant="secondary"
            size="md"
            fullWidth
            loading={passwordMutation.isPending}
            disabled={!currentPassword || !newPassword || !confirmPassword}
            onPress={() => passwordMutation.mutate()}
          />
        </Card>
      ) : null}

      {/* Data Export Card */}
      <Card variant="solid" elevation="sm" padding={16} style={{ gap: 12 }}>
        <View style={styles.titleRow}>
          <Download size={18} color={colors.brandDark} />
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
            Export my data
          </Text>
        </View>
        <Text variant="caption" color={colors.inkMuted}>
          Download a complete portable backup of your transactions, budgets, goals, bills, and memories.
        </Text>
        <View style={styles.exportRow}>
          <Button
            title="Export JSON"
            variant="secondary"
            size="md"
            style={{ flex: 1 }}
            loading={exportingFormat === 'json'}
            disabled={Boolean(exportingFormat)}
            onPress={() => handleExport('json')}
          />
          <Button
            title="Export CSV"
            variant="secondary"
            size="md"
            style={{ flex: 1 }}
            loading={exportingFormat === 'csv'}
            disabled={Boolean(exportingFormat)}
            onPress={() => handleExport('csv')}
          />
        </View>
      </Card>

      {/* Danger Zone */}
      <Card
        variant="solid"
        elevation="sm"
        padding={16}
        style={{ gap: 10, borderColor: '#F6C2C1', backgroundColor: '#FDF2F2' }}
      >
        <View style={styles.titleRow}>
          <Trash2 size={18} color={colors.danger} />
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.danger }}>
            Danger zone
          </Text>
        </View>
        <Text variant="caption" color={colors.inkMuted}>
          Permanently erase your account, transactions, budgets, goals, statements, and AI memories. This cannot be undone.
        </Text>
        <Button
          title="Delete account"
          variant="danger"
          size="md"
          fullWidth
          onPress={() => {
            setDeleteErr('');
            setDeleteConfirmText('');
            setDeletePassword('');
            deleteSheetRef.current?.present();
          }}
        />
      </Card>

      <Sheet
        ref={deleteSheetRef}
        snapPoints={[isLocalUser ? '56%' : '46%']}
        title="Permanently delete account?"
        subtitle="Everything stored on Nemo AI servers will be deleted immediately."
      >
        <View style={{ gap: 12 }}>
          <Input
            label='Type "DELETE" to confirm'
            value={deleteConfirmText}
            onChangeText={(t) => {
              setDeleteConfirmText(t);
              if (deleteErr) setDeleteErr('');
            }}
            autoCapitalize="characters"
            placeholder="DELETE"
          />
          {isLocalUser ? (
            <Input
              label="Account password"
              value={deletePassword}
              onChangeText={(t) => {
                setDeletePassword(t);
                if (deleteErr) setDeleteErr('');
              }}
              secureTextEntry
            />
          ) : null}
          {deleteErr ? (
            <Text variant="caption" color={colors.danger}>
              {deleteErr}
            </Text>
          ) : null}
          <Button
            title="Permanently delete everything"
            variant="danger"
            size="lg"
            fullWidth
            loading={deleteMutation.isPending}
            disabled={deleteMutation.isPending}
            onPress={() => deleteMutation.mutate()}
          />
        </View>
      </Sheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exportRow: {
    flexDirection: 'row',
    gap: 10,
  },
});
