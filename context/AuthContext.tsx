"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { Profile, Role } from "@/types";
import type { OnlineUser } from "@/types/discussion";

type AuthContextType = {
  session: Session | null;
  user: User | null;
  role: Role | null;
  profile: Profile | null;
  isLoading: boolean;
  onlineUsers: OnlineUser[];
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  role: null,
  profile: null,
  isLoading: true,
  onlineUsers: [],
  refreshProfile: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabaseRef = useRef(createClient());
  const supabase = supabaseRef.current;

  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(
    null,
  );

  async function fetchProfile(userId: string, currentUser?: User | null) {
    const { data } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, phone_number")
      .eq("id", userId)
      .single();

    if (data) {
      setRole((data.role as Role) ?? null);
      setProfile(data as Profile);

      // Sync metadata role agar konsisten dengan profiles.role.
      // Ini penting untuk policy RLS yang membaca user_metadata.role.
      if (
        (data.role === "admin" || data.role === "owner") &&
        currentUser &&
        currentUser.user_metadata?.role !== data.role
      ) {
        supabase.auth
          .updateUser({
            data: { role: data.role },
          })
          .then(() => {
            supabase.auth.refreshSession();
          });
      }
    }
    setIsLoading(false);
  }

  async function refreshProfile() {
    if (user) await fetchProfile(user.id, user);
  }

  useEffect(() => {
    // 1. Sesi awal saat app dibuka.
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id, session.user);
      } else {
        setIsLoading(false);
      }
    });

    // 2. Dengarkan perubahan auth (login/logout).
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id, session.user);
      } else {
        setRole(null);
        setProfile(null);
        setIsLoading(false);
        presenceChannelRef.current?.unsubscribe();
        presenceChannelRef.current = null;
      }
    });

    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3. Presence "online-users" via Supabase Realtime.
  useEffect(() => {
    if (!user || !profile) return;

    const channel = supabase.channel("online-users", {
      config: { presence: { key: user.id } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const users: OnlineUser[] = Object.values(state).flatMap((presences) =>
          (presences as unknown as OnlineUser[]).map((p) => ({
            user_id: p.user_id,
            role: p.role,
            full_name: p.full_name,
          })),
        );
        setOnlineUsers(users);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            user_id: user.id,
            role: profile.role,
            full_name: profile.full_name,
          });
        }
      });

    presenceChannelRef.current = channel;

    return () => {
      channel.unsubscribe();
      presenceChannelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.id]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        role,
        profile,
        isLoading,
        onlineUsers,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
