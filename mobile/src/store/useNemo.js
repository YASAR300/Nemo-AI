import { create } from 'zustand';

const MOOD_DEFAULT_EXPRESSION = {
  celebrate: 'celebrating',
  thinking: 'thinking',
  worried: 'worried',
  idle: 'happy',
};

let reactionSeq = 0;
let dismissTimer = null;

/**
 * Global Nemo reaction store so any screen can trigger `useNemo.getState().react('celebrate')`.
 */
export const useNemo = create((set) => ({
  activeReaction: null,

  /**
   * Trigger a global Nemo overlay reaction.
   * @param {'celebrate' | 'thinking' | 'worried' | 'idle' | { mood?: string, expression?: string, badge?: string, title?: string, message?: string, subtitle?: string, ctaLabel?: string, onAction?: () => void, duration?: number }} input
   */
  react: (input) => {
    const config = typeof input === 'string' ? { mood: input } : input || {};
    const mood = config.mood || 'celebrate';
    const expression = config.expression || MOOD_DEFAULT_EXPRESSION[mood] || 'celebrating';
    const defaultDuration = mood === 'celebrate' ? 4200 : 2400;
    const duration = config.duration ?? defaultDuration;

    if (dismissTimer) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }

    reactionSeq += 1;
    const id = reactionSeq;

    set({
      activeReaction: {
        id,
        mood,
        expression,
        badge: config.badge || null,
        title: config.title || null,
        message: config.message || null,
        subtitle: config.subtitle || null,
        ctaLabel: config.ctaLabel || null,
        onAction: typeof config.onAction === 'function' ? config.onAction : null,
        duration,
      },
    });

    if (duration > 0) {
      dismissTimer = setTimeout(() => {
        dismissTimer = null;
        set((state) => (state.activeReaction?.id === id ? { activeReaction: null } : state));
      }, duration);
    }
  },

  dismiss: () => {
    if (dismissTimer) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
    set({ activeReaction: null });
  },
}));
