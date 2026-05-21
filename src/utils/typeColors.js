import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_FITNESS_TYPES } from '../utils/constants';

// Shared color pool — same as EditTodoScreen
const TYPE_COLOR_POOL = [
  { bg: '#E3F2FD', text: '#1E88E5' },
  { bg: '#FCE4EC', text: '#E91E63' },
  { bg: '#F3E5F5', text: '#8E24AA' },
  { bg: '#FFF3E0', text: '#F57C00' },
  { bg: '#E8F5E9', text: '#43A047' },
  { bg: '#FFF8E1', text: '#FFB300' },
  { bg: '#E0F2F1', text: '#00897B' },
  { bg: '#EDE7F6', text: '#5E35B1' },
];

export function getTypeColor(type, allTypes) {
  const list = allTypes && allTypes.length > 0 ? allTypes : DEFAULT_FITNESS_TYPES;
  const idx = list.indexOf(type);
  const safeIdx = idx >= 0 ? idx : list.length % TYPE_COLOR_POOL.length;
  return TYPE_COLOR_POOL[safeIdx % TYPE_COLOR_POOL.length];
}
