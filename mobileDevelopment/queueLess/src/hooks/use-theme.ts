import { green, ink } from '../ui';
import { useColorScheme } from './use-color-scheme';
export function useTheme() {
  return useColorScheme() === 'dark' ? { text: '#F4F5F0', background: '#17211D', tint: '#8BC4A5' } : { text: ink, background: '#FFFDF8', tint: green };
}
