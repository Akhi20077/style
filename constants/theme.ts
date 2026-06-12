export const colors = {
  white: '#FFFFFF',
  background: '#FFFFFF',
  surface: '#FAFAFA',

  indigo: '#3D348B',
  periwinkle: '#7678ED',
  gold: '#F7B801',
  orange: '#F18701',
  vermillion: '#F35B04',

  text: '#1A1A1A',
  textSecondary: '#6B6B6B',
  textMuted: '#9E9E9E',
  border: '#E8E8E8',
  error: '#F35B04',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const typography = {
  hero: {
    fontSize: 42,
    fontWeight: '700' as const,
    letterSpacing: -1,
  },
  title: {
    fontSize: 28,
    fontWeight: '600' as const,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '500' as const,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
  },
} as const;

export const accentGradient = [colors.indigo, colors.periwinkle, colors.gold, colors.orange, colors.vermillion] as const;
