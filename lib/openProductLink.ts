import * as WebBrowser from 'expo-web-browser';
import { Alert, Linking, Platform } from 'react-native';

export async function openProductLink(url: string | null | undefined): Promise<boolean> {
  const trimmed = url?.trim();
  if (!trimmed) {
    Alert.alert('No link available', 'This product does not have a shop link yet.');
    return false;
  }

  try {
    if (Platform.OS === 'web') {
      await Linking.openURL(trimmed);
    } else {
      await WebBrowser.openBrowserAsync(trimmed);
    }
    return true;
  } catch {
    Alert.alert('Could not open link', 'Please try again in a moment.');
    return false;
  }
}
