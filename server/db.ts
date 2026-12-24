import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function resolveWritableDataDir(): string {
  const candidates = [
    process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : null,
    path.resolve(process.cwd(), 'data'),
    path.resolve(os.tmpdir(), 'meridian_admarket'),
  ].filter((p): p is string => Boolean(p));

  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // try next writable directory candidate
    }
  }
  throw new Error('No writable data directory available for SQLite database.');
}

const DATA_DIR = resolveWritableDataDir();

export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DB_PATH = path.resolve(DATA_DIR, 'meridian_admarket.sqlite');

export const db = new DatabaseSync(DB_PATH);

// Enable foreign keys and WAL mode for relational integrity and concurrency.
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN','ADVERTISER','PUBLISHER')),
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','PENDING','SUSPENDED')),
      phone TEXT DEFAULT '',
      avatar_initials TEXT NOT NULL DEFAULT 'U',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS advertisers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      industry TEXT NOT NULL DEFAULT 'Technology',
      website TEXT DEFAULT '',
      billing_address TEXT DEFAULT '',
      description TEXT DEFAULT '',
      tax_id TEXT DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS publishers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      organization_name TEXT NOT NULL,
      platform_name TEXT NOT NULL,
      platform_url TEXT DEFAULT '',
      platform_type TEXT NOT NULL DEFAULT 'WEBSITE' CHECK(platform_type IN ('WEBSITE','MOBILE_APP','VIDEO_NETWORK')),
      monthly_visitors INTEGER NOT NULL DEFAULT 0,
      audience_summary TEXT DEFAULT '',
      payout_account TEXT DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 1,
      avg_rating REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS ad_spaces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      publisher_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      format TEXT NOT NULL CHECK(format IN ('BANNER','VIDEO','NATIVE','INTERSTITIAL','SPONSORED')),
      dimensions TEXT NOT NULL,
      placement TEXT NOT NULL,
      daily_rate REAL NOT NULL,
      cpm_rate REAL NOT NULL DEFAULT 12.0,
      est_daily_impressions INTEGER NOT NULL DEFAULT 10000,
      status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK(status IN ('AVAILABLE','PAUSED','BOOKED')),
      description TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      available_from TEXT NOT NULL,
      available_to TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (publisher_id) REFERENCES publishers(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS advertisements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      advertiser_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      media_type TEXT NOT NULL CHECK(media_type IN ('BANNER','VIDEO')),
      media_url TEXT NOT NULL,
      target_url TEXT NOT NULL,
      headline TEXT DEFAULT '',
      call_to_action TEXT DEFAULT 'Learn More',
      file_name TEXT DEFAULT '',
      file_size INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (advertiser_id) REFERENCES advertisers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      advertiser_id INTEGER NOT NULL,
      publisher_id INTEGER NOT NULL,
      ad_space_id INTEGER NOT NULL,
      advertisement_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      days_count INTEGER NOT NULL,
      total_amount REAL NOT NULL,
      platform_fee REAL NOT NULL,
      publisher_payout REAL NOT NULL,
      notes TEXT DEFAULT '',
      publisher_note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK(status IN ('PENDING_APPROVAL','APPROVED','REJECTED','PAID','ACTIVE','COMPLETED','CANCELLED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (advertiser_id) REFERENCES advertisers(id) ON DELETE CASCADE,
      FOREIGN KEY (publisher_id) REFERENCES publishers(id) ON DELETE CASCADE,
      FOREIGN KEY (ad_space_id) REFERENCES ad_spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (advertisement_id) REFERENCES advertisements(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL UNIQUE,
      advertiser_id INTEGER NOT NULL,
      transaction_ref TEXT NOT NULL UNIQUE,
      amount REAL NOT NULL,
      platform_fee REAL NOT NULL,
      publisher_payout REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('CARD','BANK_TRANSFER','CORPORATE_INVOICE')),
      card_last4 TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PAID' CHECK(status IN ('PAID','REFUNDED','PENDING')),
      paid_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      FOREIGN KEY (advertiser_id) REFERENCES advertisers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL UNIQUE,
      advertiser_id INTEGER NOT NULL,
      publisher_id INTEGER NOT NULL,
      ad_space_id INTEGER NOT NULL,
      advertisement_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      budget REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK(status IN ('SCHEDULED','ACTIVE','PAUSED','COMPLETED')),
      total_impressions INTEGER NOT NULL DEFAULT 0,
      total_clicks INTEGER NOT NULL DEFAULT 0,
      total_spend REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      FOREIGN KEY (advertiser_id) REFERENCES advertisers(id) ON DELETE CASCADE,
      FOREIGN KEY (publisher_id) REFERENCES publishers(id) ON DELETE CASCADE,
      FOREIGN KEY (ad_space_id) REFERENCES ad_spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (advertisement_id) REFERENCES advertisements(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS analytics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER NOT NULL,
      metric_date TEXT NOT NULL,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      spend REAL NOT NULL DEFAULT 0,
      revenue REAL NOT NULL DEFAULT 0,
      UNIQUE(campaign_id, metric_date),
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      publisher_id INTEGER NOT NULL,
      advertiser_id INTEGER NOT NULL,
      booking_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (publisher_id) REFERENCES publishers(id) ON DELETE CASCADE,
      FOREIGN KEY (advertiser_id) REFERENCES advertisers(id) ON DELETE CASCADE,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('BOOKING','PAYMENT','APPROVAL','CAMPAIGN','SYSTEM','COMPLAINT')),
      link_section TEXT DEFAULT 'overview',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL,
      target_user_id INTEGER,
      booking_id INTEGER,
      subject TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'GENERAL',
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','IN_REVIEW','RESOLVED','DISMISSED')),
      admin_resolution TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ad_spaces_category ON ad_spaces(category_id);
    CREATE INDEX IF NOT EXISTS idx_ad_spaces_publisher ON ad_spaces(publisher_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_advertiser ON bookings(advertiser_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_publisher ON bookings(publisher_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_campaign_date ON analytics(campaign_id, metric_date);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
  `);
}

export function withTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function recalculatePublisherRating(publisherId: number): void {
  const row = db
    .prepare('SELECT COALESCE(ROUND(AVG(rating), 2), 0) AS avg_rating FROM reviews WHERE publisher_id = ?')
    .get(publisherId) as { avg_rating: number } | undefined;
  db.prepare('UPDATE publishers SET avg_rating = ? WHERE id = ?').run(row?.avg_rating ?? 0, publisherId);
}

export function createNotification(
  userId: number,
  title: string,
  message: string,
  type: 'BOOKING' | 'PAYMENT' | 'APPROVAL' | 'CAMPAIGN' | 'SYSTEM' | 'COMPLAINT',
  linkSection = 'overview'
): void {
  db.prepare(
    'INSERT INTO notifications (user_id, title, message, type, link_section) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, title, message, type, linkSection);
}

export function safeUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}
