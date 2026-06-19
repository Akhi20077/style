import { createContext, useCallback, useContext, useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useAuth } from './AuthContext';
import {
  flushPendingEvents,
  resetEventsSession,
  setEventsUserId,
  trackEvent,
} from '../lib/events';
import { getOrCreateSessionId } from '../lib/session';
import { EventType } from '../types/recommendations';

interface EventsContextType {
  sessionId: string | null;
  trackEvent: (
    eventType: EventType,
    productId: string,
    options?: { dwellMs?: number; metadata?: Record<string, unknown> },
  ) => Promise<void>;
  refreshSession: () => Promise<string>;
}

const EventsContext = createContext<EventsContextType | undefined>(undefined);

export function EventsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  useEffect(() => {
    setEventsUserId(user?.id ?? null);
  }, [user?.id]);

  useEffect(() => {
    const handleAppState = (state: AppStateStatus) => {
      if (state === 'background' || state === 'inactive') {
        void flushPendingEvents();
      }
    };

    const sub = AppState.addEventListener('change', handleAppState);
    return () => {
      sub.remove();
      void flushPendingEvents();
    };
  }, []);

  const refreshSession = useCallback(async () => {
    resetEventsSession();
    return getOrCreateSessionId();
  }, []);

  const track = useCallback(
    async (
      eventType: EventType,
      productId: string,
      options?: { dwellMs?: number; metadata?: Record<string, unknown> },
    ) => {
      await trackEvent(eventType, productId, options);
    },
    [],
  );

  return (
    <EventsContext.Provider
      value={{
        sessionId: null,
        trackEvent: track,
        refreshSession,
      }}
    >
      {children}
    </EventsContext.Provider>
  );
}

export function useEvents() {
  const context = useContext(EventsContext);
  if (!context) {
    throw new Error('useEvents must be used within an EventsProvider');
  }
  return context;
}
