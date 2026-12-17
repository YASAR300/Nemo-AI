import {
  Bell,
  Lock,
  Mail,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  NEMO_EXPRESSIONS,
  Nemo,
  NemoBubble,
  NemoEmptyState,
  NemoLoader,
  NemoToast,
} from '@/components/nemo';
import {
  AmountInput,
  AnimatedNumber,
  Avatar,
  Badge,
  Button,
  Card,
  CategoryIcon,
  ChoiceChip,
  Divider,
  EmptyState,
  ErrorState,
  Header,
  IconButton,
  Input,
  ListItem,
  ProgressBar,
  ProgressRing,
  ScreenContainer,
  SegmentedControl,
  Sheet,
  Skeleton,
  SkeletonRow,
  Switch,
  Text,
  showToast,
} from '@/components/ui';
import { useNemo } from '@/store/useNemo';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';

const SAMPLE_CATEGORIES = [
  'housing',
  'groceries',
  'dining',
  'transport',
  'utilities',
  'subscriptions',
  'shopping',
  'salary',
];

function Section({ title, subtitle, children }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: 2 }}>
        <Text variant="h3">{title}</Text>
        {subtitle ? (
          <Text variant="caption" muted>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export default function DesignSystemScreen() {
  const { colors, spacing } = useTheme();
  const reactNemo = useNemo((s) => s.react);
  const sheetRef = useRef(null);

  const [expression, setExpression] = useState('wave');
  const [mood, setMood] = useState('idle');
  const [speaking, setSpeaking] = useState(false);
  const [usePlaceholder, setUsePlaceholder] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('nemo-secret');
  const [inputError, setInputError] = useState('');
  const [amountText, setAmountText] = useState('24850');
  const [animatedTotal, setAnimatedTotal] = useState(24850);

  const [segment, setSegment] = useState('month');
  const [selectedChips, setSelectedChips] = useState(['groceries', 'rent']);
  const [switchOn, setSwitchOn] = useState(true);
  const [progress, setProgress] = useState(0.68);
  const [loadingBtn, setLoadingBtn] = useState(false);

  const toggleChip = (val) => {
    setSelectedChips((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const swatches = [
    { name: 'background', hex: colors.background },
    { name: 'surface', hex: colors.surface },
    { name: 'brand', hex: colors.brand },
    { name: 'brandDark', hex: colors.brandDark },
    { name: 'accent', hex: colors.accent },
    { name: 'blush', hex: colors.blush },
    { name: 'ink', hex: colors.ink },
    { name: 'success', hex: colors.success },
    { name: 'warning', hex: colors.warning },
    { name: 'danger', hex: colors.danger },
  ];

  return (
    <ScreenContainer
      keyboardAware
      header={
        <Header
          title="Design System"
          subtitle="Step 2 • UI Kit & Nemo Engine"
          showBack
          right={
            <IconButton
              icon={<Sparkles size={18} color={colors.brandDark} />}
              variant="brand"
              onPress={() =>
                reactNemo({
                  mood: 'celebrate',
                  badge: 'NEMO AI STUDIO',
                  title: 'Design system at 60fps!',
                  subtitle: 'Full-screen confetti, frosted backdrop, spotlight halo, and Soft Finance polish.',
                  ctaLabel: 'Nice!',
                })
              }
            />
          }
        />
      }
      contentContainerStyle={{ gap: spacing.xl }}
    >
      {/* Light Theme Active */}
      <Section title="Soft Finance Palette" subtitle="Locked to Light Mode (#FAFBF7, #12372A, #3FA66B, #E8F7EF, #66736D)">
        <Badge label="Light Mode Only" tone="brand" dot />
      </Section>

      {/* Nemo Mascot Engine */}
      <Section
        title="Nemo Mascot Engine"
        subtitle="Breathing, floating, random blink, tap sparkles, moods & reduced-motion support"
      >
        <Card variant="gradient" elevation="md" padding={spacing.lg}>
          <View style={styles.center}>
            <Nemo
              expression={expression}
              mood={mood}
              speaking={speaking}
              usePlaceholder={usePlaceholder}
              size={120}
              onPress={() => showToast.info('Boop!', 'Nemo reacted with sparkles.')}
            />

            <NemoBubble
              tail="top"
              segments={[
                { text: 'You can safely spend ' },
                { text: formatCurrency(animatedTotal, { currency: 'INR' }), bold: true, accent: true },
                { text: ' for the rest of this paycheck.' },
              ]}
              chips={[
                { label: 'Trigger Celebrate', value: 'celebrate' },
                { label: 'Open Sheet', value: 'sheet' },
              ]}
              onChipPress={(chip) => {
                if (chip.value === 'celebrate') {
                  reactNemo({
                    mood: 'celebrate',
                    badge: 'PAYDAY MILESTONE',
                    title: 'Payday milestone unlocked!',
                    subtitle: 'You stayed under budget and saved an extra ₹5,200 this cycle.',
                    ctaLabel: 'Awesome',
                  });
                } else {
                  sheetRef.current?.present();
                }
              }}
            />
          </View>
        </Card>

        <Card padding={spacing.base}>
          <View style={{ gap: spacing.md }}>
            <Text variant="label" muted>
              Mood
            </Text>
            <SegmentedControl
              value={mood}
              onChange={setMood}
              options={[
                { label: 'Idle', value: 'idle' },
                { label: 'Thinking', value: 'thinking' },
                { label: 'Celebrate', value: 'celebrate' },
                { label: 'Worried', value: 'worried' },
              ]}
            />

            <View style={styles.switchRow}>
              <Text variant="bodySmall">Speaking pulse</Text>
              <Switch value={speaking} onValueChange={setSpeaking} />
            </View>
            <View style={styles.switchRow}>
              <Text variant="bodySmall">Vector SVG placeholder</Text>
              <Switch value={usePlaceholder} onValueChange={setUsePlaceholder} />
            </View>

            <Text variant="label" muted>
              All 12 Expressions
            </Text>
            <View style={styles.wrapRow}>
              {NEMO_EXPRESSIONS.map((expr) => (
                <ChoiceChip
                  key={expr}
                  label={expr}
                  selected={expression === expr}
                  onPress={() => setExpression(expr)}
                />
              ))}
            </View>
          </View>
        </Card>

        <NemoLoader />
        <NemoEmptyState
          expression="sleeping"
          title="No transactions yet"
          description="Add your first expense or import a PDF bank statement so Nemo can track your paycheck."
          actionLabel="Wake Nemo"
          onAction={() => reactNemo({ mood: 'celebrate', message: 'Nemo is awake!' })}
        />
        <NemoToast
          expression="saving"
          title="Payday buffer updated"
          message="Moved ₹3,500 into your Emergency Cushion."
        />
      </Section>

      {/* Palette & Typography */}
      <Section title="Color Palette" subtitle="Deep Green, Money Green, Pale Mint, Off White & Neutral Gray">
        <View style={styles.swatchGrid}>
          {swatches.map((s) => (
            <View key={s.name} style={styles.swatchItem}>
              <View
                style={[
                  styles.swatchBox,
                  { backgroundColor: s.hex, borderColor: colors.border },
                ]}
              />
              <Text variant="caption" numberOfLines={1}>
                {s.name}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Typography Scale" subtitle="Sora display + Plus Jakarta Sans body with tabular numerals">
        <Card padding={spacing.base}>
          <View style={{ gap: spacing.sm }}>
            <Text variant="display">₹1,24,500</Text>
            <Text variant="h1">Heading 1 • Sora Bold</Text>
            <Text variant="h2">Heading 2 • Sora SemiBold</Text>
            <Text variant="h3">Heading 3 • Section Title</Text>
            <Text variant="body">Body • Clear paycheck guidance every single day.</Text>
            <Text variant="bodySmall" muted>
              Body Small • Secondary helper copy and descriptions.
            </Text>
            <Text variant="caption" muted>
              Caption • Updated 2 mins ago
            </Text>
            <Text variant="label" muted>
              Label • Tabular Numeric {formatCurrency(124500)} ({formatCurrency(120000, { compact: true })},{' '}
              {formatCurrency(12400, { compact: true })})
            </Text>
          </View>
        </Card>
      </Section>

      {/* Buttons */}
      <Section title="Buttons & IconButtons" subtitle="Press scale springs, loading dots, and haptics">
        <View style={{ gap: spacing.sm }}>
          <Button
            title="Primary Gradient Button"
            fullWidth
            onPress={() => showToast.success('Saved!', 'Primary action triggered.')}
          />
          <Button
            title="Secondary Button"
            variant="secondary"
            fullWidth
            onPress={() => showToast.info('Secondary', 'Clean surface button.')}
          />
          <View style={styles.wrapRow}>
            <Button
              title="Ghost"
              variant="ghost"
              onPress={() => showToast.info('Ghost pressed')}
            />
            <Button
              title="Danger"
              variant="danger"
              leftIcon={<Trash2 size={15} color={colors.white} />}
              onPress={() => showToast.error('Deleted', 'Sample danger action.')}
            />
            <Button
              title={loadingBtn ? 'Loading' : 'Test Loading'}
              loading={loadingBtn}
              onPress={() => {
                setLoadingBtn(true);
                setTimeout(() => setLoadingBtn(false), 1800);
              }}
            />
            <Button title="Disabled" disabled />
          </View>

          <View style={styles.wrapRow}>
            <IconButton icon={<Bell size={18} color={colors.ink} />} onPress={() => {}} />
            <IconButton icon={<Plus size={18} color={colors.brandDark} />} variant="brand" onPress={() => {}} />
            <IconButton icon={<Wallet size={18} color={colors.ink} />} variant="muted" onPress={() => {}} />
            <IconButton icon={<Sparkles size={18} color={colors.inkMuted} />} variant="ghost" onPress={() => {}} />
          </View>
        </View>
      </Section>

      {/* Inputs & Money */}
      <Section title="Inputs & Money Formatting" subtitle="Floating labels, focus ring, shake error, INR grouping">
        <View style={{ gap: spacing.md }}>
          <Input
            label="Email address"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              if (inputError) setInputError('');
            }}
            placeholder="you@example.com"
            leftIcon={<Mail size={18} color={colors.inkMuted} />}
            error={inputError}
            helper="We never share your bank credentials."
          />
          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            leftIcon={<Lock size={18} color={colors.inkMuted} />}
          />
          <Button
            title="Trigger Input Error Shake"
            variant="secondary"
            size="sm"
            onPress={() => setInputError('Please enter a valid email address')}
          />

          <AmountInput
            label="Monthly paycheck"
            value={amountText}
            onChangeText={setAmountText}
            currency="INR"
          />

          <Card padding={spacing.base}>
            <View style={{ gap: spacing.sm }}>
              <Text variant="label" muted>
                AnimatedNumber Count-Up
              </Text>
              <AnimatedNumber value={animatedTotal} currency="INR" color={colors.brandDark} />
              <View style={styles.wrapRow}>
                <ChoiceChip
                  label="₹24,850"
                  selected={animatedTotal === 24850}
                  onPress={() => setAnimatedTotal(24850)}
                />
                <ChoiceChip
                  label="₹1,24,500"
                  selected={animatedTotal === 124500}
                  onPress={() => setAnimatedTotal(124500)}
                />
                <ChoiceChip
                  label="₹8,200"
                  selected={animatedTotal === 8200}
                  onPress={() => setAnimatedTotal(8200)}
                />
              </View>
            </View>
          </Card>
        </View>
      </Section>

      {/* Controls & Progress */}
      <Section title="Chips, Switch & Progress" subtitle="Interactive animated controls">
        <View style={{ gap: spacing.md }}>
          <SegmentedControl
            value={segment}
            onChange={setSegment}
            options={[
              { label: 'Week', value: 'week' },
              { label: 'Month', value: 'month' },
              { label: 'Year', value: 'year' },
            ]}
          />
          <View style={styles.wrapRow}>
            {['groceries', 'rent', 'dining', 'travel'].map((item) => (
              <ChoiceChip
                key={item}
                label={item}
                selected={selectedChips.includes(item)}
                onPress={() => toggleChip(item)}
              />
            ))}
          </View>
          <Card padding={spacing.base}>
            <View style={{ gap: spacing.md }}>
              <View style={styles.switchRow}>
                <Text variant="body">Payday reminders</Text>
                <Switch value={switchOn} onValueChange={setSwitchOn} />
              </View>
              <ProgressBar progress={progress} autoStatus />
              <View style={styles.ringRow}>
                <ProgressRing progress={progress} size={92} strokeWidth={9}>
                  <Text variant="numeric">{Math.round(progress * 100)}%</Text>
                </ProgressRing>
                <View style={{ flex: 1, gap: 8 }}>
                  <Text variant="bodySmall" muted>
                    Adjust budget utilization to preview bar & ring springs.
                  </Text>
                  <View style={styles.wrapRow}>
                    <Button
                      title="-15%"
                      variant="secondary"
                      size="sm"
                      onPress={() => setProgress((p) => Math.max(0.05, Number((p - 0.15).toFixed(2))))}
                    />
                    <Button
                      title="+15%"
                      variant="secondary"
                      size="sm"
                      onPress={() => setProgress((p) => Math.min(1, Number((p + 0.15).toFixed(2))))}
                    />
                  </View>
                </View>
              </View>
            </View>
          </Card>
        </View>
      </Section>

      {/* Cards, Badges, Avatars, Categories, Lists */}
      <Section title="Cards, Badges, Avatars & Lists" subtitle="Solid, glass blur, gradient, category tiles">
        <View style={{ gap: spacing.md }}>
          <Card variant="solid">
            <Text variant="h3">Solid Elevated Card</Text>
            <Text variant="bodySmall" muted>
              Soft layered shadow and warm rounded corners.
            </Text>
          </Card>
          <Card variant="glass">
            <Text variant="h3">Glass Blur Card</Text>
            <Text variant="bodySmall" muted>
              Powered by expo-blur with translucent border.
            </Text>
          </Card>

          <View style={styles.wrapRow}>
            <Avatar name="Yasar Khan" size={48} online />
            <Avatar name="Nemo AI" size={48} />
            <Badge label="Safe" tone="success" dot />
            <Badge label="Due Soon" tone="warning" dot />
            <Badge label="Over" tone="danger" dot />
            <Badge label="Payday" tone="accent" />
            <Badge label="Tip" tone="blush" />
          </View>

          <View style={styles.wrapRow}>
            {SAMPLE_CATEGORIES.map((slug) => (
              <CategoryIcon key={slug} slug={slug} />
            ))}
          </View>

          <Card padding={spacing.xs}>
            <ListItem
              title="Blue Tokai Coffee"
              subtitle="Dining & Coffee • Today, 10:15 AM"
              left={<CategoryIcon slug="dining" />}
              right={<Text variant="numeric">-₹320</Text>}
              showChevron
              onPress={() => showToast.info('Blue Tokai Coffee', '₹320 dining expense')}
            />
            <Divider label="Earlier this week" />
            <ListItem
              title="Monthly Salary"
              subtitle="HDFC Bank • Credited"
              left={<CategoryIcon slug="salary" />}
              right={
                <Text variant="numeric" color={colors.success}>
                  +₹85,000
                </Text>
              }
              showChevron
              onPress={() => showToast.success('Salary credited', '+₹85,000')}
            />
          </Card>
        </View>
      </Section>

      {/* Overlays, Skeletons & Feedback */}
      <Section title="Sheets, Toasts, Skeletons & States" subtitle="Bottom sheet, shimmer loaders, empty/error states">
        <View style={{ gap: spacing.md }}>
          <View style={styles.wrapRow}>
            <Button title="Open Bottom Sheet" onPress={() => sheetRef.current?.present()} />
            <Button
              title="Success Toast"
              variant="secondary"
              size="sm"
              onPress={() => showToast.success('Goal funded!', 'Added ₹2,000 to Vacation.')}
            />
            <Button
              title="Warning Toast"
              variant="secondary"
              size="sm"
              onPress={() => showToast.warning('80% budget used', 'Dining is close to limit.')}
            />
          </View>

          <Card padding={spacing.base}>
            <View style={{ gap: spacing.md }}>
              <Skeleton width="55%" height={18} />
              <SkeletonRow />
              <SkeletonRow />
            </View>
          </Card>

          <EmptyState
            title="No recurring bills found"
            description="Add your rent or subscriptions to keep Safe-to-Spend accurate."
            actionLabel="Add recurring bill"
            onAction={() => sheetRef.current?.present()}
          />

          <ErrorState
            title="Could not sync bank feed"
            message="Check your network connection and try again."
            onRetry={() => showToast.info('Retrying sync...')}
          />
        </View>
      </Section>

      <Sheet
        ref={sheetRef}
        title="Quick Action Sheet"
        subtitle="Themed @gorhom/bottom-sheet wrapper"
        snapPoints={['42%']}
      >
        <View style={{ gap: spacing.md }}>
          <Text variant="body" muted>
            Drag down or tap the backdrop to dismiss. Works seamlessly in both Light and Dark themes.
          </Text>
          <Button
            title="Celebrate with Nemo"
            fullWidth
            onPress={() => {
              sheetRef.current?.dismiss();
              reactNemo({
                mood: 'celebrate',
                badge: 'ACTION COMPLETE',
                title: 'Sheet action completed!',
                subtitle: 'Everything is synced cleanly with your Nemo AI workspace.',
                ctaLabel: 'Done',
              });
            }}
          />
        </View>
      </Sheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    gap: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  swatchItem: {
    width: '18%',
    minWidth: 58,
    alignItems: 'center',
    gap: 4,
  },
  swatchBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
  },
  ringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
});
