import { View } from 'react-native';

interface FeedProgressProps {
  total: number;
  currentIndex: number;
}

export function FeedProgress({ total, currentIndex }: FeedProgressProps) {
  return (
    <View
      className="absolute z-30 gap-1.5"
      style={{ right: 16, top: '50%', transform: [{ translateY: -((total * 14) / 2) }] }}
    >
      {Array.from({ length: total }).map((_, index) => (
        <View
          key={index}
          className="w-[3px] rounded-full"
          style={{
            height: index === currentIndex ? 20 : 6,
            opacity: index === currentIndex ? 1 : 0.35,
            backgroundColor: index === currentIndex ? '#7678ED' : '#FFFFFF',
          }}
        />
      ))}
    </View>
  );
}
