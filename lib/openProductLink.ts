import * as WebBrowser from 'expo-web-browser';
import { Alert, Linking, Platform } from 'react-native';
import { trackEvent } from './events';
import { withStyleUtm } from './shopUrl';

export async function openProductLink(
  url: string | null | undefined,
  productId?: string,
): Promise<boolean> {
  const trimmed = url?.trim();
  if (!trimmed) {
    Alert.alert('No link available', 'This product does not have a shop link yet.');
    return false;
  }

  if (productId) {
    void trackEvent('shop_click', productId, { metadata: { url: trimmed } });
  }

  try {
    if (Platform.OS === 'web') {
      await Linking.openURL(withStyleUtm(trimmed));
    } else {
      await WebBrowser.openBrowserAsync(withStyleUtm(trimmed));
    }
    return true;
  } catch {
    Alert.alert('Could not open link', 'Please try again in a moment.');
    return false;
  }
}
