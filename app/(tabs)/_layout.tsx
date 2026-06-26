import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Tabs } from 'expo-router';
import { Platform, Text, View } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useOnboarding } from '../../contexts/OnboardingContext';
import { getUserProfile } from '../../lib/userProfile';

function ProfileTabIcon({ focused }: { focused: boolean }) {
  const { user } = useAuth();
  const profile = getUserProfile(user);
  const initial = profile.displayName[0]?.toUpperCase() ?? 'S';

  if (profile.avatarUrl) {
    return (
      <View
        className={`overflow-hidden rounded-full ${focused ? 'border-2 border-style-periwinkle' : 'border border-style-border'}`}
        style={{ width: 24, height: 24 }}
      >
        <Image
          source={{ uri: profile.avatarUrl }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
        />
      </View>
    );
  }

  return (
    <View
      className={`items-center justify-center overflow-hidden rounded-full ${
        focused ? 'border-2 border-style-periwinkle bg-style-indigo/30' : 'border border-style-border bg-style-elevated'
      }`}
      style={{ width: 24, height: 24 }}
    >
      <Text className="text-[10px] font-bold text-style-text">{initial}</Text>
    </View>
  );
}

export default function TabLayout() {
  const { isOnboarding } = useOnboarding();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          bottom: Platform.OS === 'ios' ? 20 : 12,
          marginHorizontal: 20,
          height: 58,
          paddingTop: 6,
          paddingBottom: 6,
          backgroundColor: 'rgba(14,14,14,0.96)',
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.08)',
          borderRadius: 28,
          elevation: 0,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.25,
          shadowRadius: 12,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarActiveTintColor: '#F5F5F5',
        tabBarInactiveTintColor: '#6B6B6B',
        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'compass' : 'compass-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'albums' : 'albums-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused }) => <ProfileTabIcon focused={focused} />,
          tabBarButton: isOnboarding
            ? (props) => (
                <View style={props.style} accessibilityState={props.accessibilityState}>
                  <View style={{ opacity: 0.35 }}>{props.children}</View>
                </View>
              )
            : undefined,
        }}
        listeners={{
          tabPress: (event) => {
            if (isOnboarding) {
              event.preventDefault();
            }
          },
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}
