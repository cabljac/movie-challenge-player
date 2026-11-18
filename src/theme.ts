import { createContext, useContext } from 'react';

import { DEFAULT_CONFIG } from './config';

/** Colours for public screens and primary buttons. */
export type Theme = { accent: string; background: string };

/** Provides the volunteer-chosen colours. */
export const ThemeContext = createContext<Theme>({
  accent: DEFAULT_CONFIG.accent,
  background: DEFAULT_CONFIG.background,
});

/** Current theme colours. */
export const useTheme = () => useContext(ThemeContext);
