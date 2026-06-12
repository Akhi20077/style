import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SavedGrid } from '../../components/saved/SavedGrid';
import { useSaved } from '../../contexts/SavedContext';

export default function SavedScreen() {
  const { refreshSaved } = useSaved();

  useFocusEffect(
    useCallback(() => {
      refreshSaved();
    }, [refreshSaved]),
  );

  return (
    <>
      <StatusBar style="light" />
      <SavedGrid />
    </>
  );
}
