import { useMutation, useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  Bell,
  Brain,
  ChevronRight,
  Database,
  Info,
  LogOut,
  MessageSquare,
  Palette,
  Pencil,
  ShieldCheck,
  Sliders,
  Sparkles,
  Wallet,
} from 'lucide-react-native';
import { MotiView } from 'moti';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { profileApi, queryKeys } from '@/api';
import { Nemo } from '@/components/nemo';
import { NEMO_ASSETS } from '@/components/nemo/nemoAssets';
import { Badge, Button, Card, Divider, ListItem, ScreenContainer, Sheet, Text, showToast } from '@/components/ui';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useAuthStore } from '@/store/authStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const EXPRESSION_OPTIONS = [
  { key: 'happy', label: 'Happy' },
  { key: 'wave', label: 'Wave' },
  { key: 'saving', label: 'Saver' },
  { key: 'thinking', label: 'Thinker' },
  { key: 'celebrating', label: 'Party' },
  { key: 'wink', label: 'Wink' },
  { key: 'surprised', label: 'Surprised' },
  { key: 'sleeping', label: 'Chill' },
];

export default function MeTabScreen() {
  const { colors, fonts, radius, shadows, spacing } = useTheme();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const logOut = useAuthStore((s) => s.logOut);
  const avatarExpression = usePreferencesStore((s) => s.avatarExpression);
  const themePreference = usePreferencesStore((s) => s.themePreference);
  const updatePrefs = usePreferencesStore((s) => s.updatePrefs);

  const exprSheetRef = useRef(null);
  const logoutSheetRef = useRef(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const currency = profile?.currency || 'INR';

  const { data: fp } = useQuery({
    queryKey: queryKeys.profile.financial,
    queryFn: () => profileApi.getFinancialProfile(),
  });

  const avatarMutation = useMutation({
    mutationFn: (expr) => profileApi.updateProfile({ avatarExpression: expr }),
    onMutate: (expr) => {
      updatePrefs({ avatarExpression: expr });
      if (profile) setProfile({ ...profile, avatarExpression: expr });
    },
    onSuccess: (res) => {
      if (res?.profile) setProfile(res.profile);
      showToast.success('Mood updated');
    },
    onError: () => {
      showToast.error('Could not save expression');
    },
  });

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    triggerHaptic('warning');
    try {
      await logOut();
    } finally {
      setLoggingOut(false);
    }
  };

  const monthlyIncomeEst = Number(fp?.computed?.monthlyIncome?.amount || 0);
  const savingsVal = Number(fp?.savings?.currentSavings ?? profile?.currentSavings ?? 0);
  const appVersion = Constants.expoConfig?.version || '1.0.0';

  const bentoRows = [
    [
      {
        title: 'Financial setup',
        sub: 'Bills, debts & chapters',
        Icon: Wallet,
        tint: '#E8F7EF',
        iconColor: '#12372A',
        route: '/settings/financial',
      },
      {
        title: 'Notifications',
        sub: 'Alerts & quiet hours',
        Icon: Bell,
        tint: '#FEF4E6',
        iconColor: '#B56B09',
        route: '/settings/notifications',
      },
    ],
    [
      {
        title: 'AI memory',
        sub: 'What Nemo knows',
        Icon: Brain,
        tint: '#EDF2FF',
        iconColor: '#2B4C8C',
        route: '/settings/memories',
      },
      {
        title: 'Account & export',
        sub: 'JSON/CSV & security',
        Icon: Database,
        tint: '#F3EEFA',
        iconColor: '#5B3792',
        route: '/settings/account',
      },
    ],
  ];

  return (
    <ScreenContainer
      scroll
      contentContainerStyle={{ paddingTop: 6, paddingBottom: FLOATING_TAB_BAR_CLEARANCE + 32, gap: 18 }}
    >
      {/* Top Title Row */}
      <View style={styles.pageHeader}>
        <Text variant="h1" style={{ fontFamily: fonts.displayBold }}>
          Profile
        </Text>
        <Pressable
          onPress={() => {
            triggerHaptic('select');
            router.push('/settings/profile');
          }}
          style={[styles.editHeaderPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Pencil size={13} color={colors.ink} />
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.ink }}>
            Edit details
          </Text>
        </Pressable>
      </View>

      {/* Light-Dark Secondary Carbon Member Pass */}
      <MotiView from={{ opacity: 0, translateY: 10 }} animate={{ opacity: 1, translateY: 0 }}>
        <LinearGradient
          colors={['#2B3137', '#363E45', '#2E3B37']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.memberCard, shadows.md]}
        >
          <View style={styles.memberTopRow}>
            <Pressable
              onPress={() => {
                triggerHaptic('select');
                exprSheetRef.current?.present();
              }}
              accessibilityLabel="Change Nemo mood expression"
              style={styles.nemoSquircle}
            >
              <Nemo expression={avatarExpression || 'happy'} size={62} interactive={false} />
              <View style={styles.moodTag}>
                <Sparkles size={10} color="#16191D" />
              </View>
            </Pressable>

            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text
                style={{ fontFamily: fonts.displayBold, fontSize: 20, color: '#FFFFFF' }}
                numberOfLines={1}
              >
                {user?.fullName || user?.name || 'Nemo Member'}
              </Text>
              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#A7B5AE' }} numberOfLines={1}>
                {user?.email || ''}
              </Text>
              <View style={styles.badgeStrip}>
                <View style={styles.passBadge}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 10.5, color: '#5EE396' }}>
                    {currency}
                  </Text>
                </View>
                <Pressable
                  onPress={() => exprSheetRef.current?.present()}
                  style={styles.passBadgeMuted}
                >
                  <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 10.5, color: '#DCE5DF' }}>
                    Mood: {avatarExpression || 'happy'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* 3-Column Financial Snapshot inside Member Pass */}
          <View style={styles.passMetrics}>
            <View style={styles.metricCol}>
              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 10.5, color: '#8F9C96' }}>
                EST. INCOME
              </Text>
              <Text
                tabular
                numberOfLines={1}
                style={{ fontFamily: fonts.displaySemiBold, fontSize: 14.5, color: '#FFFFFF', marginTop: 2 }}
              >
                {monthlyIncomeEst > 0 ? formatCurrency(monthlyIncomeEst, { currency, compact: true }) : 'Not set'}
              </Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCol}>
              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 10.5, color: '#8F9C96' }}>
                SAVINGS
              </Text>
              <Text
                tabular
                numberOfLines={1}
                style={{ fontFamily: fonts.displaySemiBold, fontSize: 14.5, color: '#5EE396', marginTop: 2 }}
              >
                {formatCurrency(savingsVal, { currency, compact: true })}
              </Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCol}>
              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 10.5, color: '#8F9C96' }}>
                PAY CYCLE
              </Text>
              <Text
                tabular
                numberOfLines={1}
                style={{ fontFamily: fonts.displaySemiBold, fontSize: 14.5, color: '#FFFFFF', marginTop: 2 }}
              >
                Day {profile?.monthStartDay || 1}
              </Text>
            </View>
          </View>
        </LinearGradient>
      </MotiView>

      {/* Explicit 2x2 Bento Row Pairs with Clean Spacing */}
      <MotiView
        from={{ opacity: 0, translateY: 10 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ delay: 50 }}
        style={{ gap: 12 }}
      >
        {bentoRows.map((pair, rIdx) => (
          <View key={`bento-${rIdx}`} style={styles.bentoRow}>
            {pair.map((tile) => {
              const TileIcon = tile.Icon;
              return (
                <Pressable
                  key={tile.route}
                  onPress={() => {
                    triggerHaptic('select');
                    router.push(tile.route);
                  }}
                  style={styles.bentoCell}
                >
                  <Card variant="solid" elevation="sm" padding={15} style={{ gap: 12 }}>
                    <View style={styles.bentoTopRow}>
                      <View style={[styles.bentoIcon, { backgroundColor: tile.tint }]}>
                        <TileIcon size={18} color={tile.iconColor} />
                      </View>
                      <ChevronRight size={15} color={colors.inkMuted} />
                    </View>
                    <View style={{ gap: 3 }}>
                      <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink }}>
                        {tile.title}
                      </Text>
                      <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                        {tile.sub}
                      </Text>
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </View>
        ))}
      </MotiView>

      {/* Compact Controls List */}
      <MotiView
        from={{ opacity: 0, translateY: 10 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ delay: 90 }}
        style={{ gap: 10, marginTop: 2 }}
      >
        <Text variant="label" color={colors.inkMuted} style={{ paddingHorizontal: 4 }}>
          Workspace & privacy
        </Text>
        <Card variant="solid" elevation="sm" padding={0}>
          <ListItem
            title="Appearance & feedback"
            subtitle="Theme mode, haptics, reduce motion & Nemo voice"
            left={<Sliders size={18} color={colors.ink} />}
            right={<Badge label={themePreference} tone="neutral" />}
            showChevron
            onPress={() => router.push('/settings/appearance')}
          />
          <Divider />
          <ListItem
            title="Chat history"
            subtitle="Resume, search, or clear past Nemo conversations"
            left={<MessageSquare size={18} color={colors.ink} />}
            showChevron
            onPress={() => router.push('/chat/history')}
          />
          <Divider />
          <ListItem
            title="Privacy & PDF storage"
            subtitle="Statement auto-purge & AI memory controls"
            left={<ShieldCheck size={18} color={colors.ink} />}
            showChevron
            onPress={() => router.push('/settings/privacy')}
          />
          <Divider />
          <ListItem
            title="About Nemo AI"
            subtitle={`Version ${appVersion} · Architecture & credits`}
            left={<Info size={18} color={colors.ink} />}
            showChevron
            onPress={() => router.push('/settings/about')}
          />
          {__DEV__ ? (
            <>
              <Divider />
              <ListItem
                title="Design system showcase"
                subtitle="Developer UI & Nemo mascot preview"
                left={<Palette size={18} color={colors.brandDark} />}
                showChevron
                onPress={() => router.push('/dev/design-system')}
              />
            </>
          ) : null}
        </Card>
      </MotiView>

      <Button
        title="Log out"
        variant="secondary"
        size="lg"
        fullWidth
        leftIcon={<LogOut size={17} color={colors.danger} />}
        onPress={() => {
          triggerHaptic('tap');
          logoutSheetRef.current?.present();
        }}
      />

      {/* Expression Picker Sheet */}
      <Sheet
        ref={exprSheetRef}
        snapPoints={['54%']}
        title="Choose Nemo's mood"
        subtitle="Pick the expression shown on your member card"
      >
        <View style={styles.exprGrid}>
          {EXPRESSION_OPTIONS.map((opt) => {
            const selected = (avatarExpression || 'happy') === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  triggerHaptic('select');
                  avatarMutation.mutate(opt.key);
                  exprSheetRef.current?.dismiss();
                }}
                style={[
                  styles.exprTile,
                  {
                    backgroundColor: selected ? colors.brandSoft : colors.surfaceMuted,
                    borderColor: selected ? colors.brand : colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Image source={NEMO_ASSETS[opt.key]} style={styles.exprImg} contentFit="contain" />
                <Text
                  style={{
                    fontFamily: selected ? fonts.bodyBold : fonts.bodyMedium,
                    fontSize: 12,
                    color: colors.ink,
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Sheet>

      {/* Logout Confirmation Sheet */}
      <Sheet
        ref={logoutSheetRef}
        snapPoints={['36%']}
        title="Log out of Nemo AI?"
        subtitle="Clears local caches, tokens, and scheduled device reminders on this phone."
      >
        <View style={{ gap: 10 }}>
          <Button
            title="Yes, log out"
            variant="danger"
            size="lg"
            fullWidth
            loading={loggingOut}
            onPress={handleConfirmLogout}
          />
          <Button
            title="Stay signed in"
            variant="ghost"
            size="md"
            fullWidth
            onPress={() => logoutSheetRef.current?.dismiss()}
          />
        </View>
      </Sheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  editHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  memberCard: {
    borderRadius: 26,
    padding: 18,
    gap: 16,
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  nemoSquircle: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  moodTag: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 99,
    backgroundColor: '#5EE396',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  passBadge: {
    backgroundColor: 'rgba(94,227,150,0.14)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  passBadgeMuted: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  passMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
  },
  metricDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoCell: {
    flex: 1,
  },
  bentoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bentoIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exprGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  exprTile: {
    width: '22.5%',
    minWidth: 72,
    alignItems: 'center',
    paddingVertical: 10,
    borderWidth: 1.5,
    gap: 4,
  },
  exprImg: {
    width: 40,
    height: 40,
  },
});
