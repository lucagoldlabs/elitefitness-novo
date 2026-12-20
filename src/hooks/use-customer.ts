import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile, type CustomerProfile } from "@/lib/customers.functions";
import { LOCAL_CUSTOMER_EVENT, readLocalCustomer } from "@/lib/local-customer";

export type CustomerUser = { id: string; email: string | null };

type UseCustomerOptions = {
  localFallback?: boolean;
};

export function useCustomer(options: UseCustomerOptions = {}) {
  const { localFallback = true } = options;
  const fetchProfile = useServerFn(getMyProfile);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;

    if (localFallback) {
      const local = readLocalCustomer();
      if (local) {
        if (id !== requestId.current) return;
        setUser(local.user);
        setProfile(local.profile);
        setLoading(false);
        return;
      }
    }

    let current: { id: string; email?: string | null } | null = null;
    try {
      const { data } = await supabase.auth.getUser();
      current = data.user;
    } catch {
      current = null;
    }
    if (id !== requestId.current) return;

    if (!current) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    setUser({ id: current.id, email: current.email ?? null });
    try {
      const nextProfile = await fetchProfile();
      if (id !== requestId.current) return;
      setProfile(nextProfile);
    } catch {
      if (id !== requestId.current) return;
      setProfile(null);
    }
    setLoading(false);
  }, [fetchProfile, localFallback]);

  useEffect(() => {
    void load();
    const { data } = supabase.auth.onAuthStateChange(() => {
      void load();
    });
    const onLocalChange = () => {
      void load();
    };
    window.addEventListener(LOCAL_CUSTOMER_EVENT, onLocalChange);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener(LOCAL_CUSTOMER_EVENT, onLocalChange);
    };
  }, [load]);

  return { loading, user, profile, reload: load };
}
