import React, { createContext, useContext, useState, useEffect } from 'react';
import { Profile, RoleName, ImageFrameConfig } from '@/types/database.types';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { resolveStorageImageUrl } from '@/utils/imageUpload';

export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthContextType {
  user: AuthUser | null;
  profile: Profile | null;
  role: RoleName | null;
  permissions: string[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  hasPermission: (module: string, action?: string) => boolean;
  switchDemoRole: (targetRole: RoleName) => void;
  refreshProfile: () => Promise<void>;
  updateProfileAvatar: (avatarUrl: string, avatarFrame?: ImageFrameConfig) => Promise<void>;
  updateAccountCredentials: (params: {
    currentPassword: string;
    newEmail?: string;
    newPassword?: string;
    newFullName?: string;
  }) => Promise<{ success: boolean; error?: string; message?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Preset Demo Admin Profiles for Offline / Local Dev Testing only
const DEMO_DEV_PASSWORDS: Record<RoleName, string> = import.meta.env.DEV
  ? {
      SUPER_ADMIN: 'admin123',
      ADMIN_BOOKING: 'booking123',
      ADMIN_FINANCE: 'finance123',
      ADMIN_CONTENT: 'content123',
    }
  : {
      SUPER_ADMIN: '',
      ADMIN_BOOKING: '',
      ADMIN_FINANCE: '',
      ADMIN_CONTENT: '',
    };

export const DEMO_ACCOUNTS: Record<RoleName, { profile: Profile; email: string; password: string; permissions: string[] }> = {
  SUPER_ADMIN: {
    email: 'admin@ditahenna.art',
    password: DEMO_DEV_PASSWORDS.SUPER_ADMIN,
    profile: {
      id: '00000000-0000-0000-0000-000000000001',
      email: 'admin@ditahenna.art',
      full_name: 'Dita Trianda',
      avatar_url: '/images/profile-dita.jpg',
      role_id: '00000000-0000-0000-0000-000000000001',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    permissions: [
      'dashboard.view',
      'bookings.view',
      'bookings.manage',
      'calendar.view',
      'calendar.manage',
      'customers.view',
      'customers.manage',
      'payments.view',
      'payments.verify',
      'packages.manage',
      'services.manage',
      'portfolio.manage',
      'admins.manage',
      'audit.view',
      'settings.manage',
    ],
  },
  ADMIN_BOOKING: {
    email: 'booking@ditahenna.art',
    password: DEMO_DEV_PASSWORDS.ADMIN_BOOKING,
    profile: {
      id: '00000000-0000-0000-0000-000000000002',
      email: 'booking@ditahenna.art',
      full_name: 'Sarah',
      avatar_url: '',
      role_id: '00000000-0000-0000-0000-000000000002',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    permissions: [
      'dashboard.view',
      'bookings.view',
      'bookings.manage',
      'calendar.view',
      'calendar.manage',
      'customers.view',
      'customers.manage',
    ],
  },
  ADMIN_FINANCE: {
    email: 'finance@ditahenna.art',
    password: DEMO_DEV_PASSWORDS.ADMIN_FINANCE,
    profile: {
      id: '00000000-0000-0000-0000-000000000003',
      email: 'finance@ditahenna.art',
      full_name: 'Rini',
      avatar_url: '',
      role_id: '00000000-0000-0000-0000-000000000003',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    permissions: [
      'dashboard.view',
      'bookings.view',
      'payments.view',
      'payments.verify',
    ],
  },
  ADMIN_CONTENT: {
    email: 'content@ditahenna.art',
    password: DEMO_DEV_PASSWORDS.ADMIN_CONTENT,
    profile: {
      id: '00000000-0000-0000-0000-000000000004',
      email: 'content@ditahenna.art',
      full_name: 'Maya',
      avatar_url: '',
      role_id: '00000000-0000-0000-0000-000000000004',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    permissions: [
      'dashboard.view',
      'portfolio.manage',
      'packages.manage',
      'services.manage',
    ],
  },
};

const STORAGE_KEY = 'dita_auth_session';
const AVATARS_STORAGE_KEY = 'dita_account_avatars';
const LOCAL_CREDENTIALS_KEY = 'dita_local_admin_credentials';

type LocalCredentialOverride = {
  email?: string;
  password?: string;
  full_name?: string;
};

const readLocalCredentialsMap = (): Partial<Record<RoleName, LocalCredentialOverride>> => {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_CREDENTIALS_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const getEffectiveDemoAccount = (targetRole: RoleName) => {
  const base = DEMO_ACCOUNTS[targetRole];
  const overrides = readLocalCredentialsMap()[targetRole];
  const nextEmail = overrides?.email?.trim() || base.email;
  const nextPassword = overrides?.password || base.password;
  const nextFullName = overrides?.full_name?.trim() || base.profile.full_name;
  return {
    ...base,
    email: nextEmail,
    password: nextPassword,
    profile: {
      ...base.profile,
      email: nextEmail,
      full_name: nextFullName,
    },
  };
};

const getSavedAccountAvatar = (email: string): { avatar_url?: string; avatar_frame?: ImageFrameConfig } => {
  try {
    const map = JSON.parse(localStorage.getItem(AVATARS_STORAGE_KEY) || '{}');
    return map[email.toLowerCase()] || {};
  } catch {
    return {};
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<RoleName | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize session on mount
  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      // 1. When Supabase is configured, ALWAYS verify real Supabase Auth session first
      if (isSupabaseConfigured) {
        try {
          const { data: { session }, error } = await supabase.auth.getSession();
          if (error) throw error;

          if (session?.user && mounted) {
            const profRes = await fetchUserProfile(session.user.id, session.user.email);
            if (!profRes.ok && mounted) {
              localStorage.removeItem(STORAGE_KEY);
              setUser(null);
              setProfile(null);
              setRole(null);
              setPermissions([]);
            }
          } else if (mounted) {
            // Clear any forged or stale localStorage session if no valid Supabase session exists
            localStorage.removeItem(STORAGE_KEY);
            setUser(null);
            setProfile(null);
            setRole(null);
            setPermissions([]);
          }
        } catch (err) {
          console.warn('Supabase auth session check failed:', err);
          if (mounted) {
            localStorage.removeItem(STORAGE_KEY);
            setUser(null);
            setProfile(null);
            setRole(null);
            setPermissions([]);
          }
        } finally {
          if (mounted) {
            setIsLoading(false);
          }
        }
        return;
      }

      // 2. Offline / non-Supabase fallback only
      const savedSession = localStorage.getItem(STORAGE_KEY);
      if (savedSession) {
        try {
          const parsed = JSON.parse(savedSession);
          if (parsed && parsed.profile && parsed.role) {
            setUser({ id: parsed.profile.id, email: parsed.profile.email });
            setProfile(parsed.profile);
            setRole(parsed.role);
            setPermissions(parsed.permissions || []);
          }
        } catch {
          localStorage.removeItem(STORAGE_KEY);
        }
      }

      if (mounted) {
        setIsLoading(false);
      }
    };

    initializeAuth();

    // 3. Supabase Auth State Change Listener
    if (isSupabaseConfigured) {
      const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (!mounted) return;

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          if (session?.user) {
            await fetchUserProfile(session.user.id, session.user.email);
          }
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          setProfile(null);
          setRole(null);
          setPermissions([]);
          localStorage.removeItem(STORAGE_KEY);
        }
        setIsLoading(false);
      });

      return () => {
        mounted = false;
        authListener?.subscription.unsubscribe();
      };
    }

    return () => {
      mounted = false;
    };
  }, []);

  /**
   * Fetch user profile, role name, and permissions from Supabase
   */
  const fetchUserProfile = async (
    userId: string,
    userEmail?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSupabaseConfigured) return { ok: false, error: 'Supabase belum dikonfigurasi.' };

    const ROLE_UUID_FALLBACK: Record<string, RoleName> = {
      '00000000-0000-0000-0000-000000000001': 'SUPER_ADMIN',
      '00000000-0000-0000-0000-000000000002': 'ADMIN_BOOKING',
      '00000000-0000-0000-0000-000000000003': 'ADMIN_FINANCE',
      '00000000-0000-0000-0000-000000000004': 'ADMIN_CONTENT',
    };

    try {
      let { data: profileData, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (!profileData && userEmail) {
        const byEmail = await supabase
          .from('profiles')
          .select('*')
          .ilike('email', userEmail.trim())
          .maybeSingle();
        if (!byEmail.error && byEmail.data) {
          profileData = byEmail.data;
          profileErr = null;
        }
      }

      if (!profileData) {
        const { data: rpcProf, error: rpcErr } = await supabase.rpc('get_my_admin_profile');
        if (!rpcErr && rpcProf) {
          profileData = rpcProf;
          profileErr = null;
        }
      }

      if (profileErr || !profileData) {
        console.warn('Could not fetch user profile:', profileErr);
        return {
          ok: false,
          error: profileErr?.message || 'Baris profil tidak ditemukan di public.profiles.',
        };
      }

      // If user account is deactivated
      if (!profileData.is_active) {
        await logout();
        throw new Error('Akun admin Anda telah dinonaktifkan oleh Super Admin.');
      }

      let roleName: RoleName = ROLE_UUID_FALLBACK[profileData.role_id] || 'ADMIN_BOOKING';
      const roleId = profileData.role_id;
      if (roleId) {
        const { data: roleRow } = await supabase
          .from('roles')
          .select('name')
          .eq('id', roleId)
          .maybeSingle();
        if (roleRow?.name) {
          roleName = roleRow.name as RoleName;
        }
      }

      // Query role permissions
      let userPermissions: string[] = [];
      if (roleName === 'SUPER_ADMIN') {
        userPermissions = DEMO_ACCOUNTS.SUPER_ADMIN.permissions;
      } else if (roleId) {
        const { data: permData } = await supabase
          .from('role_permissions')
          .select('permissions:permission_id (code)')
          .eq('role_id', roleId);

        if (permData) {
          userPermissions = permData.map((p: any) => p.permissions?.code).filter(Boolean);
        }
      }

      const activeProfile: Profile = {
        id: profileData.id,
        email: profileData.email,
        full_name: profileData.full_name,
        avatar_url: profileData.avatar_url || '',
        role_id: profileData.role_id,
        is_active: profileData.is_active,
        created_at: profileData.created_at,
        updated_at: profileData.updated_at,
      };

      setUser({ id: profileData.id, email: profileData.email || userEmail || '' });
      setProfile(activeProfile);
      setRole(roleName);
      setPermissions(userPermissions);

      // Save active session for instant restore
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          profile: activeProfile,
          role: roleName,
          permissions: userPermissions,
        })
      );
      return { ok: true };
    } catch (err: any) {
      console.error('Error fetching user profile & permissions:', err);
      return { ok: false, error: err?.message || 'Gagal membaca profil.' };
    }
  };

  /**
   * Log in via Supabase Auth or Demo Fallback
   */
  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);

    try {
      // 1. Try real Supabase Auth first if configured
      if (isSupabaseConfigured) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          return {
            success: false,
            error: error.message === 'Invalid login credentials'
              ? 'Email atau kata sandi tidak valid. Silakan periksa kembali.'
              : error.message,
          };
        } else if (data.user) {
          const profRes = await fetchUserProfile(data.user.id, data.user.email || email);
          if (!profRes.ok) {
            await supabase.auth.signOut().catch(() => {});
            return {
              success: false,
              error: `Akun Auth berhasil masuk (UID: ${data.user.id}), namun gagal memuat profil: ${profRes.error}`,
            };
          }
          return { success: true };
        }
      }

      // 2. Demo accounts validation (ONLY when Supabase is not configured & in dev mode)
      if (!isSupabaseConfigured && import.meta.env.DEV) {
        const matchedRole = (Object.keys(DEMO_ACCOUNTS) as RoleName[]).find((roleKey) => {
          const eff = getEffectiveDemoAccount(roleKey);
          return (
            Boolean(eff.password) &&
            eff.email.toLowerCase() === email.trim().toLowerCase() &&
            eff.password === password
          );
        });

        if (matchedRole) {
          const targetRoleName = matchedRole;
          const accountData = getEffectiveDemoAccount(targetRoleName);
          const savedAvatar = getSavedAccountAvatar(accountData.profile.email);
          const resolvedProfile: Profile = {
            ...accountData.profile,
            ...(savedAvatar.avatar_url ? { avatar_url: savedAvatar.avatar_url } : {}),
            ...(savedAvatar.avatar_frame ? { avatar_frame: savedAvatar.avatar_frame } : {}),
          };

          setUser({ id: resolvedProfile.id, email: resolvedProfile.email });
          setProfile(resolvedProfile);
          setRole(targetRoleName);
          setPermissions(accountData.permissions);

          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              profile: resolvedProfile,
              role: targetRoleName,
              permissions: accountData.permissions,
            })
          );

          return { success: true };
        }
      }

      return {
        success: false,
        error: 'Email atau kata sandi tidak valid. Silakan periksa kembali.',
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Terjadi kesalahan sistem saat memproses login.',
      };
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Log out and clear state
   */
  const logout = async (): Promise<void> => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('dita_demo_admin');

    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('Supabase signOut warning:', err);
      }
    }

    setUser(null);
    setProfile(null);
    setRole(null);
    setPermissions([]);
  };

  /**
   * Fast Demo Role Switcher (Helper for development & QA testing)
   */
  const switchDemoRole = (targetRole: RoleName) => {
    if (isSupabaseConfigured) return;
    const acc = DEMO_ACCOUNTS[targetRole];
    if (acc) {
      const savedAvatar = getSavedAccountAvatar(acc.profile.email);
      const resolvedProfile: Profile = {
        ...acc.profile,
        ...(savedAvatar.avatar_url ? { avatar_url: savedAvatar.avatar_url } : {}),
        ...(savedAvatar.avatar_frame ? { avatar_frame: savedAvatar.avatar_frame } : {}),
      };

      setUser({ id: resolvedProfile.id, email: resolvedProfile.email });
      setProfile(resolvedProfile);
      setRole(targetRole);
      setPermissions(acc.permissions);

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          profile: resolvedProfile,
          role: targetRole,
          permissions: acc.permissions,
        })
      );
    }
  };

  /**
   * Refresh current user profile
   */
  const refreshProfile = async () => {
    if (user?.id) {
      await fetchUserProfile(user.id);
    }
  };

  /**
   * Update current logged-in account profile avatar (syncs immediately with sidebar & persists across role switches)
   */
  const updateProfileAvatar = async (avatarUrl: string, avatarFrame?: ImageFrameConfig) => {
    if (!profile) return;

    const resolvedAvatarUrl = avatarUrl.startsWith('data:')
      ? await resolveStorageImageUrl(avatarUrl, 'avatars')
      : avatarUrl;

    const updatedProfile: Profile = {
      ...profile,
      avatar_url: resolvedAvatarUrl,
      ...(avatarFrame ? { avatar_frame: avatarFrame } : {}),
      updated_at: new Date().toISOString(),
    };
    setProfile(updatedProfile);

    // Persist per-account avatar map so switching roles never resets it
    try {
      const map = JSON.parse(localStorage.getItem(AVATARS_STORAGE_KEY) || '{}');
      map[profile.email.toLowerCase()] = {
        avatar_url: resolvedAvatarUrl,
        ...(avatarFrame ? { avatar_frame: avatarFrame } : {}),
      };
      localStorage.setItem(AVATARS_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore storage error
    }

    // Persist in active session
    const savedSession = localStorage.getItem(STORAGE_KEY);
    if (savedSession) {
      try {
        const parsed = JSON.parse(savedSession);
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...parsed, profile: updatedProfile })
        );
      } catch {
        // ignore parse error
      }
    }

    // Persist in local admins list
    const savedAdmins = localStorage.getItem('dita_local_admins');
    if (savedAdmins) {
      try {
        const list = JSON.parse(savedAdmins);
        const nextList = list.map((a: any) =>
          a.id === profile.id || a.email === profile.email
            ? {
                ...a,
                avatar_url: resolvedAvatarUrl,
                ...(avatarFrame ? { avatar_frame: avatarFrame } : {}),
                updated_at: new Date().toISOString(),
              }
            : a
        );
        localStorage.setItem('dita_local_admins', JSON.stringify(nextList));
      } catch {
        // ignore parse error
      }
    }

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('profiles')
          .update({ avatar_url: resolvedAvatarUrl, updated_at: new Date().toISOString() })
          .eq('id', profile.id);
      } catch (err) {
        console.warn('Supabase updateProfileAvatar warning:', err);
      }
    }
  };

  /**
   * Role-Based Access Control checker
   * - Super Admin has access to all modules and actions
   * - Other roles checked against granular module access matrix
   */
  const hasPermission = (module: string, action?: string): boolean => {
    if (!role) return false;
    if (role === 'SUPER_ADMIN') return true;

    // Granular permission check if specific action is supplied
    if (action) {
      const code = `${module}.${action}`;
      if (permissions.includes(code)) return true;
    }

    // Module-level RBAC matrix
    switch (role) {
      case 'ADMIN_BOOKING':
        return ['dashboard', 'bookings', 'calendar', 'customers', 'entitlements', 'notifications'].includes(module);
      case 'ADMIN_FINANCE':
        return ['dashboard', 'payments', 'bookings', 'reports', 'notifications'].includes(module);
      case 'ADMIN_CONTENT':
        return ['dashboard', 'portfolio', 'packages', 'services', 'notifications'].includes(module);
      default:
        return false;
    }
  };

  /**
   * Update logged-in admin email/username, display name, or password
   */
  const updateAccountCredentials = async (params: {
    currentPassword: string;
    newEmail?: string;
    newPassword?: string;
    newFullName?: string;
  }): Promise<{ success: boolean; error?: string; message?: string }> => {
    if (!profile || !role) {
      return { success: false, error: 'Sesi admin tidak ditemukan.' };
    }

    const cleanEmail = (params.newEmail || profile.email).trim().toLowerCase();
    const cleanName = (params.newFullName || profile.full_name).trim();
    const nextPassword = params.newPassword?.trim() || '';

    if (!cleanEmail) {
      return { success: false, error: 'Email / username login tidak boleh kosong.' };
    }
    if (nextPassword && nextPassword.length < 6) {
      return { success: false, error: 'Kata sandi baru minimal 6 karakter.' };
    }

    // 1. Supabase Auth path if configured & real session exists
    if (isSupabaseConfigured) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.user) {
          const { error: verifyErr } = await supabase.auth.signInWithPassword({
            email: profile.email,
            password: params.currentPassword,
          });
          if (verifyErr) {
            return { success: false, error: 'Kata sandi saat ini tidak sesuai.' };
          }

          const emailChanged = cleanEmail !== profile.email.toLowerCase();
          if (emailChanged || nextPassword) {
            const { error: updAuthErr } = await supabase.auth.updateUser({
              ...(emailChanged ? { email: cleanEmail } : {}),
              ...(nextPassword ? { password: nextPassword } : {}),
            });
            if (updAuthErr) {
              return { success: false, error: updAuthErr.message };
            }
          }

          await supabase
            .from('profiles')
            .update({
              full_name: cleanName,
              ...(!emailChanged ? {} : { email: cleanEmail }),
              updated_at: new Date().toISOString(),
            })
            .eq('id', profile.id);

          const updatedProfile: Profile = {
            ...profile,
            full_name: cleanName,
            email: cleanEmail,
            updated_at: new Date().toISOString(),
          };
          setProfile(updatedProfile);
          setUser({ id: updatedProfile.id, email: cleanEmail });
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ profile: updatedProfile, role, permissions })
          );

          return {
            success: true,
            message: emailChanged
              ? 'Perubahan disimpan. Jika mengubah email di Supabase, periksa inbox email baru Anda untuk konfirmasi.'
              : 'Kredensial akun berhasil diperbarui.',
          };
        }
      } catch (err: any) {
        return { success: false, error: err?.message || 'Gagal memperbarui akun di Supabase.' };
      }
    }

    // 2. Local / Fallback mode
    const effective = getEffectiveDemoAccount(role);
    if (params.currentPassword !== effective.password) {
      return { success: false, error: 'Kata sandi saat ini tidak sesuai.' };
    }

    const overrides = readLocalCredentialsMap();
    overrides[role] = {
      email: cleanEmail,
      password: nextPassword || effective.password,
      full_name: cleanName,
    };
    localStorage.setItem(LOCAL_CREDENTIALS_KEY, JSON.stringify(overrides));

    const updatedProfile: Profile = {
      ...profile,
      email: cleanEmail,
      full_name: cleanName,
      updated_at: new Date().toISOString(),
    };
    setProfile(updatedProfile);
    setUser({ id: updatedProfile.id, email: cleanEmail });
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profile: updatedProfile, role, permissions })
    );

    return {
      success: true,
      message: 'Username / email & kata sandi admin berhasil diperbarui.',
    };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        permissions,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        hasPermission,
        switchDemoRole,
        refreshProfile,
        updateProfileAvatar,
        updateAccountCredentials,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
