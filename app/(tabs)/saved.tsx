import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SavedGrid } from '../../components/saved/SavedGrid';
import { useSaved } from '../../contexts/SavedContext';
import { useSavedProductActions } from '../../hooks/useSavedProductActions';

export default function SavedScreen() {
  const { refreshSaved } = useSaved();
  const { showSavedProductActions } = useSavedProductActions();

  useFocusEffect(
    useCallback(() => {
      refreshSaved();
    }, [refreshSaved]),
  );

  return (
    <>
      <StatusBar style="light" />
      <SavedGrid onLongPressProduct={showSavedProductActions} />
    </>
  );
}
