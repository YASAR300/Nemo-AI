import { queryKeys } from './queryKeys';

/**
 * Invalidate all interrelated financial query trees after any mutation so
 * Dashboard, Money, Budgets, Goals, and Insights stay immediately synchronized.
 */
export async function invalidateFinanceQueries(queryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    queryClient.invalidateQueries({ queryKey: ['transactions'] }),
    queryClient.invalidateQueries({ queryKey: ['budgets'] }),
    queryClient.invalidateQueries({ queryKey: ['goals'] }),
    queryClient.invalidateQueries({ queryKey: ['insights'] }),
    queryClient.invalidateQueries({ queryKey: queryKeys.profile.financial }),
    queryClient.invalidateQueries({ queryKey: queryKeys.incomeSources.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.recurringItems.all }),
  ]);
}
