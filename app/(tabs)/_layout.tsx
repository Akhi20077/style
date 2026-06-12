import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, View } from 'react-native';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          bottom: Platform.OS === 'ios' ? 20 : 12,
          marginHorizontal: 48,
          height: 52,
          paddingTop: 4,
          paddingBottom: 4,
          backgroundColor: 'rgba(14,14,14,0.92)',
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.08)',
          borderRadius: 26,
          elevation: 0,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.25,
          shadowRadius: 12,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarActiveTintColor: '#7678ED',
        tabBarInactiveTintColor: '#5A5A5A',
        tabBarLabelStyle: {
          fontSize: 9,
          fontWeight: '600',
          letterSpacing: 0.5,
          marginTop: 1,
          marginBottom: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color, focused }) => (
            <View
              className={`items-center justify-center rounded-full px-2.5 py-1 ${
                focused ? 'bg-style-periwinkle/18' : ''
              }`}
            >
              <Ionicons
                name={focused ? 'compass' : 'compass-outline'}
                size={18}
                color={color}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: 'Saved',
          tabBarIcon: ({ color, focused }) => (
            <View
              className={`items-center justify-center rounded-full px-2.5 py-1 ${
                focused ? 'bg-style-periwinkle/18' : ''
              }`}
            >
              <Ionicons
                name={focused ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={color}
              />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
