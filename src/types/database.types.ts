/**
 * Database Types for Dita Henna Art
 * Based on Supabase PostgreSQL schema
 */

export type BookingStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED' // Waiting for DP
  | 'DP_VERIFICATION'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'RESCHEDULE_REQUESTED'
  | 'RESCHEDULE_APPROVED'
  | 'RESCHEDULE_REJECTED';

export type PaymentType = 'DP' | 'FULL' | 'REMAINDER' | 'ADDON' | 'TRANSPORT' | 'PENALTY';
export type PaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type PaymentMethod = 'BANK_TRANSFER' | 'E_WALLET' | 'CASH';

export type RoleName = 'SUPER_ADMIN' | 'ADMIN_BOOKING' | 'ADMIN_FINANCE' | 'ADMIN_CONTENT';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string;
  avatar_frame?: ImageFrameConfig;
  role_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: string;
  name: RoleName;
  description: string;
  created_at: string;
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  module: string;
}

export interface ImageFrameConfig {
  zoom: number; // 100 - 200 (%)
  posX: number; // 0 - 100 (%)
  posY: number; // 0 - 100 (%)
}

export interface PackageFeature {
  id?: string;
  package_id?: string;
  feature_text: string;
  sort_order: number;
}

export interface Package {
  id: string;
  slug: string;
  name: string;
  tagline?: string;
  price: number;
  description: string;
  image_url: string;
  image_frame?: ImageFrameConfig;
  is_active: boolean;
  sort_order: number;
  features?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface AdditionalService {
  id: string;
  name: string;
  code: string;
  unit: string;
  price_per_unit: number;
  description?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Customer {
  id: string;
  full_name: string;
  whatsapp_number: string;
  email?: string;
  total_bookings?: number;
  total_spent?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface BookingAddon {
  id?: string;
  booking_id?: string;
  service_id: string;
  service_name: string;
  unit_price: number;
  quantity: number;
  total_price: number;
  notes?: string;
}

export interface BookingAttachment {
  id?: string;
  booking_id?: string;
  file_url: string;
  file_name: string;
  file_type: string;
  created_at?: string;
}

export interface BookingStatusHistory {
  id: string;
  booking_id: string;
  previous_status: BookingStatus;
  new_status: BookingStatus;
  changed_by?: string;
  changed_by_name?: string;
  notes?: string;
  created_at: string;
}

export interface BookingEntitlement {
  id: string;
  booking_id: string;
  session_type: 'LAMARAN' | 'AFTER_WEDDING' | null;
  is_used: boolean;
  used_at?: string | null;
  used_event_date?: string | null;
  admin_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: string;
  booking_code: string;
  customer_id?: string;
  customer_name: string;
  customer_whatsapp: string;
  customer_email?: string;
  
  event_type: string;
  event_date: string;
  event_time: string;
  event_address: string;
  event_city: string;
  event_lat?: number | null;
  event_lng?: number | null;
  location_map_url?: string | null;
  notes?: string;
  event_notes?: string;

  // Package snapshot (preserves original transaction details)
  package_id: string;
  package_name_snapshot: string;
  package_price_snapshot: number;
  package_features_snapshot: string[];
  
  // Cost breakdown
  addons_total: number;
  transport_cost: number;
  total_amount: number;
  deposit_amount: number; // Exactly 50% of package_price_snapshot only
  remaining_amount: number;

  status: BookingStatus;
  cancellation_reason?: string;
  rejection_reason?: string;
  
  // Reschedule tracking
  original_event_date?: string;
  reschedule_notes?: string;

  // Press On Nails tracking
  press_on_nails_returned?: boolean;
  press_on_nails_penalty?: number;

  admin_notes?: string;
  created_at: string;
  updated_at: string;

  // Joined relations
  addons?: BookingAddon[];
  booking_addons?: any[];
  attachments?: BookingAttachment[];
  booking_attachments?: any[];
  status_history?: BookingStatusHistory[];
  booking_status_history?: any[];
  entitlement?: BookingEntitlement;
  payments?: Payment[];
}

export interface Payment {
  id: string;
  booking_id: string;
  payment_type: PaymentType;
  amount: number;
  payment_method: PaymentMethod;
  proof_file_url?: string;
  status: PaymentStatus;
  verified_by?: string;
  verified_by_name?: string;
  verified_at?: string;
  rejected_reason?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface CalendarBlock {
  id: string;
  start_date: string;
  end_date: string;
  reason: string;
  created_by?: string;
  created_at: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  category: string;
  image_url: string;
  image_frame?: ImageFrameConfig;
  description?: string;
  is_published: boolean;
  sort_order: number;
  created_at: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'BOOKING_NEW' | 'DP_UPLOADED' | 'RESCHEDULE' | 'INQUIRY' | 'ALERT';
  reference_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  user_name?: string;
  action: string;
  module: string;
  record_id?: string;
  details?: Record<string, any>;
  ip_address?: string;
  created_at: string;
}
