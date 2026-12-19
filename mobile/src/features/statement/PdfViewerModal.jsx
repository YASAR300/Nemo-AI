import { FileText, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, TurboModuleRegistry, UIManager, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Text } from '@/components/ui';
import { useTheme } from '@/theme';

export function isNativePdfAvailable() {
  if (Platform.OS === 'web') return false;
  const hasBlob = Boolean(
    TurboModuleRegistry.get('ReactNativeBlobUtil') || TurboModuleRegistry.get('RNFetchBlob')
  );
  const hasPdfView = Boolean(
    UIManager.getViewManagerConfig?.('RNPDFPdfView') ||
      UIManager.getViewManagerConfig?.('RCTPdf')
  );
  return hasBlob && hasPdfView;
}

export function PdfViewerModal({ visible, uri, fileName, password, onClose }) {
  const { colors, fonts } = useTheme();
  const [pageInfo, setPageInfo] = useState({ page: 1, total: 1 });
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
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.titleWrap}>
            <Text variant="h3" numberOfLines={1} style={{ fontFamily: fonts.displaySemiBold }}>
              {fileName || 'Statement Preview'}
            </Text>
            <Badge label={`Page ${pageInfo.page} of ${pageInfo.total}`} tone="neutral" />
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close full screen PDF preview"
            style={[
              styles.closeBtn,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
            ]}
          >
            <X size={18} color={colors.ink} />
          </Pressable>
        </View>

        {PdfComponent && uri ? (
          <PdfComponent
            source={{ uri, cache: false }}
            password={password || undefined}
            style={styles.pdf}
            onLoadComplete={(total) => setPageInfo((p) => ({ ...p, total: total || 1 }))}
            onPageChanged={(page, total) => setPageInfo({ page, total: total || 1 })}
          />
        ) : (
          <View style={styles.fallback}>
            <FileText size={42} color={colors.brandDark} />
            <Text variant="h3" align="center">
              Rebuild dev client for full PDF preview
            </Text>
            <Text variant="bodySmall" muted align="center">
              Your file is selected and ready to upload cleanly to Nemo AI.
            </Text>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdf: {
    flex: 1,
    width: '100%',
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
});
