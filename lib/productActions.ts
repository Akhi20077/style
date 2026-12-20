import { ActionSheetIOS, Alert, Platform } from 'react-native';

interface ProductActionSheetOptions {
  onSearchSimilar: () => void;
  onNotInterested: () => void;
  /** Shown as "More from <brandName>" when both are given. */
  brandName?: string;
  onViewBrand?: () => void;
}

export function showProductActionSheet({
  onSearchSimilar,
  onNotInterested,
  brandName,
  onViewBrand,
}: ProductActionSheetOptions) {
  const actions: { label: string; onPress: () => void; destructive?: boolean }[] = [
    { label: 'Search similar', onPress: onSearchSimilar },
  ];
  if (brandName && onViewBrand) {
    actions.push({ label: `More from ${brandName}`, onPress: onViewBrand });
  }
  actions.push({ label: 'Not interested', onPress: onNotInterested, destructive: true });

  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: ['Cancel', ...actions.map((action) => action.label)],
        cancelButtonIndex: 0,
        destructiveButtonIndex: actions.length,
      },
      (index) => {
        if (index > 0) actions[index - 1]?.onPress();
      },
    );
    return;
  }

  Alert.alert('Product options', undefined, [
    ...actions.map((action) => ({
      text: action.label,
      style: action.destructive ? ('destructive' as const) : ('default' as const),
      onPress: action.onPress,
    })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}
