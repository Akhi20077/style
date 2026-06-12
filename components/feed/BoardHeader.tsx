import { Text, View } from 'react-native';

interface BoardHeaderProps {
  title: string;
}

export function BoardHeader({ title }: BoardHeaderProps) {
  return (
    <View className="px-4">
      <Text className="text-[17px] font-bold tracking-tight text-style-text" numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}
