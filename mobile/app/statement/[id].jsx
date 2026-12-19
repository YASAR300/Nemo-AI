import { FlashList } from '@shopify/flash-list';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Plus,
  Repeat,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { normalizeApiError, queryClient, queryKeys, statementApi } from '@/api';
import {
  Button,
  Header,
  Skeleton,
  SkeletonRow,
  Text,
  showToast,
} from '@/components/ui';
import {
  BulkCategorySheet,
  EditTransactionSheet,
  StatementConflictCard,
  StatementErrorState,
  StatementImportSuccessCard,
  StatementProcessingView,
  StatementSummaryHeader,
  StatementTransactionRow,
} from '@/features/statement';
import { useAuthStore } from '@/store/authStore';
import { useNemo } from '@/store/useNemo';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

function formatSectionDate(dateStr) {
  if (!dateStr) return 'Unknown date';
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';
  const dt = new Date(`${dateStr}T00:00:00Z`);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function StatementReviewScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const statementId = typeof params.id === 'string' ? params.id : '';
  const from = typeof params.from === 'string' ? params.from : 'money';

  const { colors, fonts, radius, shadows } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const authStatus = useAuthStore((s) => s.status);
  const currency = profile?.currency || 'INR';
  const goToChapter = useOnboardingStore((s) => s.goToChapter);
  const hydrateOnboarding = useOnboardingStore((s) => s.hydrateFromServer);

  const editSheetRef = useRef(null);
  const bulkSheetRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'needs_review' | 'recurring' | `cat:<slug>`
  const [editingTx, setEditingTx] = useState(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [conflictChoices, setConflictChoices] = useState({});
  const [passwordRetry, setPasswordRetry] = useState('');
  const [importResult, setImportResult] = useState(null);

  const detailQuery = useQuery({
    queryKey: queryKeys.statements.detail(statementId),
    queryFn: () => statementApi.getStatement(statementId),
    enabled: Boolean(statementId),
    refetchInterval: (query) => {
      const status = query.state.data?.statement?.status;
      return status === 'parsing' ? 1500 : false;
    },
  });

  const categoriesQuery = useQuery({
    queryKey: queryKeys.statements.categories,
    queryFn: statementApi.getCategories,
  });

  const statement = detailQuery.data?.statement;
  const transactions = detailQuery.data?.transactions || [];
  const conflicts = detailQuery.data?.conflicts || [];
  const categories = categoriesQuery.data || [];

  // Default conflict choices to statement values on load
  useEffect(() => {
    if (!conflicts.length) return;
    setConflictChoices((prev) => {
      const next = { ...prev };
      for (const c of conflicts) {
        if (!next[c.id]) next[c.id] = 'statement';
      }
      return next;
    });
  }, [conflicts]);

  const invalidateDetail = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.statements.detail(statementId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.statements.all });
  }, [statementId]);

  const saveTxMutation = useMutation({
    mutationFn: async (payload) => {
      if (payload.id) {
        return statementApi.updateTransaction(statementId, payload.id, payload);
      }
      return statementApi.addTransaction(statementId, payload);
    },
    onSuccess: (_data, vars) => {
      triggerHaptic('success');
      editSheetRef.current?.dismiss();
      invalidateDetail();
      showToast.success(vars.id ? 'Transaction updated' : 'Transaction added');
    },
    onError: (err) => {
      showToast.error('Could not save transaction', normalizeApiError(err).message);
    },
  });

  const deleteTxMutation = useMutation({
    mutationFn: (txId) => statementApi.deleteTransaction(statementId, txId),
    onSuccess: () => {
      triggerHaptic('tap');
      editSheetRef.current?.dismiss();
      invalidateDetail();
      showToast.info('Removed from import');
    },
    onError: (err) => {
      showToast.error('Could not remove transaction', normalizeApiError(err).message);
    },
  });

  const bulkMutation = useMutation({
    mutationFn: ({ ids, category }) =>
      statementApi.bulkUpdateTransactions(statementId, {
        transactionIds: ids,
        categoryId: category.id,
        categorySlug: category.slug,
      }),
    onSuccess: () => {
      triggerHaptic('success');
      bulkSheetRef.current?.dismiss();
      setSelectionMode(false);
      setSelectedIds([]);
      invalidateDetail();
      showToast.success('Categories updated');
    },
    onError: (err) => {
      showToast.error('Bulk update failed', normalizeApiError(err).message);
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      const conflictResolutions = conflicts.map((c) => ({
        id: c.id,
        choice: conflictChoices[c.id] || 'statement',
        sourceType: c.sourceType,
        targetId: c.targetId,
        categorySlug: c.categorySlug,
        statementValue: c.statementValue,
      }));
      return statementApi.confirmStatement(statementId, { conflictResolutions });
    },
    onSuccess: (res) => {
      triggerHaptic('success');
      setImportResult(res);
      invalidateDetail();
      queryClient.invalidateQueries({ queryKey: queryKeys.profile.financial });
      hydrateOnboarding();
      useNemo.getState().react({
        mood: 'celebrate',
        expression: 'celebrating',
        title: `${res.importedCount} transactions imported!`,
        subtitle: 'Your real bank numbers are now synced with Nemo AI.',
        duration: 3200,
      });
    },
    onError: (err) => {
      triggerHaptic('error');
      showToast.error('Import failed', normalizeApiError(err).message);
    },
  });

  const retryPasswordMutation = useMutation({
    mutationFn: (pwd) => statementApi.retryWithPassword(statementId, pwd),
    onSuccess: () => {
      invalidateDetail();
    },
    onError: (err) => {
      showToast.error('Unlock failed', normalizeApiError(err).message);
    },
  });

  const presentCategories = useMemo(() => {
    const map = new Map();
    for (const tx of transactions) {
      if (!map.has(tx.categorySlug)) {
        map.set(tx.categorySlug, { slug: tx.categorySlug, name: tx.categoryName, count: 0 });
      }
      map.get(tx.categorySlug).count += 1;
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterMode === 'needs_review' && !tx.needsReview) return false;
      if (filterMode === 'recurring' && !tx.isRecurring) return false;
      if (filterMode.startsWith('cat:') && tx.categorySlug !== filterMode.slice(4)) return false;

      if (q) {
        const hay = `${tx.merchant} ${tx.description} ${tx.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, searchQuery, filterMode]);

  const listItems = useMemo(() => {
    const groups = new Map();
    for (const tx of filteredTransactions) {
      const key = tx.occurredOn || 'unknown';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(tx);
    }

    const rows = [];
    for (const [dateKey, items] of groups.entries()) {
      const net = items.reduce(
        (acc, it) => acc + (it.type === 'income' ? it.amount : -it.amount),
        0
      );
      rows.push({ kind: 'header', id: `hdr-${dateKey}`, dateKey, net, count: items.length });
      for (const tx of items) {
        rows.push({ kind: 'tx', id: tx.id, tx });
      }
    }
    return rows;
  }, [filteredTransactions]);

  const needsReviewCount = useMemo(
    () => transactions.filter((t) => t.needsReview).length,
    [transactions]
  );

  const toggleSelectId = useCallback((id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const handleRowPress = useCallback(
    (tx) => {
      if (selectionMode) {
        toggleSelectId(tx.id);
        return;
      }
      setEditingTx(tx);
      editSheetRef.current?.present();
    },
    [selectionMode, toggleSelectId]
  );

  const handleRowLongPress = useCallback((tx) => {
    setSelectionMode(true);
    setSelectedIds((prev) => (prev.includes(tx.id) ? prev : [...prev, tx.id]));
  }, []);

  const openAddMissing = () => {
    triggerHaptic('tap');
    setEditingTx(null);
    editSheetRef.current?.present();
  };

  const navigateBackAfterImport = (target) => {
    if (target === 'onboarding') {
      goToChapter('review');
      router.replace('/(onboarding)');
    } else {
      router.replace('/(tabs)');
    }
  };

  if (detailQuery.isPending) {
    return (
      <SafeAreaView style={[styles.safeRoot, { backgroundColor: colors.background }]}>
        <Header title="Review Statement" showBack onBack={() => router.back()} />
        <View style={styles.loadingPad}>
          <Skeleton height={160} radius={24} />
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      </SafeAreaView>
    );
  }

  if (statement?.status === 'parsing') {
    return (
      <SafeAreaView style={[styles.safeRoot, { backgroundColor: colors.background }]}>
        <Header title="Processing Statement" showBack onBack={() => router.back()} />
        <ScrollView contentContainerStyle={styles.scrollPad}>
          <StatementProcessingView
            uploadProgress={100}
            currentStage={statement.stage || 'reading_pages'}
            fileName={statement.fileName}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (statement?.status === 'failed') {
    return (
      <SafeAreaView style={[styles.safeRoot, { backgroundColor: colors.background }]}>
        <Header title="Statement Issue" showBack onBack={() => router.back()} />
        <ScrollView contentContainerStyle={styles.scrollPad}>
          <StatementErrorState
            errorCode={statement.errorCode}
            errorMessage={statement.errorMessage}
            password={passwordRetry}
            onChangePassword={setPasswordRetry}
            onSubmitPassword={() => retryPasswordMutation.mutate(passwordRetry)}
            submittingPassword={retryPasswordMutation.isPending}
            onTryAnotherFile={() => router.replace(`/statement/upload?from=${from}`)}
            onEnterManually={() =>
              router.replace(authStatus === 'onboarding' ? '/(onboarding)' : '/(tabs)/money')
            }
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (importResult) {
    return (
      <SafeAreaView style={[styles.safeRoot, { backgroundColor: colors.background }]}>
        <Header title="Import Complete" />
        <ScrollView contentContainerStyle={styles.scrollPad}>
          <StatementImportSuccessCard
            result={importResult}
            currency={currency}
            fromOnboarding={from === 'onboarding' || authStatus === 'onboarding'}
            onContinueOnboarding={() => navigateBackAfterImport('onboarding')}
            onGoDashboard={() => navigateBackAfterImport('dashboard')}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const listHeader = (
    <View style={styles.listHeader}>
      <StatementSummaryHeader statement={statement} currency={currency} />

      <StatementConflictCard
        conflicts={conflicts}
        choices={conflictChoices}
        onSelectChoice={(id, choice) =>
          setConflictChoices((prev) => ({ ...prev, [id]: choice }))
        }
        currency={currency}
      />

      {/* Search + Controls */}
      <View style={styles.controlsWrap}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <Search size={16} color={colors.inkMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search merchants or descriptions..."
            placeholderTextColor={colors.inkMuted}
            style={[styles.searchInput, { color: colors.ink, fontFamily: fonts.body }]}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <X size={15} color={colors.inkMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.actionChipsRow}>
          <Pressable
            onPress={openAddMissing}
            style={[
              styles.toolChip,
              {
                backgroundColor: colors.brandSoft,
                borderColor: '#CBE8D6',
                borderRadius: radius.pill,
              },
            ]}
          >
            <Plus size={14} color={colors.brandDark} />
            <Text variant="caption" style={{ color: colors.brandDark, fontFamily: fonts.bodyBold }}>
              Add missing
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerHaptic('select');
              setSelectionMode((v) => !v);
              setSelectedIds([]);
            }}
            style={[
              styles.toolChip,
              {
                backgroundColor: selectionMode ? colors.ink : colors.surface,
                borderColor: selectionMode ? colors.ink : colors.border,
                borderRadius: radius.pill,
              },
            ]}
          >
            <CheckSquare size={14} color={selectionMode ? colors.white : colors.ink} />
            <Text
              variant="caption"
              style={{
                color: selectionMode ? colors.white : colors.ink,
                fontFamily: fonts.bodyBold,
              }}
            >
              {selectionMode ? 'Cancel select' : 'Bulk select'}
            </Text>
          </Pressable>
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {[
            { id: 'all', label: `All (${transactions.length})` },
            ...(needsReviewCount > 0
              ? [{ id: 'needs_review', label: `Needs review (${needsReviewCount})`, warn: true }]
              : []),
            { id: 'recurring', label: 'Recurring' },
            ...presentCategories.map((c) => ({
              id: `cat:${c.slug}`,
              label: `${c.name} (${c.count})`,
            })),
          ].map((chip) => {
            const active = filterMode === chip.id;
            return (
              <Pressable
                key={chip.id}
                onPress={() => {
                  triggerHaptic('select');
                  setFilterMode(chip.id);
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? colors.ink
                      : chip.warn
                        ? colors.warningSoft
                        : colors.surface,
                    borderColor: active ? colors.ink : colors.border,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                {chip.warn && !active ? <AlertTriangle size={12} color="#945B0A" /> : null}
                {chip.id === 'recurring' && !active ? (
                  <Repeat size={12} color={colors.brandDark} />
                ) : null}
                <Text
                  variant="caption"
                  style={{
                    fontFamily: fonts.bodyBold,
                    color: active ? colors.white : chip.warn ? '#945B0A' : colors.ink,
                  }}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safeRoot, { backgroundColor: colors.background }]}>
      <Header
        title="Review Statement"
        subtitle={`${transactions.length} extracted`}
        showBack
        onBack={() => router.back()}
      />

      <FlashList
        data={listItems}
        keyExtractor={(item) => item.id}
        getItemType={(item) => item.kind}
        estimatedItemSize={76}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          if (item.kind === 'header') {
            return (
              <View style={styles.dateHeader}>
                <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.inkMuted }}>
                  {formatSectionDate(item.dateKey)}
                </Text>
                <Text variant="caption" muted>
                  {item.count} {item.count === 1 ? 'item' : 'items'} •{' '}
                  {formatCurrency(item.net, { currency, showSign: true })}
                </Text>
              </View>
            );
          }

          return (
            <StatementTransactionRow
              item={item.tx}
              currency={currency}
              selectionMode={selectionMode}
              selected={selectedIds.includes(item.tx.id)}
              onPress={handleRowPress}
              onLongPress={handleRowLongPress}
              onDelete={(tx) => deleteTxMutation.mutate(tx.id)}
            />
          );
        }}
      />

      {/* Sticky Bottom CTA or Bulk Edit Bar */}
      <View
        style={[
          styles.stickyFooter,
          shadows.lg,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
        {selectionMode ? (
          <View style={styles.bulkBar}>
            <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }}>
              {selectedIds.length} selected
            </Text>
            <Button
              title="Change category"
              size="md"
              disabled={selectedIds.length === 0}
              onPress={() => bulkSheetRef.current?.present()}
              leftIcon={<Sparkles size={16} color={colors.white} />}
            />
          </View>
        ) : (
          <Button
            title={
              statement?.status === 'confirmed'
                ? 'Already imported'
                : 'Looks right, import'
            }
            size="lg"
            fullWidth
            disabled={statement?.status === 'confirmed' || transactions.length === 0}
            loading={confirmMutation.isPending}
            leftIcon={<Check size={18} color={colors.white} />}
            onPress={() => confirmMutation.mutate()}
          />
        )}
      </View>

      <EditTransactionSheet
        ref={editSheetRef}
        transaction={editingTx}
        categories={categories}
        currency={currency}
        saving={saveTxMutation.isPending}
        onSave={(payload) => saveTxMutation.mutate(payload)}
        onDelete={(tx) => deleteTxMutation.mutate(tx.id)}
      />

      <BulkCategorySheet
        ref={bulkSheetRef}
        selectedCount={selectedIds.length}
        categories={categories}
        onSelectCategory={(cat) =>
          bulkMutation.mutate({ ids: selectedIds, category: cat })
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
  },
  loadingPad: {
    padding: 20,
    gap: 14,
  },
  scrollPad: {
    padding: 20,
    paddingBottom: 40,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 110,
  },
  listHeader: {
    gap: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  controlsWrap: {
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  actionChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  filterScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 6,
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 18,
    borderTopWidth: 1,
  },
  bulkBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
