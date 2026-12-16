import { create } from 'zustand';

const MOOD_DEFAULT_EXPRESSION = {
  celebrate: 'celebrating',
  thinking: 'thinking',
  worried: 'worried',
  idle: 'happy',
};

let reactionSeq = 0;

/**
 * Global Nemo reaction store so any screen can trigger `useNemo.getState().react('celebrate')`.
 */
export const useNemo = create((set) => ({
  activeReaction: null,

  /**
   * Trigger a global Nemo overlay reaction.
   * @param {'celebrate' | 'thinking' | 'worried' | 'idle' | { mood?: string, expression?: string, message?: string, duration?: number }} input
   */
  react: (input) => {
    const config = typeof input === 'string' ? { mood: input } : input || {};
    const mood = config.mood || 'celebrate';
    const expression = config.expression || MOOD_DEFAULT_EXPRESSION[mood] || 'celebrating';
    const duration = config.duration ?? 2200;

    reactionSeq += 1;
    const id = reactionSeq;

    set({
      activeReaction: {
        id,
        mood,
        expression,
        message: config.message || null,
        duration,
      },
    });

    if (duration > 0) {
      setTimeout(() => {
        set((state) => (state.activeReaction?.id === id ? { activeReaction: null } : state));
      }, duration);
    }
  },

  dismiss: () => set({ activeReaction: null }),
}));
