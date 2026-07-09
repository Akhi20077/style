import { ActionSheetIOS, Alert, Platform } from 'react-native';

interface ProductActionSheetOptions {
  onSearchSimilar: () => void;
  onNotInterested: () => void;
}

export function showProductActionSheet({
  onSearchSimilar,
  onNotInterested,
}: ProductActionSheetOptions) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: ['Cancel', 'Search similar', 'Not interested'],
        cancelButtonIndex: 0,
        destructiveButtonIndex: 2,
      },
      (index) => {
        if (index === 1) onSearchSimilar();
        if (index === 2) onNotInterested();
      },
    );
    return;
  }

  Alert.alert('Product options', undefined, [
    { text: 'Search similar', onPress: onSearchSimilar },
    { text: 'Not interested', style: 'destructive', onPress: onNotInterested },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
