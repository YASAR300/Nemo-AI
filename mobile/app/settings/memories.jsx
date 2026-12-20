import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Brain, History, ShieldCheck, Trash2 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { chatApi, queryKeys } from '@/api';
import { NemoEmptyState } from '@/components/nemo';
import { Badge, Card, Header, ListItem, ScreenContainer, SkeletonRow, Text, showToast } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

export default function MemoriesSettingsScreen() {
  const { colors, fonts, spacing } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);

  const { data: memories = [], isLoading } = useQuery({
    queryKey: queryKeys.chat.memories,
    queryFn: () => chatApi.listChatMemories(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => chatApi.deleteChatMemory(id),
    onSuccess: async () => {
      triggerHaptic('success');
      await queryClient.invalidateQueries({ queryKey: queryKeys.chat.memories });
      showToast.info('Memory removed');
    },
    onError: () => {
      showToast.error('Could not remove memory');
    },
  });

  return (
    <ScreenContainer
      scroll
      header={<Header title="Conversations & memory" showBack />}
      contentContainerStyle={{ gap: spacing.base, paddingBottom: 40 }}
    >
      <Card variant="solid" elevation="sm" padding={0}>
        <ListItem
          title="Open conversation history"
          subtitle="Search, resume, or clear past AI chat threads"
          left={<History size={19} color={colors.brandDark} />}
          showChevron
          onPress={() => router.push('/chat/history')}
        />
      </Card>

      {profile?.aiMemoryOptIn === false ? (
        <Card variant="solid" elevation="sm" padding={14} style={{ gap: 8 }}>
          <View style={styles.rowGap}>
            <ShieldCheck size={17} color={colors.inkMuted} />
            <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 13.5, color: colors.ink }}>
              AI memory is turned off
            </Text>
          </View>
          <Text variant="caption" color={colors.inkMuted}>
            Nemo is not saving new facts between chats. Re-enable anytime inside Privacy & data controls.
          </Text>
        </Card>
      ) : null}

      <View style={{ gap: 8 }}>
        <View style={styles.headerRow}>
          <Text variant="label" color={colors.inkMuted}>
            What Nemo remembers ({memories.length})
          </Text>
          <Brain size={15} color={colors.inkMuted} />
        </View>

        {isLoading ? (
          <View style={{ gap: 10 }}>
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : memories.length === 0 ? (
          <NemoEmptyState
            expression="thinking"
            title="No saved memories yet"
            description="As you chat about goals or preferences, Nemo saves concise facts here so you stay in control."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {memories.map((mem) => (
              <Card key={mem.id} variant="solid" elevation="sm" padding={14}>
                <View style={styles.memRow}>
                  <View style={{ flex: 1, gap: 5 }}>
                    <Badge
                      label={String(mem.category || 'general')}
                      tone="neutral"
                      style={{ alignSelf: 'flex-start' }}
                    />
                    <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 13.5, color: colors.ink }}>
                      {mem.content}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => deleteMutation.mutate(mem.id)}
                    hitSlop={10}
                    accessibilityLabel={`Forget memory: ${mem.content}`}
                    style={[styles.trashBtn, { backgroundColor: colors.surfaceMuted }]}
                  >
                    <Trash2 size={16} color={colors.danger} />
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  memRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trashBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
