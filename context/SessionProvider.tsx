import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { getSupabase } from '../lib/supabase';

interface SessionContextType {
  session: Session | null;
  loading: boolean;
}

const SessionContext = createContext<SessionContextType | null>(null);

export const useSession = () => {
  return useContext(SessionContext);
};

interface SessionProviderProps {
  children: React.ReactNode;
}

export const SessionProvider: React.FC<SessionProviderProps> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let unsubscribe = () => {};

    try {
      const supabase = getSupabase();

      supabase.auth
        .getSession()
        .then(({ data: { session: nextSession } }) => {
          if (!isMounted) {
            return;
          }
          setSession(nextSession);
          setLoading(false);
        })
        .catch(() => {
          if (!isMounted) {
            return;
          }
          setSession(null);
          setLoading(false);
        });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event: string, nextSession: Session | null) => {
        setSession(nextSession);
      });
      unsubscribe = () => subscription.unsubscribe();
    } catch {
      setSession(null);
      setLoading(false);
    }

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const value = React.useMemo(
    () => ({
      session,
      loading,
    }),
    [session, loading]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};
