import { create } from 'zustand';

/**
 * Coordinates floating bottom tab bar visibility (optional hide-on-scroll)
 * and center Nemo insight indicator state across tabs.
 */
export const useTabBarStore = create((set) => ({
  tabBarVisible: true,
  hasNewInsight: false,
  insightPrompt: null,
  setTabBarVisible: (visible) =>
    set((state) => (state.tabBarVisible === visible ? state : { tabBarVisible: visible })),
  setHasNewInsight: (hasNewInsight) =>
    set((state) => (state.hasNewInsight === hasNewInsight ? state : { hasNewInsight })),
  setInsightPrompt: (insightPrompt) => set({ insightPrompt }),
}));
