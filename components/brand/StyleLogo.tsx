import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { accentGradient } from '../../constants/theme';

interface StyleLogoProps {
  size?: number;
  showWordmark?: boolean;
}

export function StyleLogo({ size = 88, showWordmark = false }: StyleLogoProps) {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[...accentGradient]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.mark, { width: size, height: size, borderRadius: size / 2 }]}
      >
        <Text style={[styles.letter, { fontSize: size * 0.42 }]}>S</Text>
      </LinearGradient>
      {showWordmark ? <Text style={styles.wordmark}>Style</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
  },
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7678ED',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 8,
  },
  letter: {
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1,
    marginTop: 2,
  },
  wordmark: {
    marginTop: 14,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: '#F5F5F5',
  },
});
