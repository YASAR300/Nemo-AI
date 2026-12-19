import { create } from 'zustand';
import { queryClient, queryKeys, statementApi } from '@/api';
import { showToast } from '@/components/ui';
import { fireLocalNotification } from '@/utils/notifications';

const POLL_INTERVAL_MS = 1500;
let pollTimer = null;

/**
 * Global statement processing tracker supporting 1.5s polling and background completion notifications.
 */
export const useStatementStore = create((set, get) => ({
  activeStatementId: null,
  activeStatement: null,
  isScreenFocused: false,
  polling: false,
  lastCompletedId: null,

  setScreenFocused: (focused) => set({ isScreenFocused: focused }),

  clearActiveStatement: () => {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    set({
      activeStatementId: null,
      activeStatement: null,
      polling: false,
    });
  },

  startPolling: (statement) => {
    if (!statement?.id) return;
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }

    set({
      activeStatementId: statement.id,
      activeStatement: statement,
      polling: true,
    });

    const tick = async () => {
      const currentId = get().activeStatementId;
      if (!currentId) return;

      try {
        const res = await statementApi.getStatement(currentId);
        const nextStmt = res?.statement;
        if (!nextStmt || get().activeStatementId !== currentId) return;

        set({ activeStatement: nextStmt });

        if (nextStmt.status === 'ready_for_review') {
          set({ polling: false, lastCompletedId: nextStmt.id });
          queryClient.setQueryData(queryKeys.statements.detail(nextStmt.id), res);
          queryClient.invalidateQueries({ queryKey: queryKeys.statements.all });

          if (!get().isScreenFocused) {
            const count = nextStmt.summary?.transactionCount || 0;
            fireLocalNotification({
              title: 'Your bank statement is ready!',
              body: `Nemo found ${count} transactions. Tap to review and import them.`,
              data: { statementId: nextStmt.id, route: `/statement/${nextStmt.id}` },
            });
            showToast.success(
              'Statement ready to review',
              `Nemo extracted ${count} transactions.`
            );
          }
          return;
        }

        if (nextStmt.status === 'failed') {
          set({ polling: false });
          queryClient.invalidateQueries({ queryKey: queryKeys.statements.all });
          if (!get().isScreenFocused) {
            fireLocalNotification({
              title: 'Nemo hit a snag reading your statement',
              body: nextStmt.errorMessage || 'Tap to check your statement upload.',
              data: { statementId: nextStmt.id },
            });
            showToast.error('Statement needs attention', nextStmt.errorMessage || 'Tap to retry.');
          }
          return;
        }
      } catch {
        // Keep polling on transient blips
      }

      if (get().activeStatementId === currentId && get().polling) {
        pollTimer = setTimeout(tick, POLL_INTERVAL_MS);
      }
    };

    pollTimer = setTimeout(tick, POLL_INTERVAL_MS);
  },
}));
