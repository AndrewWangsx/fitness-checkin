export const Colors = {
  // Brand
  primary: '#E8F5E9',
  primaryDark: '#C8E6C9',
  green: '#43A047',
  greenLight: '#66BB6A',
  greenDark: '#2E7D32',

  // Semantic
  yellow: '#FFB300',
  yellowLight: '#FFF8E1',
  red: '#E53935',
  redLight: '#FFEBEE',
  blue: '#1E88E5',
  blueLight: '#E3F2FD',

  // Neutrals
  white: '#FFFFFF',
  bg: '#F4F6F8',
  card: '#FFFFFF',
  border: '#EEEEEE',
  divider: '#F5F5F5',

  // Text
  textDark: '#212121',
  textMid: '#616161',
  textGray: '#9E9E9E',
  textLight: '#BDBDBD',

  // Shadow
  shadow: 'rgba(0,0,0,0.08)',
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
};

export const Shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
  green: {
    shadowColor: '#43A047',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 8,
    elevation: 6,
  },
};

export const DEFAULT_FITNESS_TYPES = ['有氧运动', '力量训练', '柔韧性训练', '其他'];

export const FITNESS_TYPES = DEFAULT_FITNESS_TYPES;

export const TYPE_COLORS = {
  '有氧运动': { bg: '#E3F2FD', text: '#1E88E5' },
  '力量训练': { bg: '#FCE4EC', text: '#E91E63' },
  '柔韧性训练': { bg: '#F3E5F5', text: '#8E24AA' },
  '其他': { bg: '#FFF3E0', text: '#F57C00' },
};
