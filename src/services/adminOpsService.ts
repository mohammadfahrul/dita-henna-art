import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Notification, AuditLog, Profile, RoleName } from '@/types/database.types';
import { DEMO_ACCOUNTS } from '@/context/AuthContext';
import { broadcastNewNotificationEvent } from '@/utils/mobileNotifications';

const LOCAL_NOTIFS_KEY = 'dita_local_notifications';
const LOCAL_AUDIT_KEY = 'dita_local_audit_logs';
const LOCAL_ADMINS_KEY = 'dita_local_admins';

export interface AdminAccountRow extends Profile {
  role_name: RoleName;
}

const ROLE_ID_MAP: Record<RoleName, string> = {
  SUPER_ADMIN: '00000000-0000-0000-0000-000000000001',
  ADMIN_BOOKING: '00000000-0000-0000-0000-000000000002',
  ADMIN_FINANCE: '00000000-0000-0000-0000-000000000003',
  ADMIN_CONTENT: '00000000-0000-0000-0000-000000000004',
};

const SEED_NOTIFICATIONS: Notification[] = [];

const SEED_AUDIT_LOGS: AuditLog[] = [];

export const notificationService = {
  async getNotifications(): Promise<Notification[]> {
    if (!isSupabaseConfigured) {
      const saved = localStorage.getItem(LOCAL_NOTIFS_KEY);
      if (saved) return JSON.parse(saved);
      localStorage.setItem(LOCAL_NOTIFS_KEY, JSON.stringify(SEED_NOTIFICATIONS));
      return SEED_NOTIFICATIONS;
    }

    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data) {
        const saved = localStorage.getItem(LOCAL_NOTIFS_KEY);
        return saved ? JSON.parse(saved) : SEED_NOTIFICATIONS;
      }
      return data as Notification[];
    } catch {
      return SEED_NOTIFICATIONS;
    }
  },

  async markAsRead(id: string): Promise<boolean> {
    const current = await this.getNotifications();
    const updated = current.map((n) => (n.id === id ? { ...n, is_read: true } : n));
    localStorage.setItem(LOCAL_NOTIFS_KEY, JSON.stringify(updated));

    if (isSupabaseConfigured) {
      try {
        await supabase.from('notifications').update({ is_read: true }).eq('id', id);
      } catch (err) {
        console.warn('Supabase markAsRead warning:', err);
      }
    }
    return true;
  },

  async markAllAsRead(): Promise<boolean> {
    const current = await this.getNotifications();
    const updated = current.map((n) => ({ ...n, is_read: true }));
    localStorage.setItem(LOCAL_NOTIFS_KEY, JSON.stringify(updated));

    if (isSupabaseConfigured) {
      try {
        await supabase.from('notifications').update({ is_read: true }).eq('is_read', false);
      } catch (err) {
        console.warn('Supabase markAllAsRead warning:', err);
      }
    }
    return true;
  },

  async deleteNotification(id: string): Promise<boolean> {
    const current = await this.getNotifications();
    const filtered = current.filter((n) => n.id !== id);
    localStorage.setItem(LOCAL_NOTIFS_KEY, JSON.stringify(filtered));

    if (isSupabaseConfigured) {
      try {
        await supabase.from('notifications').delete().eq('id', id);
      } catch (err) {
        console.warn('Supabase deleteNotification warning:', err);
      }
    }
    return true;
  },

  /**
   * Create a notification (for new booking, DP upload, or prospective client question/inquiry),
   * broadcast it to active admin tabs/PWA, and trigger hosted mobile push Edge Function if configured.
   */
  async createNotification(
    input: {
      title: string;
      message: string;
      type: Notification['type'];
      reference_id?: string;
    },
    options?: { skipLocal?: boolean; skipSupabaseInsert?: boolean; forcePush?: boolean }
  ): Promise<Notification> {
    const newNotif: Notification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      title: input.title,
      message: input.message,
      type: input.type,
      reference_id: input.reference_id,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    if (!options?.skipLocal) {
      try {
        const saved = JSON.parse(localStorage.getItem(LOCAL_NOTIFS_KEY) || '[]');
        const current = Array.isArray(saved) ? saved : [];
        current.unshift(newNotif);
        localStorage.setItem(LOCAL_NOTIFS_KEY, JSON.stringify(current.slice(0, 100)));
      } catch {
        // ignore storage quota
      }
      broadcastNewNotificationEvent(newNotif);
    }

    if (isSupabaseConfigured && (!options?.skipSupabaseInsert || options?.forcePush)) {
      if (typeof window !== 'undefined') {
        fetch('/api/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: newNotif.title,
            message: newNotif.message,
            type: newNotif.type,
            reference_id: newNotif.reference_id,
          }),
        }).catch(() => {});
      }
    }

    if (isSupabaseConfigured && !options?.skipSupabaseInsert) {
      try {
        const { error: insertErr } = await supabase.from('notifications').insert({
          title: newNotif.title,
          message: newNotif.message,
          type: newNotif.type,
          reference_id: newNotif.reference_id || null,
        });

        // Fallback to 'ALERT' if remote enum hasn't been migrated to include 'INQUIRY' yet
        if (insertErr && newNotif.type === 'INQUIRY') {
          await supabase.from('notifications').insert({
            title: newNotif.title,
            message: newNotif.message,
            type: 'ALERT',
            reference_id: newNotif.reference_id || null,
          });
        }
      } catch (err) {
        console.warn('Supabase createNotification insert warning:', err);
      }

      try {
        await supabase.functions.invoke('notify-admin', {
          body: {
            title: newNotif.title,
            message: newNotif.message,
            type: newNotif.type,
            reference_id: newNotif.reference_id,
          },
        });
      } catch {
        // Edge Function optional in local/fallback mode
      }
    }

    return newNotif;
  },
};

export const auditService = {
  async getAuditLogs(filters?: { module?: string; search?: string }): Promise<AuditLog[]> {
    let logs: AuditLog[] = [];

    if (!isSupabaseConfigured) {
      const saved = localStorage.getItem(LOCAL_AUDIT_KEY);
      if (saved) {
        logs = JSON.parse(saved);
      } else {
        localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(SEED_AUDIT_LOGS));
        logs = SEED_AUDIT_LOGS;
      }
    } else {
      try {
        const { data, error } = await supabase
          .from('audit_logs')
          .select('*, profiles:user_id (full_name)')
          .order('created_at', { ascending: false })
          .limit(200);

        if (error || !data) {
          const saved = localStorage.getItem(LOCAL_AUDIT_KEY);
          logs = saved ? JSON.parse(saved) : SEED_AUDIT_LOGS;
        } else {
          logs = data.map((row: any) => ({
            ...row,
            user_name: row.profiles?.full_name || 'Sistem / Admin',
          }));
        }
      } catch {
        logs = SEED_AUDIT_LOGS;
      }
    }

    if (filters?.module && filters.module !== 'ALL') {
      logs = logs.filter((l) => l.module === filters.module);
    }

    if (filters?.search?.trim()) {
      const q = filters.search.toLowerCase();
      logs = logs.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.module.toLowerCase().includes(q) ||
          (l.user_name && l.user_name.toLowerCase().includes(q)) ||
          (l.record_id && l.record_id.toLowerCase().includes(q))
      );
    }

    return logs;
  },

  async recordLog(entry: {
    action: string;
    module: string;
    record_id?: string;
    details?: Record<string, any>;
    user_id?: string;
    user_name?: string;
  }): Promise<void> {
    const newLog: AuditLog = {
      id: Math.random().toString(36).substring(2, 10),
      ...entry,
      created_at: new Date().toISOString(),
    };

    const saved = localStorage.getItem(LOCAL_AUDIT_KEY);
    const current: AuditLog[] = saved ? JSON.parse(saved) : [...SEED_AUDIT_LOGS];
    current.unshift(newLog);
    localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(current));

    if (isSupabaseConfigured) {
      try {
        await supabase.from('audit_logs').insert({
          user_id: entry.user_id || null,
          action: entry.action,
          module: entry.module,
          record_id: entry.record_id || null,
          details: entry.details || {},
        });
      } catch (err) {
        console.warn('Supabase recordLog warning:', err);
      }
    }
  },
};

export const adminService = {
  async getAdmins(): Promise<AdminAccountRow[]> {
    const defaultAdmins: AdminAccountRow[] = (Object.entries(DEMO_ACCOUNTS) as [RoleName, any][]).map(
      ([roleName, acc]) => ({
        ...acc.profile,
        role_name: roleName,
      })
    );

    if (!isSupabaseConfigured) {
      const saved = localStorage.getItem(LOCAL_ADMINS_KEY);
      if (saved) return JSON.parse(saved);
      localStorage.setItem(LOCAL_ADMINS_KEY, JSON.stringify(defaultAdmins));
      return defaultAdmins;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*, roles:role_id (name)')
        .order('created_at', { ascending: true });

      if (error || !data || data.length === 0) {
        const saved = localStorage.getItem(LOCAL_ADMINS_KEY);
        return saved ? JSON.parse(saved) : defaultAdmins;
      }

      return data.map((row: any) => ({
        ...row,
        role_name: (row.roles?.name as RoleName) || 'ADMIN_BOOKING',
      }));
    } catch {
      return defaultAdmins;
    }
  },

  async createAdmin(payload: {
    full_name: string;
    email: string;
    role_name: RoleName;
  }): Promise<boolean> {
    const current = await this.getAdmins();
    const newAdmin: AdminAccountRow = {
      id: `adm-${Math.random().toString(36).substring(2, 9)}`,
      email: payload.email.trim(),
      full_name: payload.full_name.trim(),
      avatar_url: '',
      role_id: ROLE_ID_MAP[payload.role_name],
      role_name: payload.role_name,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    current.push(newAdmin);
    localStorage.setItem(LOCAL_ADMINS_KEY, JSON.stringify(current));

    await auditService.recordLog({
      action: 'CREATE_ADMIN',
      module: 'admins',
      record_id: newAdmin.email,
      details: { full_name: newAdmin.full_name, role: newAdmin.role_name },
      user_name: 'Super Admin',
    });

    return true;
  },

  async updateAdminRole(id: string, roleName: RoleName): Promise<boolean> {
    const current = await this.getAdmins();
    const updated = current.map((a) =>
      a.id === id
        ? {
            ...a,
            role_id: ROLE_ID_MAP[roleName],
            role_name: roleName,
            updated_at: new Date().toISOString(),
          }
        : a
    );
    localStorage.setItem(LOCAL_ADMINS_KEY, JSON.stringify(updated));

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('profiles')
          .update({ role_id: ROLE_ID_MAP[roleName], updated_at: new Date().toISOString() })
          .eq('id', id);
      } catch (err) {
        console.warn('Supabase updateAdminRole warning:', err);
      }
    }

    await auditService.recordLog({
      action: 'UPDATE_ADMIN_ROLE',
      module: 'admins',
      record_id: id,
      details: { new_role: roleName },
      user_name: 'Super Admin',
    });

    return true;
  },

  async toggleAdminActive(id: string, isActive: boolean): Promise<boolean> {
    const current = await this.getAdmins();
    const updated = current.map((a) =>
      a.id === id ? { ...a, is_active: isActive, updated_at: new Date().toISOString() } : a
    );
    localStorage.setItem(LOCAL_ADMINS_KEY, JSON.stringify(updated));

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('profiles')
          .update({ is_active: isActive, updated_at: new Date().toISOString() })
          .eq('id', id);
      } catch (err) {
        console.warn('Supabase toggleAdminActive warning:', err);
      }
    }

    await auditService.recordLog({
      action: isActive ? 'ACTIVATE_ADMIN' : 'DEACTIVATE_ADMIN',
      module: 'admins',
      record_id: id,
      details: { is_active: isActive },
      user_name: 'Super Admin',
    });

    return true;
  },
};
