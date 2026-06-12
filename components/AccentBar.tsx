import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import { accentGradient } from '../constants/theme';

interface AccentBarProps {
  height?: number;
}

export function AccentBar({ height = 4 }: AccentBarProps) {
  return (
    <LinearGradient
      colors={[...accentGradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[styles.bar, { height }]}
    />
  );
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
  },
});
