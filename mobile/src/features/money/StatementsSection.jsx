import {
  CheckCircle2,
  ChevronRight,
  FileText,
  FileUp,
  Landmark,
  Plus,
  Sparkles,
} from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Nemo } from '@/components/nemo';
import { Badge, Button, Card, SkeletonRow, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const LIGHT_BLACK = '#22272B';

const STATUS_BADGE = {
  parsing: { label: 'Processing', tone: 'warning' },
  ready_for_review: { label: 'Ready to review', tone: 'brand' },
  confirmed: { label: 'Imported', tone: 'success' },
  failed: { label: 'Needs attention', tone: 'danger' },
};

function formatPeriod(start, end) {
  if (!start || !end) return null;
  const fmt = (s) => {
    const d = new Date(`${String(s).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return String(s).slice(0, 10);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };
  return `${fmt(start)} – ${fmt(end)}`;
}

/**
 * Interactive bank statements hub with smart scanner empty card and rich summary cards.
 */
export const StatementsSection = memo(function StatementsSection({
  currency = 'INR',
  statements = [],
  isLoading = false,
  onUploadPress,
  onOpenStatement,
}) {
  const { colors, fonts } = useTheme();

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.sectionHeader}>
        <View style={styles.titleCluster}>
          <Text variant="h3">Bank statements</Text>
          <Badge label={`${statements.length}`} tone="neutral" />
        </View>
        <Pressable
          onPress={() => {
            triggerHaptic('tap');
            onUploadPress?.();
          }}
          style={styles.addPill}
          accessibilityRole="button"
          accessibilityLabel="Import bank statement PDF"
        >
          <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: '#FFFFFF' }}>
            Import PDF
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <Card variant="solid" elevation="sm" padding={16}>
          <View style={{ gap: 10 }}>
            <SkeletonRow />
            <SkeletonRow />
          </View>
        </Card>
      ) : statements.length === 0 ? (
        <Card variant="solid" elevation="sm" padding={18}>
          <View style={styles.emptyTop}>
            <View style={[styles.nemoBadge, { backgroundColor: colors.brandSoft }]}>
              <Nemo expression="scanning" size={58} showShadow={false} interactive={false} />
            </View>
            <View style={{ flex: 1 }}>
              <Badge label="AI PDF Extractor" tone="brand" dot />
              <Text
                style={{
                  fontFamily: fonts.displaySemiBold,
                  fontSize: 16,
                  color: '#16191D',
                  marginTop: 6,
                }}
              >
                Drop a statement, unlock real numbers
              </Text>
            </View>
          </View>

          <View style={[styles.perksBox, { backgroundColor: colors.surfaceMuted }]}>
            {[
              'Reads Indian bank PDFs (HDFC, SBI, ICICI, Axis, Kotak)',
              'Auto-categorises UPI, NEFT, cards & recurring bills',
              'Never alters estimates until you confirm the review',
            ].map((line) => (
              <View key={line} style={styles.perkRow}>
                <CheckCircle2 size={14} color={colors.success} />
                <Text variant="caption" color={colors.ink} style={{ flex: 1 }}>
                  {line}
                </Text>
              </View>
            ))}
          </View>

          <Button
            title="Upload Statement PDF"
            size="md"
            fullWidth
            leftIcon={<FileUp size={17} color="#FFFFFF" />}
            onPress={() => {
              triggerHaptic('tap');
              onUploadPress?.();
            }}
            style={{ marginTop: 14 }}
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {statements.map((stmt) => {
            const badge = STATUS_BADGE[stmt.status] || { label: stmt.status, tone: 'neutral' };
            const summary = stmt.summary || {};
            const txCount = Number(summary.transactionCount || 0);
            const moneyIn = Number(summary.moneyIn || 0);
            const moneyOut = Number(summary.moneyOut || 0);
            const period = formatPeriod(stmt.periodStart, stmt.periodEnd);

            return (
              <Pressable
                key={stmt.id}
                onPress={() => {
                  triggerHaptic('tap');
                  onOpenStatement?.(stmt.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Open statement ${stmt.bankName || stmt.fileName}`}
              >
                <Card variant="solid" elevation="sm" padding={15}>
                  <View style={styles.stmtTopRow}>
                    <View style={[styles.bankTile, { backgroundColor: colors.surfaceMuted }]}>
                      {stmt.bankName ? (
                        <Landmark size={18} color={LIGHT_BLACK} />
                      ) : (
                        <FileText size={18} color={LIGHT_BLACK} />
                      )}
                    </View>

                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: fonts.bodyBold,
                          fontSize: 14.5,
                          color: '#16191D',
                        }}
                      >
                        {stmt.bankName || stmt.fileName}
                        {stmt.accountLast4 ? ` · ••${stmt.accountLast4}` : ''}
                      </Text>
                      <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                        {period || stmt.fileName}
                      </Text>
                    </View>

                    <Badge label={badge.label} tone={badge.tone} />
                  </View>

                  {txCount > 0 ? (
                    <View style={[styles.stmtMetrics, { backgroundColor: colors.surfaceMuted }]}>
                      <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.success }}>
                        +{formatCurrency(moneyIn, { currency, compact: true })} in
                      </Text>
                      <Text variant="caption" color={colors.inkMuted}>
                        ·
                      </Text>
                      <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#16191D' }}>
                        -{formatCurrency(moneyOut, { currency, compact: true })} out
                      </Text>
                      <Text variant="caption" color={colors.inkMuted}>
                        · {txCount} txns
                      </Text>
                      <View style={styles.openCue}>
                        <Sparkles size={11} color={LIGHT_BLACK} />
                        <ChevronRight size={14} color={LIGHT_BLACK} />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.fallbackFooter}>
                      <Text variant="caption" color={colors.inkMuted}>
                        Tap to view progress & review details
                      </Text>
                      <ChevronRight size={15} color={colors.inkMuted} />
                    </View>
                  )}
                </Card>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: LIGHT_BLACK,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  emptyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  nemoBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  perksBox: {
    borderRadius: 14,
    padding: 12,
    gap: 8,
    marginTop: 14,
  },
  perkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stmtTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  bankTile: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stmtMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
  },
  openCue: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  fallbackFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
});
