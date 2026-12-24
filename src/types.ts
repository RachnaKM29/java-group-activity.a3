export type UserRole = 'ADMIN' | 'ADVERTISER' | 'PUBLISHER';

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  status: string;
  phone: string;
  avatar_initials: string;
  advertiser_id: number | null;
  publisher_id: number | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  active: number;
  space_count?: number;
}

export interface PublisherSummary {
  id: number;
  organization_name: string;
  platform_name: string;
  platform_url: string;
  platform_type: 'WEBSITE' | 'MOBILE_APP' | 'VIDEO_NETWORK';
  monthly_visitors: number;
  audience_summary: string;
  verified: number;
  avg_rating: number;
  ad_space_count: number;
  review_count: number;
  min_daily_rate: number | null;
}

export interface AdSpace {
  id: number;
  publisher_id: number;
  category_id: number;
  category_name: string;
  publisher_platform?: string;
  platform_name?: string;
  organization_name?: string;
  platform_type?: string;
  monthly_visitors?: number;
  avg_rating?: number;
  publisher_verified?: number;
  title: string;
  format: 'BANNER' | 'VIDEO' | 'NATIVE' | 'INTERSTITIAL' | 'SPONSORED';
  dimensions: string;
  placement: string;
  daily_rate: number;
  cpm_rate: number;
  est_daily_impressions: number;
  status: 'AVAILABLE' | 'PAUSED' | 'BOOKED';
  description: string;
  image_url: string;
  available_from: string;
  available_to: string;
  total_bookings?: number;
}

export interface Advertisement {
  id: number;
  advertiser_id: number;
  company_name?: string;
  title: string;
  media_type: 'BANNER' | 'VIDEO';
  media_url: string;
  target_url: string;
  headline: string;
  call_to_action: string;
  file_name: string;
  file_size: number;
  created_at: string;
}

export interface Booking {
  id: number;
  advertiser_id: number;
  publisher_id: number;
  ad_space_id: number;
  advertisement_id: number;
  space_title: string;
  space_format: string;
  space_dimensions: string;
  daily_rate: number;
  advertiser_company: string;
  publisher_platform: string;
  publisher_org: string;
  ad_title: string;
  ad_media_type: 'BANNER' | 'VIDEO';
  ad_media_url: string;
  ad_target_url: string;
  ad_headline: string;
  start_date: string;
  end_date: string;
  days_count: number;
  total_amount: number;
  platform_fee: number;
  publisher_payout: number;
  notes: string;
  publisher_note: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'PAID' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  transaction_ref?: string | null;
  paid_at?: string | null;
  payment_method?: string | null;
  campaign_id?: number | null;
  campaign_status?: string | null;
  total_impressions?: number | null;
  total_clicks?: number | null;
  created_at: string;
}

export interface Campaign {
  id: number;
  booking_id: number;
  name: string;
  space_title: string;
  space_format: string;
  publisher_platform: string;
  advertiser_company: string;
  ad_title: string;
  media_url: string;
  media_type: 'BANNER' | 'VIDEO';
  start_date: string;
  end_date: string;
  budget: number;
  status: 'SCHEDULED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  total_impressions: number;
  total_clicks: number;
  total_spend: number;
  ctr: number;
}

export interface PaymentRecord {
  id: number;
  booking_id: number;
  transaction_ref: string;
  amount: number;
  platform_fee: number;
  publisher_payout: number;
  payment_method: string;
  card_last4: string;
  status: string;
  paid_at: string;
  space_title: string;
  advertiser_company: string;
  publisher_platform: string;
  start_date: string;
  end_date: string;
}

export interface AnalyticsSummary {
  totals: {
    impressions: number;
    clicks: number;
    spend: number;
    revenue: number;
    ctr: number;
    payment_total: number;
    platform_fees: number;
    publisher_earnings: number;
  };
  daily: Array<{
    metric_date: string;
    impressions: number;
    clicks: number;
    spend: number;
    revenue: number;
    ctr: number;
  }>;
  category_breakdown: Array<{
    category: string;
    volume: number;
    bookings: number;
  }>;
}

export interface ReviewItem {
  id: number;
  rating: number;
  comment: string;
  created_at: string;
  advertiser_company: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  link_section: string;
  is_read: number;
  created_at: string;
}

export interface ComplaintItem {
  id: number;
  reporter_id: number;
  reporter_name: string;
  reporter_email: string;
  reporter_role: string;
  booking_id: number | null;
  subject: string;
  category: string;
  description: string;
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';
  admin_resolution: string;
  created_at: string;
  resolved_at: string | null;
}

export interface AdminUserRow {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  phone: string;
  organization_name: string;
  platform_name: string | null;
  monthly_visitors: number | null;
  created_at: string;
}
