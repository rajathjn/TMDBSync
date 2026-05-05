import type { Theme } from './index';
import { nordtheme } from './nordtheme';

const colors = { ...nordtheme.colors };
colors['secondary-text'] = '#f24b00';
colors.backdrop = '#2e3440f2';

export const installTheme: Theme = {
  name: 'Install',
  base: 'dark',
  colors,
  overrides: {
    sidebars: false,
    image: '',
    opacity: 0,
  },
};
