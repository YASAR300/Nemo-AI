import { requireOptionalNativeModule } from 'expo';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { FileUp, Lock, ShieldCheck, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { normalizeApiError, statementApi } from '@/api';
import { Nemo } from '@/components/nemo';
import { Badge, Button, Card, Header, ScreenContainer, Text, showToast } from '@/components/ui';
import {
  MAX_PDF_BYTES,
  StatementErrorState,
  StatementPreviewCard,
  StatementProcessingView,
} from '@/features/statement';
import { useAuthStore } from '@/store/authStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useStatementStore } from '@/store/useStatementStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { ensureNotificationPermissions } from '@/utils/notifications';

export default function StatementUploadScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const from = typeof params.from === 'string' ? params.from : 'money';

  const { colors, fonts, spacing } = useTheme();
  const authStatus = useAuthStore((s) => s.status);
  const setOnboardingChapter = useOnboardingStore((s) => s.goToChapter);

  const activeStatement = useStatementStore((s) => s.activeStatement);
  const activeStatementId = useStatementStore((s) => s.activeStatementId);
  const startPolling = useStatementStore((s) => s.startPolling);
  const clearActiveStatement = useStatementStore((s) => s.clearActiveStatement);
  const setScreenFocused = useStatementStore((s) => s.setScreenFocused);

  const [selectedFile, setSelectedFile] = useState(null);
  const [pageCount, setPageCount] = useState(null);
  const [password, setPassword] = useState('');
  const [showPasswordField, setShowPasswordField] = useState(false);

  const [phase, setPhase] = useState('pick'); // 'pick' | 'preview' | 'processing' | 'error'
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submittingUpload, setSubmittingUpload] = useState(false);
  const [errorState, setErrorState] = useState({ code: null, message: null });

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      return () => setScreenFocused(false);
    }, [setScreenFocused])
  );

  // If a statement is already processing when returning to this screen, resume showing it
  useEffect(() => {
    if (!activeStatement) return;
    if (activeStatement.status === 'parsing') {
      setPhase('processing');
    } else if (activeStatement.status === 'ready_for_review') {
      const id = activeStatement.id;
      clearActiveStatement();
      router.replace(`/statement/${id}?from=${from}`);
    } else if (activeStatement.status === 'failed') {
      setErrorState({
        code: activeStatement.errorCode || 'EXTRACTION_FAILED',
        message: activeStatement.errorMessage,
      });
      setPhase('error');
    }
  }, [activeStatement, clearActiveStatement, from, router]);

  const handlePickDocument = async () => {
    triggerHaptic('tap');
    const pickerAvailable =
      Platform.OS === 'web' || Boolean(requireOptionalNativeModule('ExpoDocumentPicker'));
    if (!pickerAvailable) {
      triggerHaptic('warning');
      showToast.info(
        'Rebuild dev client required',
        'Run eas build --profile development --platform android to enable PDF picker & viewer.'
      );
      return;
    }
    try {
      const DocumentPicker = require('expo-document-picker');
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const name = asset.name || 'statement.pdf';
      const mime = String(asset.mimeType || '').toLowerCase();
      const isPdf = mime === 'application/pdf' || mime === 'application/x-pdf' || name.toLowerCase().endsWith('.pdf');

      if (!isPdf) {
        triggerHaptic('error');
        setErrorState({
          code: 'NOT_A_PDF',
          message: 'Please select a .pdf bank statement file.',
        });
        setPhase('error');
        return;
      }

      if (asset.size && asset.size > MAX_PDF_BYTES) {
        triggerHaptic('error');
        setErrorState({
          code: 'FILE_TOO_LARGE',
          message: 'This file is larger than 10 MB. Try exporting a 1–3 month statement PDF.',
        });
        setPhase('error');
        return;
      }

      clearActiveStatement();
      setSelectedFile({
        uri: asset.uri,
        name,
        size: asset.size || 0,
        mimeType: asset.mimeType || 'application/pdf',
      });
      setPageCount(null);
      setPassword('');
      setShowPasswordField(false);
      setErrorState({ code: null, message: null });
      setPhase('preview');
      triggerHaptic('success');
    } catch {
      showToast.error('Could not open file picker', 'Please try selecting your PDF again.');
    }
  };

  const handleStartUpload = async () => {
    if (!selectedFile || submittingUpload) return;
    triggerHaptic('tap');
    setSubmittingUpload(true);
    setUploadProgress(0);
    setPhase('processing');
    setErrorState({ code: null, message: null });

    ensureNotificationPermissions().catch(() => {});

    try {
      const stmt = await statementApi.uploadStatement({
        fileUri: selectedFile.uri,
        fileName: selectedFile.name,
        mimeType: selectedFile.mimeType,
        password: password.trim() || undefined,
        onUploadProgress: (pct) => setUploadProgress(pct),
      });
      setUploadProgress(100);
      startPolling(stmt);
    } catch (err) {
      const normalized = normalizeApiError(err);
      triggerHaptic('error');
      setErrorState({
        code: normalized.code || 'EXTRACTION_FAILED',
        message: normalized.message,
      });
      setPhase('error');
    } finally {
      setSubmittingUpload(false);
    }
  };

  const handleRetryPassword = async () => {
    if (!password.trim()) return;
    triggerHaptic('tap');

    // If server kept statement temp file for password retry, unlock in place
    if (activeStatementId) {
      setSubmittingUpload(true);
      setPhase('processing');
      try {
        const stmt = await statementApi.retryWithPassword(activeStatementId, password.trim());
        startPolling(stmt);
        return;
      } catch (err) {
        const norm = normalizeApiError(err);
        if (norm.code !== 'STATEMENT_FILE_EXPIRED') {
          setErrorState({ code: norm.code, message: norm.message });
          setPhase('error');
          return;
        }
      } finally {
        setSubmittingUpload(false);
      }
    }

    if (selectedFile) {
      await handleStartUpload();
    } else {
      handlePickDocument();
    }
  };

  const handleEnterManually = () => {
    triggerHaptic('select');
    clearActiveStatement();
    if (from === 'onboarding' || authStatus === 'onboarding') {
      setOnboardingChapter(2); // Monthly expenses manual entry
      router.replace('/(onboarding)');
    } else {
      router.replace('/(tabs)/money');
    }
  };

  const handleContinueInBackground = () => {
    triggerHaptic('select');
    showToast.info('Processing in background', 'Nemo will notify you as soon as your statement is ready.');
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(authStatus === 'onboarding' ? '/(onboarding)' : '/(tabs)/money');
    }
  };

  const handleTryAnotherFile = () => {
    clearActiveStatement();
    setSelectedFile(null);
    setPassword('');
    setErrorState({ code: null, message: null });
    setPhase('pick');
    handlePickDocument();
  };

  return (
    <ScreenContainer
      keyboardAware
      header={
        <Header
          title="Bank Statement"
          subtitle="Upload PDF -> Extract -> Review"
          showBack
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace(authStatus === 'onboarding' ? '/(onboarding)' : '/(tabs)/money');
          }}
        />
      }
      contentContainerStyle={{ gap: spacing.lg }}
    >
      {phase === 'pick' ? (
        <View style={styles.stack}>
          <Card variant="gradient" padding={22} elevation="md">
            <View style={styles.pickHero}>
              <Nemo expression="scanning" size={104} />
              <Badge label="PDF Extraction • Max 10 MB" tone="brand" dot />
              <Text variant="h2" align="center" style={{ fontFamily: fonts.displayBold }}>
                Turn your bank PDF into instant clarity
              </Text>
              <Text variant="bodySmall" muted align="center" style={{ lineHeight: 20 }}>
                Drop an e-statement from HDFC, ICICI, SBI, Axis, Kotak or any bank. Nemo cleans UPI narrations and categorises spending automatically.
              </Text>

              <View style={styles.trustList}>
                <View style={styles.trustItem}>
                  <ShieldCheck size={15} color={colors.brandDark} />
                  <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold }}>
                    Review & edit every transaction before importing
                  </Text>
                </View>
                <View style={styles.trustItem}>
                  <Lock size={15} color={colors.brandDark} />
                  <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold }}>
                    Supports password-protected bank PDFs
                  </Text>
                </View>
                <View style={styles.trustItem}>
                  <Sparkles size={15} color={colors.brandDark} />
                  <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold }}>
                    Detects recurring bills, rent & subscriptions
                  </Text>
                </View>
              </View>
            </View>
          </Card>

          <Button
            title="Choose Statement PDF"
            size="lg"
            fullWidth
            leftIcon={<FileUp size={18} color={colors.white} />}
            onPress={handlePickDocument}
            accessibilityLabel="Choose PDF bank statement from device"
          />
        </View>
      ) : null}

      {phase === 'preview' && selectedFile ? (
        <StatementPreviewCard
          file={selectedFile}
          pageCount={pageCount}
          onPageCountDetected={setPageCount}
          password={password}
          onChangePassword={setPassword}
          showPasswordField={showPasswordField}
          onTogglePasswordField={() => setShowPasswordField((v) => !v)}
          onChangeFile={handlePickDocument}
          onUpload={handleStartUpload}
          uploading={submittingUpload}
        />
      ) : null}

      {phase === 'processing' ? (
        <StatementProcessingView
          uploadProgress={uploadProgress}
          currentStage={activeStatement?.stage || (uploadProgress < 100 ? 'uploading' : 'reading_pages')}
          fileName={selectedFile?.name || activeStatement?.fileName}
          onContinueInBackground={handleContinueInBackground}
        />
      ) : null}

      {phase === 'error' ? (
        <StatementErrorState
          errorCode={errorState.code}
          errorMessage={errorState.message}
          password={password}
          onChangePassword={setPassword}
          onSubmitPassword={handleRetryPassword}
          submittingPassword={submittingUpload}
          onTryAnotherFile={handleTryAnotherFile}
          onEnterManually={handleEnterManually}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 16,
  },
  pickHero: {
    alignItems: 'center',
    gap: 10,
  },
  trustList: {
    width: '100%',
    gap: 7,
    marginTop: 6,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
