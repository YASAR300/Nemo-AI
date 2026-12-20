import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Briefcase, Building2, CalendarDays, GraduationCap, Laptop, Minus, Plus, Sparkles, UserCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { invalidateFinanceQueries, profileApi } from '@/api';
import { Nemo } from '@/components/nemo';
import { Button, Card, ChoiceChip, Header, Input, ScreenContainer, Text, showToast } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const AGE_RANGES = ['18-24', '25-34', '35-44', '45-54', '55+'];
const EMPLOYMENT_OPTIONS = [
  { value: 'salaried', label: 'Salaried', Icon: Briefcase },
  { value: 'self_employed', label: 'Self-employed', Icon: UserCheck },
  { value: 'freelancer', label: 'Freelancer', Icon: Laptop },
  { value: 'business_owner', label: 'Business owner', Icon: Building2 },
  { value: 'student', label: 'Student', Icon: GraduationCap },
  { value: 'unemployed', label: 'Between jobs', Icon: Sparkles },
  { value: 'retired', label: 'Retired', Icon: CalendarDays },
];
const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham' },
];
const START_DAYS = [1, 5, 10, 15, 25];

export default function ProfileSettingsScreen() {
  const { colors, fonts, radius, shadows, spacing } = useTheme();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const avatarExpression = usePreferencesStore((s) => s.avatarExpression);

  const [name, setName] = useState(user?.fullName || user?.name || '');
  const [ageRange, setAgeRange] = useState(profile?.ageRange || null);
  const [employmentStatus, setEmploymentStatus] = useState(profile?.employmentStatus || null);
  const [occupation, setOccupation] = useState(profile?.occupation || '');
  const [currency, setCurrency] = useState(profile?.currency || 'INR');
  const [monthStartDay, setMonthStartDay] = useState(Number(profile?.monthStartDay || 1));

  const saveMutation = useMutation({
    mutationFn: () =>
      profileApi.updateProfile({
        name: name.trim(),
        ageRange,
        employmentStatus,
        occupation: occupation.trim() || null,
        currency,
        monthStartDay,
      }),
    onSuccess: async () => {
      triggerHaptic('success');
      await refreshMe();
      await invalidateFinanceQueries(queryClient);
      showToast.success('Profile updated', 'Your Nemo member pass and dashboard are synced.');
    },
    onError: (err) => {
      triggerHaptic('error');
      showToast.error('Could not save profile', err?.message || 'Try again.');
    },
  });

  const hideOccupation = employmentStatus === 'student' || employmentStatus === 'retired';
  const selectedRoleLabel =
    EMPLOYMENT_OPTIONS.find((e) => e.value === employmentStatus)?.label || 'Member';
  const selectedCurrencySym = CURRENCIES.find((c) => c.code === currency)?.symbol || currency;

  return (
    <ScreenContainer
      scroll
      keyboardAware
      header={<Header title="Edit profile" showBack />}
      contentContainerStyle={{ gap: spacing.base, paddingBottom: 44 }}
    >
      {/* Live Interactive Member Pass Preview */}
      <LinearGradient
        colors={['#2B3137', '#363E45', '#2E3B37']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.previewCard, shadows.md]}
      >
        <View style={styles.previewLeft}>
          <View style={styles.previewNemo}>
            <Nemo expression={avatarExpression || 'happy'} size={46} interactive={false} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.displayBold, fontSize: 17, color: '#FFFFFF' }} numberOfLines={1}>
              {name.trim() || 'Your Name'}
            </Text>
            <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: '#A7B5AE' }} numberOfLines={1}>
              {selectedRoleLabel}
              {!hideOccupation && occupation.trim() ? ` · ${occupation.trim()}` : ''}
            </Text>
          </View>
        </View>
        <View style={styles.previewMeta}>
          <View style={styles.previewBadge}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: '#5EE396' }}>
              {selectedCurrencySym} {currency}
            </Text>
          </View>
          <View style={styles.previewBadgeMuted}>
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 11, color: '#DCE5DF' }}>
              Cycle day {monthStartDay}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {/* Identity Card */}
      <Card variant="solid" elevation="sm" padding={16} style={{ gap: 14 }}>
        <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
          Identity
        </Text>
        <Input label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />

        <View style={{ gap: 8 }}>
          <Text variant="label" color={colors.inkMuted}>
            Age group
          </Text>
          <View style={styles.chipWrap}>
            {AGE_RANGES.map((age) => (
              <ChoiceChip
                key={age}
                label={age}
                selected={ageRange === age}
                onPress={() => setAgeRange(age)}
              />
            ))}
          </View>
        </View>
      </Card>

      {/* Work & Role Grid */}
      <Card variant="solid" elevation="sm" padding={16} style={{ gap: 12 }}>
        <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
          Work & cashflow role
        </Text>
        <View style={styles.roleGrid}>
          {EMPLOYMENT_OPTIONS.map((emp) => {
            const active = employmentStatus === emp.value;
            const RoleIcon = emp.Icon;
            return (
              <Pressable
                key={emp.value}
                onPress={() => {
                  triggerHaptic('select');
                  setEmploymentStatus(emp.value);
                }}
                style={[
                  styles.roleTile,
                  {
                    backgroundColor: active ? '#22272B' : colors.surfaceMuted,
                    borderColor: active ? '#22272B' : colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <RoleIcon size={15} color={active ? '#5EE396' : colors.ink} />
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: fonts.bodySemiBold,
                    fontSize: 12.5,
                    color: active ? '#FFFFFF' : colors.ink,
                  }}
                >
                  {emp.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!hideOccupation ? (
          <Input
            label="Occupation"
            value={occupation}
            onChangeText={setOccupation}
            placeholder="e.g. Product Designer, Engineer"
          />
        ) : null}
      </Card>

      {/* Currency Carousel + Cycle Start Day */}
      <Card variant="solid" elevation="sm" padding={16} style={{ gap: 14 }}>
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
            Display currency
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.currencyStrip}>
            {CURRENCIES.map((cur) => {
              const active = currency === cur.code;
              return (
                <Pressable
                  key={cur.code}
                  onPress={() => {
                    triggerHaptic('select');
                    setCurrency(cur.code);
                  }}
                  style={[
                    styles.currencyCard,
                    {
                      backgroundColor: active ? '#22272B' : colors.surfaceMuted,
                      borderColor: active ? '#22272B' : colors.border,
                      borderRadius: radius.lg,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: fonts.displayBold,
                      fontSize: 20,
                      color: active ? '#5EE396' : colors.ink,
                    }}
                  >
                    {cur.symbol}
                  </Text>
                  <Text
                    style={{
                      fontFamily: fonts.bodyBold,
                      fontSize: 12.5,
                      color: active ? '#FFFFFF' : colors.ink,
                    }}
                  >
                    {cur.code}
                  </Text>
                  <Text
                    style={{
                      fontFamily: fonts.bodyRegular,
                      fontSize: 10.5,
                      color: active ? '#A7B5AE' : colors.inkMuted,
                    }}
                  >
                    {cur.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
            Paycheck / cycle start day
          </Text>
          <View style={[styles.stepperRow, { backgroundColor: colors.surfaceMuted, borderRadius: radius.lg }]}>
            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                setMonthStartDay((d) => Math.max(1, d - 1));
              }}
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
              accessibilityLabel="Decrease start day"
            >
              <Minus size={17} color={colors.ink} />
            </Pressable>
            <View style={{ alignItems: 'center' }}>
              <Text tabular style={{ fontFamily: fonts.displayBold, fontSize: 20, color: colors.ink }}>
                Day {monthStartDay}
              </Text>
              <Text variant="caption" color={colors.inkMuted}>
                of every month
              </Text>
            </View>
            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                setMonthStartDay((d) => Math.min(28, d + 1));
              }}
              style={[styles.stepBtn, { backgroundColor: colors.surface }]}
              accessibilityLabel="Increase start day"
            >
              <Plus size={17} color={colors.ink} />
            </Pressable>
          </View>

          <View style={styles.chipWrap}>
            {START_DAYS.map((day) => (
              <ChoiceChip
                key={String(day)}
                label={`Day ${day}`}
                selected={monthStartDay === day}
                onPress={() => setMonthStartDay(day)}
              />
            ))}
          </View>
        </View>
      </Card>

      <Button
        title="Save profile changes"
        size="lg"
        fullWidth
        loading={saveMutation.isPending}
        disabled={!name.trim() || saveMutation.isPending}
        onPress={() => saveMutation.mutate()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  previewCard: {
    borderRadius: 22,
    padding: 15,
    gap: 12,
  },
  previewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewNemo: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewMeta: {
    flexDirection: 'row',
    gap: 8,
  },
  previewBadge: {
    backgroundColor: 'rgba(94,227,150,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  previewBadgeMuted: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  currencyStrip: {
    gap: 10,
  },
  currencyCard: {
    width: 104,
    padding: 12,
    borderWidth: 1,
    gap: 3,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
  },
  stepBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
