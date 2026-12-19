import { Eye, FileText, Lock, RefreshCw, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Button, Card, Input, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { formatFileSize } from './constants';
import { isNativePdfAvailable, PdfViewerModal } from './PdfViewerModal';

/**
 * Preview card for a selected PDF bank statement: first-page thumbnail, page count,
 * size, full-screen viewer modal, optional password field, and upload/change CTAs.
 */
export function StatementPreviewCard({
  file,
  pageCount,
  onPageCountDetected,
  password,
  onChangePassword,
  showPasswordField,
  onTogglePasswordField,
  onChangeFile,
  onUpload,
  uploading,
}) {
  const { colors, fonts, radius, shadows } = useTheme();
  const [viewerOpen, setViewerOpen] = useState(false);
  const canRenderPdf = isNativePdfAvailable();

  let PdfComponent = null;
  if (canRenderPdf) {
    try {
      PdfComponent = require('react-native-pdf').default;
    } catch {
      PdfComponent = null;
    }
  }

  return (
    <View style={styles.wrap}>
      <Card padding={16} elevation="md">
        <View style={styles.cardInner}>
          {/* Tappable First Page Thumbnail */}
          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              setViewerOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Open full screen PDF preview"
            style={[
              styles.thumbBox,
              shadows.sm,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            {PdfComponent && file?.uri ? (
              <PdfComponent
                source={{ uri: file.uri, cache: false }}
                page={1}
                singlePage
                password={password || undefined}
                style={styles.thumbPdf}
                onLoadComplete={(pages) => {
                  if (pages > 0) onPageCountDetected?.(pages);
                }}
                onError={() => {
                  // Password-protected PDFs fail thumbnail render until unlocked — handled gracefully
                }}
              />
            ) : (
              <View style={styles.thumbFallback}>
                <View style={[styles.docIconCircle, { backgroundColor: colors.brandSoft }]}>
                  <FileText size={26} color={colors.brandDark} />
                </View>
                <Text variant="caption" muted align="center">
                  PDF Ready
                </Text>
              </View>
            )}
            <View style={[styles.expandPill, { backgroundColor: 'rgba(18, 55, 42, 0.85)' }]}>
              <Eye size={11} color="#FFFFFF" />
              <Text variant="caption" style={{ color: '#FFFFFF', fontSize: 10 }}>
                Preview
              </Text>
            </View>
          </Pressable>

          {/* File Metadata */}
          <View style={styles.metaCol}>
            <Badge label="PDF Selected" tone="success" dot />
            <Text variant="h3" numberOfLines={2} style={{ fontFamily: fonts.displaySemiBold }}>
              {file.name}
            </Text>
            <View style={styles.metaPills}>
              <View style={[styles.metaChip, { backgroundColor: colors.surfaceMuted }]}>
                <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold }}>
                  {formatFileSize(file.size)}
                </Text>
              </View>
              <View style={[styles.metaChip, { backgroundColor: colors.surfaceMuted }]}>
                <Text variant="caption" style={{ fontFamily: fonts.bodySemiBold }}>
                  {pageCount ? `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}` : 'Ready'}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                triggerHaptic('select');
                onTogglePasswordField?.();
              }}
              hitSlop={6}
              style={styles.pwdToggle}
            >
              <Lock size={13} color={colors.brandDark} />
              <Text variant="caption" style={{ color: colors.brandDark, fontFamily: fonts.bodySemiBold }}>
                {showPasswordField ? 'Hide password' : 'PDF has a password?'}
              </Text>
            </Pressable>
          </View>
        </View>

        {showPasswordField ? (
          <View style={styles.pwdBox}>
            <Input
              label="PDF Password (optional)"
              value={password}
              onChangeText={onChangePassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="e.g. DDMMYYYY or Customer ID"
              leftIcon={<Lock size={17} color={colors.inkMuted} />}
            />
          </View>
        ) : null}
      </Card>

      <View style={styles.actions}>
        <Button
          title="Upload & Extract"
          size="lg"
          fullWidth
          loading={uploading}
          leftIcon={<Upload size={18} color={colors.white} />}
          onPress={onUpload}
          accessibilityLabel="Upload and extract bank statement"
        />
        <Button
          title="Change file"
          variant="secondary"
          size="md"
          fullWidth
          disabled={uploading}
          leftIcon={<RefreshCw size={16} color={colors.ink} />}
          onPress={onChangeFile}
          accessibilityLabel="Pick a different PDF file"
        />
      </View>

      <PdfViewerModal
        visible={viewerOpen}
        uri={file?.uri}
        fileName={file?.name}
        password={password}
        onClose={() => setViewerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 16,
  },
  cardInner: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  thumbBox: {
    width: 96,
    height: 126,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbPdf: {
    width: 96,
    height: 126,
    backgroundColor: '#FFFFFF',
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 8,
  },
  docIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandPill: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  metaCol: {
    flex: 1,
    gap: 8,
    alignItems: 'flex-start',
  },
  metaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pwdToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  pwdBox: {
    marginTop: 14,
  },
  actions: {
    gap: 10,
  },
});
