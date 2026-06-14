// Tipe data domain Arte Visual — sesuai schema Supabase (lihat supabase/migrations + snippets).

export type Role = "client" | "admin" | "owner";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "awaiting_payment"
  | "dp_paid"
  | "fully_paid"
  | "completed"
  | "cancelled";

export type InvoiceType = "dp" | "pelunasan" | "lembur";
export type InvoiceStatus = "unpaid" | "paid" | "cancelled";

export type PaymentType = "dp" | "final" | "full";
export type PaymentStatus =
  | "pending"
  | "settlement"
  | "capture"
  | "deny"
  | "cancel"
  | "expire"
  | "failure";

export type MediaType = "image" | "video";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  phone_number: string | null;
  role: Role;
  created_at?: string;
  email_opt_in?: boolean;
  unsubscribe_token?: string;
}

export interface Package {
  id: string;
  name: string;
  description: string | null;
  price: number;
  original_price: number | null;
  badge: string | null;
  image_url: string | null;
  features: string[];
  is_active: boolean;
  created_at?: string;
}

export interface Booking {
  id: string;
  client_id: string;
  package_id: string | null;
  event_date: string; // date (YYYY-MM-DD)
  event_time: string | null;
  end_time: string | null;
  location: string;
  latitude: number | null;
  longitude: number | null;
  status: BookingStatus;
  notes: string | null;
  total_amount: number | null;
  closed_at: string | null;
  phone_number: string | null;
  is_whatsapp: boolean;
  instagram_accounts: string[];
  created_at?: string;
  // Relasi (opsional saat di-join)
  packages?: Pick<Package, "id" | "name" | "price" | "image_url"> | null;
  profiles?: Pick<
    Profile,
    "id" | "full_name" | "email" | "phone_number"
  > | null;
}

export interface Invoice {
  id: string;
  booking_id: string;
  payment_id: string | null;
  invoice_number: string | null;
  amount: number;
  is_sent: boolean;
  invoice_type: InvoiceType;
  status: InvoiceStatus;
  dp_percentage: number | null;
  overtime_hours: number | null;
  overtime_rate: number | null;
  notes: string | null;
  created_at?: string;
  bookings?: Pick<Booking, "id" | "client_id" | "event_date"> | null;
}

export interface Payment {
  id: string;
  booking_id: string;
  invoice_id: string | null;
  amount: number;
  payment_type: PaymentType | null;
  midtrans_order_id: string | null;
  snap_token: string | null;
  status: string;
  created_at?: string;
}

export interface GalleryItem {
  id: string;
  media_url: string;
  media_type: MediaType;
  caption: string | null;
  category: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface DriveRecord {
  id: string;
  booking_id: string;
  drive_name: string;
  photo_count: number;
  video_count: number;
  file_size: string | null;
  drive_url: string;
  created_at?: string;
  updated_at?: string;
}

export interface MeetingRecord {
  id: string;
  booking_id: string;
  meeting_type: "online" | "offline";
  status: "requested" | "confirmed" | "cancelled" | "done";
  scheduled_at: string | null;
  admin_notes: string | null;
  client_notes: string | null;
  created_by: "client" | "admin";
  created_at: string;
  updated_at?: string;
}
