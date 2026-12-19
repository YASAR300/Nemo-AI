import { AlertTriangle, CheckCircle2, ShieldAlert, Sparkles } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Card, CategoryIcon, ProgressBar, ProgressRing, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

const LIGHT_BLACK = '#22272B';

function CategoryChartBlock({ block, currency }) {
  const { colors, fonts } = useTheme();
  const categories = Array.isArray(block.categories) ? block.categories : [];
  if (categories.length === 0) return null;

  const maxAmount = Math.max(...categories.map((c) => Number(c.amount || 0)), 1);

  return (
    <Card variant="solid" elevation="sm" padding={14} style={{ borderColor: colors.border }}>
      <View style={styles.blockHeader}>
        <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 13, color: '#16191D' }}>
          {block.title || 'Spending breakdown'}
        </Text>
        <Badge
          label={formatCurrency(block.total || 0, { currency, compact: true })}
          tone="neutral"
        />
      </View>

      {/* Stacked visual distribution bar */}
      <View style={[styles.stackedBar, { backgroundColor: colors.surfaceMuted }]}>
        {categories.map((cat) => {
          const share = Math.max(Number(cat.share || 0), 4);
          return (
            <View
              key={cat.slug || cat.name}
              style={{
                flex: share,
                height: '100%',
                backgroundColor: cat.color || colors.brand,
              }}
            />
          );
        })}
      </View>

      <View style={{ gap: 10, marginTop: 10 }}>
        {categories.map((cat) => (
          <View key={cat.slug || cat.name} style={styles.catRow}>
            <CategoryIcon slug={cat.slug} color={cat.color} size={28} />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.catLabelRow}>
                <Text
                  style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#16191D' }}
                  numberOfLines={1}
                >
                  {cat.name}
                </Text>
                <Text tabular style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#16191D' }}>
                  {formatCurrency(cat.amount || 0, { currency })}
                </Text>
              </View>
              <ProgressBar
                progress={Number(cat.amount || 0) / maxAmount}
                height={6}
                color={cat.color || colors.brand}
              />
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

function BudgetStatusBlock({ block, currency }) {
  const { colors, fonts } = useTheme();
  const categories = Array.isArray(block.categories) ? block.categories : [];
  const ratio = Number(block.totalAmount) > 0 ? Number(block.totalSpent || 0) / Number(block.totalAmount) : 0;

  return (
    <Card variant="solid" elevation="sm" padding={14} style={{ borderColor: colors.border }}>
      <View style={styles.blockHeader}>
        <View>
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 13, color: '#16191D' }}>
            Budget status ({block.month || 'Current'})
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            Spent {formatCurrency(block.totalSpent || 0, { currency })} of{' '}
            {formatCurrency(block.totalAmount || 0, { currency })}
          </Text>
        </View>
        <Badge
          label={`${Math.round(Number(block.pctUsed || ratio * 100))}%`}
          tone={ratio > 1 ? 'danger' : ratio >= 0.8 ? 'warning' : 'success'}
        />
      </View>

      <ProgressBar progress={ratio} height={8} autoStatus style={{ marginTop: 8 }} />

      {categories.length > 0 ? (
        <View style={{ gap: 10, marginTop: 12 }}>
          {categories.map((cat) => {
            const cRatio = Number(cat.allocated) > 0 ? Number(cat.spent || 0) / Number(cat.allocated) : 0;
            return (
              <View key={cat.slug || cat.name} style={{ gap: 4 }}>
                <View style={styles.catLabelRow}>
                  <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#16191D' }}>
                    {cat.name}
                  </Text>
                  <Text tabular style={{ fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.inkMuted }}>
                    {formatCurrency(cat.spent || 0, { currency, compact: true })} /{' '}
                    {formatCurrency(cat.allocated || 0, { currency, compact: true })}
                  </Text>
                </View>
                <ProgressBar progress={cRatio} height={6} autoStatus />
                {cat.willExceedDayLabel ? (
                  <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 10, color: colors.warning }}>
                    Projected to exceed around {cat.willExceedDayLabel}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

function GoalProgressBlock({ block, currency }) {
  const { colors, fonts } = useTheme();
  const goals = Array.isArray(block.goals) ? block.goals : [];
  if (goals.length === 0) return null;

  return (
    <Card variant="solid" elevation="sm" padding={14} style={{ borderColor: colors.border }}>
      <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 13, color: '#16191D', marginBottom: 10 }}>
        Savings goals
      </Text>
      <View style={{ gap: 10 }}>
        {goals.map((g) => (
          <View key={g.id || g.name} style={styles.goalRow}>
            <ProgressRing
              progress={Number(g.progress || 0)}
              size={44}
              strokeWidth={5}
              color={g.color || colors.brand}
            >
              <Text style={{ fontSize: 14 }}>{g.icon || '🎯'}</Text>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: '#16191D' }}>
                {g.name}
              </Text>
              <Text tabular variant="caption" color={colors.inkMuted}>
                {formatCurrency(g.currentAmount || 0, { currency, compact: true })} /{' '}
                {formatCurrency(g.targetAmount || 0, { currency, compact: true })}
              </Text>
            </View>
            <Badge
              label={g.status === 'completed' ? 'Reached' : g.onTrack ? 'On track' : 'Needs boost'}
              tone={g.status === 'completed' ? 'success' : g.onTrack ? 'brand' : 'warning'}
            />
          </View>
        ))}
      </View>
    </Card>
  );
}

function AffordabilityVerdictBlock({ block, currency }) {
  const { colors, fonts } = useTheme();
  const verdict = block.verdict || 'caution';

  const toneMap = {
    yes: {
      bg: '#EFFAF3',
      border: '#BDE8CE',
      accent: colors.success,
      label: 'Comfortable fit',
      Icon: CheckCircle2,
      gaugeRatio: 0.28,
    },
    caution: {
      bg: '#FEF8EB',
      border: '#F7DDA4',
      accent: colors.warning,
      label: 'Tight squeeze',
      Icon: AlertTriangle,
      gaugeRatio: 0.68,
    },
    no: {
      bg: '#FDF2F2',
      border: '#F6C2C1',
      accent: colors.danger,
      label: 'Over safe limit',
      Icon: ShieldAlert,
      gaugeRatio: 1,
    },
  };

  const cfg = toneMap[verdict] || toneMap.caution;
  const VerdictIcon = cfg.Icon;

  return (
    <Card
      variant="solid"
      elevation="sm"
      padding={14}
      style={{ backgroundColor: cfg.bg, borderColor: cfg.border }}
    >
      <View style={styles.blockHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <VerdictIcon size={18} color={cfg.accent} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 13, color: '#16191D' }}>
              {cfg.label}
            </Text>
            <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
              {block.description || 'Planned spend'} ·{' '}
              {formatCurrency(block.amount || 0, { currency })}
            </Text>
          </View>
        </View>
        <Badge
          label={block.basis === 'actual' ? 'Actual' : 'Estimate'}
          tone={verdict === 'no' ? 'danger' : verdict === 'yes' ? 'success' : 'warning'}
          icon={block.basis === 'estimate' ? <Sparkles size={10} color={LIGHT_BLACK} /> : null}
        />
      </View>

      {/* Visual affordability gauge */}
      <View style={[styles.gaugeTrack, { backgroundColor: '#FFFFFF' }]}>
        <View
          style={{
            width: `${Math.round(cfg.gaugeRatio * 100)}%`,
            height: '100%',
            borderRadius: 99,
            backgroundColor: cfg.accent,
          }}
        />
      </View>

      <View style={styles.verdictStatsRow}>
        <View>
          <Text variant="caption" color={colors.inkMuted}>
            Safe before
          </Text>
          <Text tabular style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: '#16191D' }}>
            {formatCurrency(block.safeBefore || 0, { currency })}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="caption" color={colors.inkMuted}>
            Safe after ({block.daysLeft || 0}d left)
          </Text>
          <Text
            tabular
            style={{
              fontFamily: fonts.displaySemiBold,
              fontSize: 13,
              color: Number(block.safeAfter) < 0 ? colors.danger : '#16191D',
            }}
          >
            {formatCurrency(block.safeAfter || 0, { currency })}
          </Text>
        </View>
      </View>
    </Card>
  );
}

/**
 * Renders structured interactive rich blocks embedded inside Nemo chat responses.
 */
export const ChatRichBlocks = memo(function ChatRichBlocks({ blocks = [], currency = 'INR' }) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      {blocks.map((block, index) => {
        const key = `${block.type || 'block'}-${index}`;
        if (block.type === 'category_chart') {
          return <CategoryChartBlock key={key} block={block} currency={currency} />;
        }
        if (block.type === 'budget_status') {
          return <BudgetStatusBlock key={key} block={block} currency={currency} />;
        }
        if (block.type === 'goal_progress') {
          return <GoalProgressBlock key={key} block={block} currency={currency} />;
        }
        if (block.type === 'affordability_verdict') {
          return <AffordabilityVerdictBlock key={key} block={block} currency={currency} />;
        }
        return null;
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
    marginTop: 8,
  },
  blockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stackedBar: {
    height: 8,
    borderRadius: 99,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
    marginTop: 10,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  catLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gaugeTrack: {
    height: 8,
    borderRadius: 99,
    overflow: 'hidden',
    marginTop: 10,
  },
  verdictStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
});
