import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import {
  db,
  UPLOAD_DIR,
  withTransaction,
  recalculatePublisherRating,
  createNotification,
  safeUrl,
} from './db.ts';
import {
  hashPassword,
  verifyPassword,
  createSession,
  revokeSession,
  requireAuth,
  optionalAuth,
  requireRole,
  computeInitials,
  type AuthedRequest,
} from './auth.ts';
import { buildJavaProjectZip } from './javaExporter.ts';

export const apiRouter = express.Router();

const ALLOWED_MIMES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIMES[file.mimetype] || '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype in ALLOWED_MIMES) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed: PNG, JPG, WEBP, GIF, MP4, WEBM.'));
    }
  },
});

function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function getDaysInclusive(start: string, end: string): number {
  const s = new Date(`${start}T00:00:00Z`).getTime();
  const e = new Date(`${end}T00:00:00Z`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  return Math.round((e - s) / (24 * 60 * 60 * 1000)) + 1;
}

function parseId(raw: unknown): number | null {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function handleError(res: express.Response, err: unknown, fallback = 'Request failed'): void {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues[0]?.message || 'Invalid input data.' });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  if (msg.includes('UNIQUE constraint failed')) {
    res.status(409).json({ error: 'A record with this unique value already exists.' });
    return;
  }
  res.status(500).json({ error: msg || fallback });
}

// ---------- AUTH ----------

const registerSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  full_name: z.string().min(2, 'Full name is required.'),
  role: z.enum(['ADVERTISER', 'PUBLISHER']),
  phone: z.string().optional().default(''),
  company_name: z.string().min(2, 'Company or organization name is required.'),
  platform_name: z.string().optional().default(''),
  platform_type: z.enum(['WEBSITE', 'MOBILE_APP', 'VIDEO_NETWORK']).optional().default('WEBSITE'),
  website: z.string().optional().default(''),
  industry: z.string().optional().default('Technology'),
  monthly_visitors: z.coerce.number().int().min(0).optional().default(50000),
});

apiRouter.post('/auth/register', (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const cleanUrl = safeUrl(data.website);
    const result = withTransaction(() => {
      const userId = Number(
        db
          .prepare(
            `INSERT INTO users (email, password_hash, full_name, role, status, phone, avatar_initials)
             VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?)`
          )
          .run(
            email,
            hashPassword(data.password),
            data.full_name.trim(),
            data.role,
            data.phone.trim(),
            computeInitials(data.full_name)
          ).lastInsertRowid
      );

      let advertiserId: number | null = null;
      let publisherId: number | null = null;

      if (data.role === 'ADVERTISER') {
        advertiserId = Number(
          db
            .prepare(
              `INSERT INTO advertisers (user_id, company_name, industry, website, description, verified)
               VALUES (?, ?, ?, ?, '', 1)`
            )
            .run(userId, data.company_name.trim(), data.industry.trim(), cleanUrl).lastInsertRowid
        );
      } else {
        publisherId = Number(
          db
            .prepare(
              `INSERT INTO publishers (user_id, organization_name, platform_name, platform_url, platform_type, monthly_visitors, verified, avg_rating)
               VALUES (?, ?, ?, ?, ?, ?, 1, 0)`
            )
            .run(
              userId,
              data.company_name.trim(),
              (data.platform_name || data.company_name).trim(),
              cleanUrl,
              data.platform_type,
              data.monthly_visitors
            ).lastInsertRowid
        );
      }

      const token = createSession(userId);
      createNotification(
        userId,
        'Welcome to Meridian AdMarket',
        data.role === 'ADVERTISER'
          ? 'Your advertiser account is ready. Browse available ad spaces or upload your first creative.'
          : 'Your publisher account is ready. Create your first ad space to begin receiving booking requests.',
        'SYSTEM',
        'overview'
      );

      const admins = db.prepare("SELECT id FROM users WHERE role = 'ADMIN'").all() as Array<{ id: number }>;
      for (const a of admins) {
        createNotification(
          a.id,
          `New ${data.role === 'ADVERTISER' ? 'Advertiser' : 'Publisher'} Registered`,
          `${data.company_name} (${email}) joined the marketplace.`,
          'SYSTEM',
          'users'
        );
      }

      return {
        token,
        user: {
          id: userId,
          email,
          full_name: data.full_name.trim(),
          role: data.role,
          status: 'ACTIVE',
          phone: data.phone.trim(),
          avatar_initials: computeInitials(data.full_name),
          advertiser_id: advertiserId,
          publisher_id: publisherId,
        },
      };
    });

    res.status(201).json(result);
  } catch (err) {
    handleError(res, err, 'Registration failed.');
  }
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

apiRouter.post('/auth/login', (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const email = data.email.trim().toLowerCase();
    const row = db
      .prepare(
        `SELECT u.id, u.email, u.password_hash, u.full_name, u.role, u.status, u.phone, u.avatar_initials,
                a.id AS advertiser_id,
                p.id AS publisher_id
         FROM users u
         LEFT JOIN advertisers a ON a.user_id = u.id
         LEFT JOIN publishers p ON p.user_id = u.id
         WHERE u.email = ?`
      )
      .get(email) as
      | {
          id: number;
          email: string;
          password_hash: string;
          full_name: string;
          role: 'ADMIN' | 'ADVERTISER' | 'PUBLISHER';
          status: string;
          phone: string;
          avatar_initials: string;
          advertiser_id: number | null;
          publisher_id: number | null;
        }
      | undefined;

    if (!row || !verifyPassword(data.password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (row.status === 'SUSPENDED') {
      res.status(403).json({ error: 'This account is currently suspended. Contact platform support.' });
      return;
    }

    const token = createSession(row.id);
    res.json({
      token,
      user: {
        id: row.id,
        email: row.email,
        full_name: row.full_name,
        role: row.role,
        status: row.status,
        phone: row.phone,
        avatar_initials: row.avatar_initials,
        advertiser_id: row.advertiser_id ?? null,
        publisher_id: row.publisher_id ?? null,
      },
    });
  } catch (err) {
    handleError(res, err, 'Login failed.');
  }
});

apiRouter.post('/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.authToken) revokeSession(req.authToken);
  res.json({ ok: true });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

// ---------- PUBLIC MARKETPLACE ----------

apiRouter.get('/public/overview', (_req, res) => {
  const activeSpaces = (db.prepare("SELECT COUNT(*) AS c FROM ad_spaces WHERE status = 'AVAILABLE'").get() as { c: number }).c;
  const publishers = (db.prepare('SELECT COUNT(*) AS c FROM publishers').get() as { c: number }).c;
  const monthlyReach = (db.prepare('SELECT COALESCE(SUM(monthly_visitors), 0) AS s FROM publishers').get() as { s: number }).s;
  const totalImpressions = (db.prepare('SELECT COALESCE(SUM(total_impressions), 0) AS s FROM campaigns').get() as { s: number }).s;
  const totalClicks = (db.prepare('SELECT COALESCE(SUM(total_clicks), 0) AS s FROM campaigns').get() as { s: number }).s;
  const avgCtr = totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;
  res.json({
    available_spaces: activeSpaces,
    verified_publishers: publishers,
    monthly_reach: monthlyReach,
    avg_ctr: avgCtr,
  });
});

apiRouter.get('/categories', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description, c.active,
              COUNT(s.id) AS space_count
       FROM categories c
       LEFT JOIN ad_spaces s ON s.category_id = c.id
       GROUP BY c.id
       ORDER BY c.name ASC`
    )
    .all();
  res.json({ categories: rows });
});

apiRouter.get('/publishers', (req, res) => {
  const search = String(req.query.search || '').trim();
  const type = String(req.query.type || '').trim();
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (search) {
    clauses.push('(p.platform_name LIKE ? OR p.organization_name LIKE ? OR p.audience_summary LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  if (type && ['WEBSITE', 'MOBILE_APP', 'VIDEO_NETWORK'].includes(type)) {
    clauses.push('p.platform_type = ?');
    params.push(type);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT p.id, p.organization_name, p.platform_name, p.platform_url, p.platform_type,
              p.monthly_visitors, p.audience_summary, p.verified, p.avg_rating,
              COUNT(DISTINCT s.id) AS ad_space_count,
              COUNT(DISTINCT r.id) AS review_count,
              MIN(s.daily_rate) AS min_daily_rate
       FROM publishers p
       LEFT JOIN ad_spaces s ON s.publisher_id = p.id AND s.status = 'AVAILABLE'
       LEFT JOIN reviews r ON r.publisher_id = p.id
       ${where}
       GROUP BY p.id
       ORDER BY p.monthly_visitors DESC`
    )
    .all(...params);
  res.json({ publishers: rows });
});

apiRouter.get('/publishers/:id/reviews', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid publisher ID.' });
    return;
  }
  const rows = db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.created_at, a.company_name AS advertiser_company
       FROM reviews r
       JOIN advertisers a ON a.id = r.advertiser_id
       WHERE r.publisher_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(id);
  res.json({ reviews: rows });
});

apiRouter.get('/ad-spaces', optionalAuth, (req: AuthedRequest, res) => {
  const search = String(req.query.search || '').trim();
  const categoryId = req.query.category_id ? parseId(req.query.category_id) : null;
  const format = String(req.query.format || '').trim();
  const publisherId = req.query.publisher_id ? parseId(req.query.publisher_id) : null;
  const maxPrice = req.query.max_price ? Number(req.query.max_price) : null;
  const sort = String(req.query.sort || 'recommended');
  const includeAll = req.query.include_all === 'true' && req.user?.role === 'ADMIN';

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (!includeAll) {
    clauses.push("s.status = 'AVAILABLE'");
  }
  if (search) {
    clauses.push('(s.title LIKE ? OR s.description LIKE ? OR p.platform_name LIKE ? OR c.name LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (categoryId) {
    clauses.push('s.category_id = ?');
    params.push(categoryId);
  }
  if (format && ['BANNER', 'VIDEO', 'NATIVE', 'INTERSTITIAL', 'SPONSORED'].includes(format)) {
    clauses.push('s.format = ?');
    params.push(format);
  }
  if (publisherId) {
    clauses.push('s.publisher_id = ?');
    params.push(publisherId);
  }
  if (maxPrice && Number.isFinite(maxPrice) && maxPrice > 0) {
    clauses.push('s.daily_rate <= ?');
    params.push(maxPrice);
  }

  let orderBy = 'p.avg_rating DESC, s.est_daily_impressions DESC';
  if (sort === 'price_asc') orderBy = 's.daily_rate ASC';
  if (sort === 'price_desc') orderBy = 's.daily_rate DESC';
  if (sort === 'impressions_desc') orderBy = 's.est_daily_impressions DESC';

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT s.*, c.name AS category_name, p.platform_name, p.organization_name,
              p.platform_type, p.monthly_visitors, p.avg_rating, p.verified AS publisher_verified
       FROM ad_spaces s
       JOIN categories c ON c.id = s.category_id
       JOIN publishers p ON p.id = s.publisher_id
       ${where}
       ORDER BY ${orderBy}`
    )
    .all(...params);

  res.json({ ad_spaces: rows });
});

apiRouter.get('/ad-spaces/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid ad space ID.' });
    return;
  }
  const space = db
    .prepare(
      `SELECT s.*, c.name AS category_name, p.platform_name, p.organization_name,
              p.platform_type, p.monthly_visitors, p.audience_summary, p.avg_rating, p.platform_url
       FROM ad_spaces s
       JOIN categories c ON c.id = s.category_id
       JOIN publishers p ON p.id = s.publisher_id
       WHERE s.id = ?`
    )
    .get(id);
  if (!space) {
    res.status(404).json({ error: 'Ad space not found.' });
    return;
  }
  const reviews = db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.created_at, a.company_name AS advertiser_company
       FROM reviews r
       JOIN advertisers a ON a.id = r.advertiser_id
       JOIN ad_spaces s ON s.publisher_id = r.publisher_id
       WHERE s.id = ?
       ORDER BY r.created_at DESC
       LIMIT 6`
    )
    .all(id);
  res.json({ ad_space: space, reviews });
});

// Serve uploaded media safely with strict path traversal check
apiRouter.get('/uploads/:filename', (req, res) => {
  const fileName = path.basename(req.params.filename);
  const resolved = path.resolve(UPLOAD_DIR, fileName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.sendFile(resolved);
});

// ---------- PROFILE MANAGEMENT ----------

apiRouter.get('/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const baseUser = db
    .prepare('SELECT id, email, full_name, role, status, phone, avatar_initials, created_at FROM users WHERE id = ?')
    .get(user.id);
  let profile = null;
  if (user.role === 'ADVERTISER') {
    profile = db.prepare('SELECT * FROM advertisers WHERE user_id = ?').get(user.id);
  } else if (user.role === 'PUBLISHER') {
    profile = db.prepare('SELECT * FROM publishers WHERE user_id = ?').get(user.id);
  }
  res.json({ user: baseUser, profile });
});

apiRouter.put('/profile', requireAuth, (req: AuthedRequest, res) => {
  try {
    const user = req.user!;
    const schema = z.object({
      full_name: z.string().min(2),
      phone: z.string().optional().default(''),
      company_name: z.string().optional(),
      industry: z.string().optional(),
      website: z.string().optional(),
      billing_address: z.string().optional(),
      description: z.string().optional(),
      tax_id: z.string().optional(),
      organization_name: z.string().optional(),
      platform_name: z.string().optional(),
      platform_url: z.string().optional(),
      platform_type: z.enum(['WEBSITE', 'MOBILE_APP', 'VIDEO_NETWORK']).optional(),
      monthly_visitors: z.coerce.number().int().min(0).optional(),
      audience_summary: z.string().optional(),
      payout_account: z.string().optional(),
    });
    const d = schema.parse(req.body);

    withTransaction(() => {
      db.prepare('UPDATE users SET full_name = ?, phone = ?, avatar_initials = ? WHERE id = ?').run(
        d.full_name.trim(),
        d.phone.trim(),
        computeInitials(d.full_name),
        user.id
      );

      if (user.role === 'ADVERTISER' && user.advertiser_id) {
        db.prepare(
          `UPDATE advertisers
           SET company_name = COALESCE(?, company_name),
               industry = COALESCE(?, industry),
               website = COALESCE(?, website),
               billing_address = COALESCE(?, billing_address),
               description = COALESCE(?, description),
               tax_id = COALESCE(?, tax_id)
           WHERE user_id = ?`
        ).run(
          d.company_name?.trim() || null,
          d.industry?.trim() || null,
          d.website !== undefined ? safeUrl(d.website) : null,
          d.billing_address?.trim() ?? null,
          d.description?.trim() ?? null,
          d.tax_id?.trim() ?? null,
          user.id
        );
      } else if (user.role === 'PUBLISHER' && user.publisher_id) {
        db.prepare(
          `UPDATE publishers
           SET organization_name = COALESCE(?, organization_name),
               platform_name = COALESCE(?, platform_name),
               platform_url = COALESCE(?, platform_url),
               platform_type = COALESCE(?, platform_type),
               monthly_visitors = COALESCE(?, monthly_visitors),
               audience_summary = COALESCE(?, audience_summary),
               payout_account = COALESCE(?, payout_account)
           WHERE user_id = ?`
        ).run(
          d.organization_name?.trim() || null,
          d.platform_name?.trim() || null,
          d.platform_url !== undefined ? safeUrl(d.platform_url) : null,
          d.platform_type ?? null,
          d.monthly_visitors ?? null,
          d.audience_summary?.trim() ?? null,
          d.payout_account?.trim() ?? null,
          user.id
        );
      }
    });

    res.json({ ok: true, message: 'Profile updated successfully.' });
  } catch (err) {
    handleError(res, err, 'Could not update profile.');
  }
});

// ---------- ADVERTISER: AD CREATIVES & FILE UPLOADS ----------

apiRouter.get('/advertisements', requireAuth, requireRole('ADVERTISER', 'ADMIN'), (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.role === 'ADMIN') {
    const rows = db
      .prepare(
        `SELECT ad.*, a.company_name
         FROM advertisements ad
         JOIN advertisers a ON a.id = ad.advertiser_id
         ORDER BY ad.created_at DESC`
      )
      .all();
    res.json({ advertisements: rows });
    return;
  }
  const rows = db
    .prepare('SELECT * FROM advertisements WHERE advertiser_id = ? ORDER BY created_at DESC')
    .all(user.advertiser_id!);
  res.json({ advertisements: rows });
});

apiRouter.post(
  '/advertisements',
  requireAuth,
  requireRole('ADVERTISER'),
  (req: AuthedRequest, res, next) => {
    upload.single('media_file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'File upload failed.' });
        return;
      }
      next();
    });
  },
  (req: AuthedRequest, res) => {
    try {
      const schema = z.object({
        title: z.string().min(2, 'Ad title is required.'),
        media_type: z.enum(['BANNER', 'VIDEO']),
        target_url: z.string().min(4, 'Valid destination URL is required.'),
        headline: z.string().optional().default(''),
        call_to_action: z.string().optional().default('Learn More'),
        external_media_url: z.string().optional().default(''),
      });
      const d = schema.parse(req.body);
      const targetUrl = safeUrl(d.target_url);
      if (!targetUrl) {
        res.status(400).json({ error: 'Destination URL must start with http:// or https://.' });
        return;
      }

      let mediaUrl = '';
      let fileName = '';
      let fileSize = 0;

      if (req.file) {
        mediaUrl = `/api/uploads/${req.file.filename}`;
        fileName = req.file.originalname.slice(0, 120);
        fileSize = req.file.size;
      } else if (d.external_media_url) {
        mediaUrl = safeUrl(d.external_media_url);
        fileName = path.basename(mediaUrl.split('?')[0] || 'creative');
      }

      if (!mediaUrl) {
        res.status(400).json({ error: 'Upload a banner image or video file (or provide a valid media URL).' });
        return;
      }

      const id = Number(
        db
          .prepare(
            `INSERT INTO advertisements (advertiser_id, title, media_type, media_url, target_url, headline, call_to_action, file_name, file_size)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            req.user!.advertiser_id!,
            d.title.trim(),
            d.media_type,
            mediaUrl,
            targetUrl,
            d.headline.trim(),
            d.call_to_action.trim() || 'Learn More',
            fileName,
            fileSize
          ).lastInsertRowid
      );

      const ad = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(id);
      res.status(201).json({ advertisement: ad });
    } catch (err) {
      handleError(res, err, 'Could not upload advertisement.');
    }
  }
);

apiRouter.delete('/advertisements/:id', requireAuth, requireRole('ADVERTISER', 'ADMIN'), (req: AuthedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid advertisement ID.' });
    return;
  }
  const existing = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(id) as
    | { id: number; advertiser_id: number; media_url: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Advertisement not found.' });
    return;
  }
  if (req.user!.role === 'ADVERTISER' && existing.advertiser_id !== req.user!.advertiser_id) {
    res.status(403).json({ error: 'Not authorized to delete this advertisement.' });
    return;
  }
  const activeBooking = db
    .prepare("SELECT id FROM bookings WHERE advertisement_id = ? AND status IN ('ACTIVE','PAID','APPROVED','PENDING_APPROVAL') LIMIT 1")
    .get(id);
  if (activeBooking) {
    res.status(409).json({ error: 'Cannot delete an advertisement tied to an open or active booking.' });
    return;
  }
  db.prepare('DELETE FROM advertisements WHERE id = ?').run(id);
  if (existing.media_url.startsWith('/api/uploads/')) {
    const filePath = path.resolve(UPLOAD_DIR, path.basename(existing.media_url));
    if (filePath.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  res.json({ ok: true });
});

// ---------- PUBLISHER: AD SPACE CRUD ----------

apiRouter.get('/publisher/ad-spaces', requireAuth, requireRole('PUBLISHER'), (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, c.name AS category_name,
              COUNT(DISTINCT b.id) AS total_bookings
       FROM ad_spaces s
       JOIN categories c ON c.id = s.category_id
       LEFT JOIN bookings b ON b.ad_space_id = s.id
       WHERE s.publisher_id = ?
       GROUP BY s.id
       ORDER BY s.created_at DESC`
    )
    .all(req.user!.publisher_id!);
  res.json({ ad_spaces: rows });
});

const adSpaceSchema = z.object({
  category_id: z.coerce.number().int().positive(),
  title: z.string().min(3, 'Title must be at least 3 characters.'),
  format: z.enum(['BANNER', 'VIDEO', 'NATIVE', 'INTERSTITIAL', 'SPONSORED']),
  dimensions: z.string().min(2, 'Dimensions are required.'),
  placement: z.string().min(2, 'Placement description is required.'),
  daily_rate: z.coerce.number().positive('Daily rate must be positive.'),
  cpm_rate: z.coerce.number().positive().optional().default(14),
  est_daily_impressions: z.coerce.number().int().positive().optional().default(12000),
  description: z.string().optional().default(''),
  image_url: z.string().optional().default(''),
  available_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  available_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(['AVAILABLE', 'PAUSED', 'BOOKED']).optional().default('AVAILABLE'),
});

const DEFAULT_IMAGES_BY_FORMAT: Record<string, string> = {
  BANNER: '/src/assets/images/adspace_tech_news_1798107515484.jpg',
  VIDEO: '/src/assets/images/adspace_video_stream_1798107512628.jpg',
  NATIVE: '/src/assets/images/adspace_fintech_daily_1798107514142.jpg',
  INTERSTITIAL: '/src/assets/images/adspace_mobile_lifestyle_1798107516709.jpg',
  SPONSORED: '/src/assets/images/adspace_fintech_daily_1798107514142.jpg',
};

apiRouter.post('/ad-spaces', requireAuth, requireRole('PUBLISHER'), (req: AuthedRequest, res) => {
  try {
    const d = adSpaceSchema.parse(req.body);
    if (d.available_to < d.available_from) {
      res.status(400).json({ error: 'End availability date must be on or after start date.' });
      return;
    }
    const imgUrl = safeUrl(d.image_url) || DEFAULT_IMAGES_BY_FORMAT[d.format];
    const id = Number(
      db
        .prepare(
          `INSERT INTO ad_spaces (publisher_id, category_id, title, format, dimensions, placement, daily_rate, cpm_rate, est_daily_impressions, status, description, image_url, available_from, available_to)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          req.user!.publisher_id!,
          d.category_id,
          d.title.trim(),
          d.format,
          d.dimensions.trim(),
          d.placement.trim(),
          d.daily_rate,
          d.cpm_rate,
          d.est_daily_impressions,
          d.status,
          d.description.trim(),
          imgUrl,
          d.available_from,
          d.available_to
        ).lastInsertRowid
    );
    const space = db.prepare('SELECT * FROM ad_spaces WHERE id = ?').get(id);
    res.status(201).json({ ad_space: space });
  } catch (err) {
    handleError(res, err, 'Could not create ad space.');
  }
});

apiRouter.put('/ad-spaces/:id', requireAuth, requireRole('PUBLISHER', 'ADMIN'), (req: AuthedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid ad space ID.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM ad_spaces WHERE id = ?').get(id) as
      | { id: number; publisher_id: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Ad space not found.' });
      return;
    }
    if (req.user!.role === 'PUBLISHER' && existing.publisher_id !== req.user!.publisher_id) {
      res.status(403).json({ error: 'Not authorized to modify this ad space.' });
      return;
    }
    const partial = adSpaceSchema.partial().parse(req.body);
    db.prepare(
      `UPDATE ad_spaces
       SET category_id = COALESCE(?, category_id),
           title = COALESCE(?, title),
           format = COALESCE(?, format),
           dimensions = COALESCE(?, dimensions),
           placement = COALESCE(?, placement),
           daily_rate = COALESCE(?, daily_rate),
           cpm_rate = COALESCE(?, cpm_rate),
           est_daily_impressions = COALESCE(?, est_daily_impressions),
           description = COALESCE(?, description),
           available_from = COALESCE(?, available_from),
           available_to = COALESCE(?, available_to),
           status = COALESCE(?, status)
       WHERE id = ?`
    ).run(
      partial.category_id ?? null,
      partial.title?.trim() ?? null,
      partial.format ?? null,
      partial.dimensions?.trim() ?? null,
      partial.placement?.trim() ?? null,
      partial.daily_rate ?? null,
      partial.cpm_rate ?? null,
      partial.est_daily_impressions ?? null,
      partial.description?.trim() ?? null,
      partial.available_from ?? null,
      partial.available_to ?? null,
      partial.status ?? null,
      id
    );
    const updated = db.prepare('SELECT * FROM ad_spaces WHERE id = ?').get(id);
    res.json({ ad_space: updated });
  } catch (err) {
    handleError(res, err, 'Could not update ad space.');
  }
});

apiRouter.delete('/ad-spaces/:id', requireAuth, requireRole('PUBLISHER', 'ADMIN'), (req: AuthedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid ad space ID.' });
    return;
  }
  const existing = db.prepare('SELECT id, publisher_id FROM ad_spaces WHERE id = ?').get(id) as
    | { id: number; publisher_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Ad space not found.' });
    return;
  }
  if (req.user!.role === 'PUBLISHER' && existing.publisher_id !== req.user!.publisher_id) {
    res.status(403).json({ error: 'Not authorized to delete this ad space.' });
    return;
  }
  const activeBooking = db
    .prepare("SELECT id FROM bookings WHERE ad_space_id = ? AND status IN ('PENDING_APPROVAL','APPROVED','PAID','ACTIVE') LIMIT 1")
    .get(id);
  if (activeBooking) {
    res.status(409).json({ error: 'Cannot delete an ad space with active or pending bookings.' });
    return;
  }
  db.prepare('DELETE FROM ad_spaces WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------- BOOKINGS, APPROVALS, PAYMENTS & CAMPAIGNS ----------

apiRouter.get('/bookings', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const statusFilter = String(req.query.status || '').trim();
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (user.role === 'ADVERTISER') {
    clauses.push('b.advertiser_id = ?');
    params.push(user.advertiser_id!);
  } else if (user.role === 'PUBLISHER') {
    clauses.push('b.publisher_id = ?');
    params.push(user.publisher_id!);
  }

  if (statusFilter) {
    clauses.push('b.status = ?');
    params.push(statusFilter);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT b.*,
              s.title AS space_title, s.format AS space_format, s.dimensions AS space_dimensions, s.daily_rate,
              a.company_name AS advertiser_company, a.user_id AS advertiser_user_id,
              p.platform_name AS publisher_platform, p.organization_name AS publisher_org, p.user_id AS publisher_user_id,
              ad.title AS ad_title, ad.media_type AS ad_media_type, ad.media_url AS ad_media_url, ad.target_url AS ad_target_url, ad.headline AS ad_headline,
              pay.transaction_ref, pay.paid_at, pay.payment_method,
              c.id AS campaign_id, c.status AS campaign_status, c.total_impressions, c.total_clicks
       FROM bookings b
       JOIN ad_spaces s ON s.id = b.ad_space_id
       JOIN advertisers a ON a.id = b.advertiser_id
       JOIN publishers p ON p.id = b.publisher_id
       JOIN advertisements ad ON ad.id = b.advertisement_id
       LEFT JOIN payments pay ON pay.booking_id = b.id
       LEFT JOIN campaigns c ON c.booking_id = b.id
       ${where}
       ORDER BY b.created_at DESC`
    )
    .all(...params);

  res.json({ bookings: rows });
});

apiRouter.post('/bookings', requireAuth, requireRole('ADVERTISER'), (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      ad_space_id: z.coerce.number().int().positive(),
      advertisement_id: z.coerce.number().int().positive(),
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      notes: z.string().optional().default(''),
    });
    const d = schema.parse(req.body);
    const days = getDaysInclusive(d.start_date, d.end_date);
    if (days < 1 || days > 180) {
      res.status(400).json({ error: 'Campaign duration must be between 1 and 180 days.' });
      return;
    }

    const space = db
      .prepare('SELECT id, publisher_id, title, daily_rate, status FROM ad_spaces WHERE id = ?')
      .get(d.ad_space_id) as
      | { id: number; publisher_id: number; title: string; daily_rate: number; status: string }
      | undefined;
    if (!space || space.status !== 'AVAILABLE') {
      res.status(404).json({ error: 'Selected ad space is not currently available.' });
      return;
    }

    const ad = db
      .prepare('SELECT id, advertiser_id, title FROM advertisements WHERE id = ?')
      .get(d.advertisement_id) as { id: number; advertiser_id: number; title: string } | undefined;
    if (!ad || ad.advertiser_id !== req.user!.advertiser_id) {
      res.status(403).json({ error: 'Selected advertisement does not belong to your account.' });
      return;
    }

    // Recompute all monetary values on the server from the authoritative daily rate
    const totalAmount = Number((space.daily_rate * days).toFixed(2));
    const platformFee = Number((totalAmount * 0.1).toFixed(2));
    const publisherPayout = Number((totalAmount - platformFee).toFixed(2));

    const booking = withTransaction(() => {
      const id = Number(
        db
          .prepare(
            `INSERT INTO bookings (advertiser_id, publisher_id, ad_space_id, advertisement_id, start_date, end_date, days_count, total_amount, platform_fee, publisher_payout, notes, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_APPROVAL')`
          )
          .run(
            req.user!.advertiser_id!,
            space.publisher_id,
            space.id,
            ad.id,
            d.start_date,
            d.end_date,
            days,
            totalAmount,
            platformFee,
            publisherPayout,
            d.notes.trim()
          ).lastInsertRowid
      );

      const pubOwner = db.prepare('SELECT user_id FROM publishers WHERE id = ?').get(space.publisher_id) as { user_id: number };
      createNotification(
        pubOwner.user_id,
        'New Booking Request Received',
        `A ${days}-day booking request ($${totalAmount.toLocaleString()}) was submitted for ${space.title}.`,
        'BOOKING',
        'bookings'
      );

      return db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
    });

    res.status(201).json({ booking });
  } catch (err) {
    handleError(res, err, 'Could not submit booking request.');
  }
});

apiRouter.post('/bookings/:id/review', requireAuth, requireRole('PUBLISHER', 'ADMIN'), (req: AuthedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }
    const schema = z.object({
      decision: z.enum(['APPROVE', 'REJECT']),
      publisher_note: z.string().optional().default(''),
    });
    const d = schema.parse(req.body);

    const booking = db
      .prepare(
        `SELECT b.*, s.title AS space_title, a.user_id AS advertiser_user_id
         FROM bookings b
         JOIN ad_spaces s ON s.id = b.ad_space_id
         JOIN advertisers a ON a.id = b.advertiser_id
         WHERE b.id = ?`
      )
      .get(id) as
      | {
          id: number;
          publisher_id: number;
          status: string;
          total_amount: number;
          space_title: string;
          advertiser_user_id: number;
        }
      | undefined;

    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (req.user!.role === 'PUBLISHER' && booking.publisher_id !== req.user!.publisher_id) {
      res.status(403).json({ error: 'Not authorized to review this booking.' });
      return;
    }
    if (booking.status !== 'PENDING_APPROVAL') {
      res.status(409).json({ error: 'Only pending booking requests can be approved or rejected.' });
      return;
    }

    const newStatus = d.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    withTransaction(() => {
      db.prepare("UPDATE bookings SET status = ?, publisher_note = ?, updated_at = datetime('now') WHERE id = ?").run(
        newStatus,
        d.publisher_note.trim(),
        id
      );
      createNotification(
        booking.advertiser_user_id,
        d.decision === 'APPROVE' ? 'Booking Approved — Payment Ready' : 'Booking Request Rejected',
        d.decision === 'APPROVE'
          ? `Your booking for ${booking.space_title} ($${booking.total_amount.toLocaleString()}) was approved. Complete payment to schedule your campaign.`
          : `Your booking for ${booking.space_title} was declined. ${d.publisher_note.trim()}`,
        'APPROVAL',
        'bookings'
      );
    });

    res.json({ ok: true, status: newStatus });
  } catch (err) {
    handleError(res, err, 'Could not process booking review.');
  }
});

apiRouter.post('/bookings/:id/pay', requireAuth, requireRole('ADVERTISER'), (req: AuthedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }
    const schema = z.object({
      payment_method: z.enum(['CARD', 'BANK_TRANSFER', 'CORPORATE_INVOICE']).default('CARD'),
      card_last4: z.string().regex(/^\d{0,4}$/).optional().default('4242'),
    });
    const d = schema.parse(req.body);

    const booking = db
      .prepare(
        `SELECT b.*, s.title AS space_title, s.est_daily_impressions, p.user_id AS publisher_user_id, ad.title AS ad_title
         FROM bookings b
         JOIN ad_spaces s ON s.id = b.ad_space_id
         JOIN publishers p ON p.id = b.publisher_id
         JOIN advertisements ad ON ad.id = b.advertisement_id
         WHERE b.id = ?`
      )
      .get(id) as
      | {
          id: number;
          advertiser_id: number;
          publisher_id: number;
          ad_space_id: number;
          advertisement_id: number;
          start_date: string;
          end_date: string;
          days_count: number;
          total_amount: number;
          platform_fee: number;
          publisher_payout: number;
          status: string;
          space_title: string;
          est_daily_impressions: number;
          publisher_user_id: number;
          ad_title: string;
        }
      | undefined;

    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.advertiser_id !== req.user!.advertiser_id) {
      res.status(403).json({ error: 'Not authorized to pay for this booking.' });
      return;
    }
    if (booking.status !== 'APPROVED') {
      res.status(409).json({ error: 'Booking must be approved by the publisher before payment.' });
      return;
    }

    const txnRef = `TXN-MRD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomInt(1000, 9999)}`;

    const result = withTransaction(() => {
      db.prepare(
        `INSERT INTO payments (booking_id, advertiser_id, transaction_ref, amount, platform_fee, publisher_payout, payment_method, card_last4, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PAID')`
      ).run(
        booking.id,
        booking.advertiser_id,
        txnRef,
        booking.total_amount,
        booking.platform_fee,
        booking.publisher_payout,
        d.payment_method,
        d.payment_method === 'CARD' ? d.card_last4 || '4242' : ''
      );

      db.prepare("UPDATE bookings SET status = 'ACTIVE', updated_at = datetime('now') WHERE id = ?").run(booking.id);

      const campId = Number(
        db
          .prepare(
            `INSERT INTO campaigns (booking_id, advertiser_id, publisher_id, ad_space_id, advertisement_id, name, start_date, end_date, budget, status, total_impressions, total_clicks, total_spend)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 0, 0, 0)`
          )
          .run(
            booking.id,
            booking.advertiser_id,
            booking.publisher_id,
            booking.ad_space_id,
            booking.advertisement_id,
            `${booking.ad_title} — ${booking.space_title}`,
            booking.start_date,
            booking.end_date,
            booking.total_amount
          ).lastInsertRowid
      );

      // Seed initial launch-day analytics record so dashboards reflect real tracking right away
      const dayImpressions = Math.max(1200, Math.round(booking.est_daily_impressions * 0.25));
      const dayClicks = Math.max(24, Math.round(dayImpressions * 0.024));
      const daySpend = Number((booking.total_amount / Math.max(1, booking.days_count)).toFixed(2));
      const today = new Date().toISOString().slice(0, 10);
      db.prepare(
        `INSERT INTO analytics (campaign_id, metric_date, impressions, clicks, spend, revenue)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(campId, today, dayImpressions, dayClicks, daySpend, Number((daySpend * 0.9).toFixed(2)));
      db.prepare('UPDATE campaigns SET total_impressions = ?, total_clicks = ?, total_spend = ? WHERE id = ?').run(
        dayImpressions,
        dayClicks,
        daySpend,
        campId
      );

      createNotification(
        booking.publisher_user_id,
        'Booking Paid & Campaign Scheduled',
        `Payment ${txnRef} received for ${booking.space_title}. Your net payout of $${booking.publisher_payout.toLocaleString()} is recorded.`,
        'PAYMENT',
        'earnings'
      );
      createNotification(
        req.user!.id,
        'Payment Confirmed',
        `Receipt ${txnRef} confirmed for $${booking.total_amount.toLocaleString()}. Campaign is now active.`,
        'PAYMENT',
        'campaigns'
      );

      return { transaction_ref: txnRef, campaign_id: campId };
    });

    res.json({ ok: true, ...result });
  } catch (err) {
    handleError(res, err, 'Payment processing failed.');
  }
});

// ---------- CAMPAIGNS & ANALYTICS ----------

apiRouter.get('/campaigns', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (user.role === 'ADVERTISER') {
    clauses.push('c.advertiser_id = ?');
    params.push(user.advertiser_id!);
  } else if (user.role === 'PUBLISHER') {
    clauses.push('c.publisher_id = ?');
    params.push(user.publisher_id!);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT c.*,
              s.title AS space_title, s.format AS space_format,
              p.platform_name AS publisher_platform,
              a.company_name AS advertiser_company,
              ad.title AS ad_title, ad.media_url, ad.media_type,
              CASE WHEN c.total_impressions > 0
                   THEN ROUND((CAST(c.total_clicks AS REAL) / c.total_impressions) * 100, 2)
                   ELSE 0 END AS ctr
       FROM campaigns c
       JOIN ad_spaces s ON s.id = c.ad_space_id
       JOIN publishers p ON p.id = c.publisher_id
       JOIN advertisers a ON a.id = c.advertiser_id
       JOIN advertisements ad ON ad.id = c.advertisement_id
       ${where}
       ORDER BY c.created_at DESC`
    )
    .all(...params);
  res.json({ campaigns: rows });
});

apiRouter.post('/campaigns/:id/record-metric', requireAuth, requireRole('PUBLISHER', 'ADMIN'), (req: AuthedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid campaign ID.' });
      return;
    }
    const schema = z.object({
      metric_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      impressions: z.coerce.number().int().min(0),
      clicks: z.coerce.number().int().min(0),
      spend: z.coerce.number().min(0),
    });
    const d = schema.parse(req.body);
    if (d.clicks > d.impressions) {
      res.status(400).json({ error: 'Clicks cannot exceed impressions.' });
      return;
    }
    const camp = db.prepare('SELECT id, publisher_id FROM campaigns WHERE id = ?').get(id) as
      | { id: number; publisher_id: number }
      | undefined;
    if (!camp) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    if (req.user!.role === 'PUBLISHER' && camp.publisher_id !== req.user!.publisher_id) {
      res.status(403).json({ error: 'Not authorized to update metrics for this campaign.' });
      return;
    }

    withTransaction(() => {
      db.prepare(
        `INSERT INTO analytics (campaign_id, metric_date, impressions, clicks, spend, revenue)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(campaign_id, metric_date) DO UPDATE SET
           impressions = excluded.impressions,
           clicks = excluded.clicks,
           spend = excluded.spend,
           revenue = excluded.revenue`
      ).run(id, d.metric_date, d.impressions, d.clicks, d.spend, Number((d.spend * 0.9).toFixed(2)));

      const totals = db
        .prepare(
          'SELECT COALESCE(SUM(impressions),0) AS imp, COALESCE(SUM(clicks),0) AS clk, COALESCE(SUM(spend),0) AS spd FROM analytics WHERE campaign_id = ?'
        )
        .get(id) as { imp: number; clk: number; spd: number };

      db.prepare('UPDATE campaigns SET total_impressions = ?, total_clicks = ?, total_spend = ? WHERE id = ?').run(
        totals.imp,
        totals.clk,
        Number(totals.spd.toFixed(2)),
        id
      );
    });
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Could not record analytics.');
  }
});

apiRouter.patch('/campaigns/:id/status', requireAuth, requireRole('PUBLISHER', 'ADMIN'), (req: AuthedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid campaign ID.' });
      return;
    }
    const schema = z.object({ status: z.enum(['SCHEDULED', 'ACTIVE', 'PAUSED', 'COMPLETED']) });
    const d = schema.parse(req.body);
    const camp = db.prepare('SELECT id, publisher_id, booking_id FROM campaigns WHERE id = ?').get(id) as
      | { id: number; publisher_id: number; booking_id: number }
      | undefined;
    if (!camp) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    if (req.user!.role === 'PUBLISHER' && camp.publisher_id !== req.user!.publisher_id) {
      res.status(403).json({ error: 'Not authorized to modify this campaign.' });
      return;
    }
    withTransaction(() => {
      db.prepare('UPDATE campaigns SET status = ? WHERE id = ?').run(d.status, id);
      if (d.status === 'COMPLETED') {
        db.prepare("UPDATE bookings SET status = 'COMPLETED', updated_at = datetime('now') WHERE id = ?").run(camp.booking_id);
      }
    });
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Could not update campaign status.');
  }
});

apiRouter.get('/analytics/summary', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  let where = '';
  const params: Array<string | number> = [];

  if (user.role === 'ADVERTISER') {
    where = 'WHERE c.advertiser_id = ?';
    params.push(user.advertiser_id!);
  } else if (user.role === 'PUBLISHER') {
    where = 'WHERE c.publisher_id = ?';
    params.push(user.publisher_id!);
  }

  const daily = db
    .prepare(
      `SELECT an.metric_date,
              SUM(an.impressions) AS impressions,
              SUM(an.clicks) AS clicks,
              ROUND(SUM(an.spend), 2) AS spend,
              ROUND(SUM(an.revenue), 2) AS revenue
       FROM analytics an
       JOIN campaigns c ON c.id = an.campaign_id
       ${where}
       GROUP BY an.metric_date
       ORDER BY an.metric_date ASC
       LIMIT 30`
    )
    .all(...params) as Array<{ metric_date: string; impressions: number; clicks: number; spend: number; revenue: number }>;

  const totals = daily.reduce(
    (acc, r) => ({
      impressions: acc.impressions + Number(r.impressions || 0),
      clicks: acc.clicks + Number(r.clicks || 0),
      spend: acc.spend + Number(r.spend || 0),
      revenue: acc.revenue + Number(r.revenue || 0),
    }),
    { impressions: 0, clicks: 0, spend: 0, revenue: 0 }
  );

  const ctr = totals.impressions > 0 ? Number(((totals.clicks / totals.impressions) * 100).toFixed(2)) : 0;

  let paymentTotal = 0;
  let platformFees = 0;
  let publisherEarnings = 0;
  if (user.role === 'ADMIN') {
    const p = db
      .prepare("SELECT COALESCE(SUM(amount),0) AS amt, COALESCE(SUM(platform_fee),0) AS fee, COALESCE(SUM(publisher_payout),0) AS pub FROM payments WHERE status='PAID'")
      .get() as { amt: number; fee: number; pub: number };
    paymentTotal = Number(p.amt.toFixed(2));
    platformFees = Number(p.fee.toFixed(2));
    publisherEarnings = Number(p.pub.toFixed(2));
  } else if (user.role === 'ADVERTISER') {
    const p = db
      .prepare("SELECT COALESCE(SUM(amount),0) AS amt FROM payments WHERE advertiser_id = ? AND status='PAID'")
      .get(user.advertiser_id!) as { amt: number };
    paymentTotal = Number(p.amt.toFixed(2));
  } else if (user.role === 'PUBLISHER') {
    const p = db
      .prepare(
        `SELECT COALESCE(SUM(pay.publisher_payout),0) AS pub
         FROM payments pay
         JOIN bookings b ON b.id = pay.booking_id
         WHERE b.publisher_id = ? AND pay.status='PAID'`
      )
      .get(user.publisher_id!) as { pub: number };
    publisherEarnings = Number(p.pub.toFixed(2));
  }

  const categoryBreakdown = db
    .prepare(
      `SELECT cat.name AS category, ROUND(COALESCE(SUM(b.total_amount),0), 2) AS volume, COUNT(b.id) AS bookings
       FROM categories cat
       LEFT JOIN ad_spaces s ON s.category_id = cat.id
       LEFT JOIN bookings b ON b.ad_space_id = s.id AND b.status IN ('PAID','ACTIVE','COMPLETED')
       GROUP BY cat.id
       ORDER BY volume DESC`
    )
    .all();

  res.json({
    totals: {
      ...totals,
      spend: Number(totals.spend.toFixed(2)),
      revenue: Number(totals.revenue.toFixed(2)),
      ctr,
      payment_total: paymentTotal,
      platform_fees: platformFees,
      publisher_earnings: publisherEarnings,
    },
    daily: daily.map((r) => ({
      ...r,
      ctr: r.impressions > 0 ? Number(((r.clicks / r.impressions) * 100).toFixed(2)) : 0,
    })),
    category_breakdown: categoryBreakdown,
  });
});

// ---------- PAYMENTS HISTORY ----------

apiRouter.get('/payments', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (user.role === 'ADVERTISER') {
    clauses.push('pay.advertiser_id = ?');
    params.push(user.advertiser_id!);
  } else if (user.role === 'PUBLISHER') {
    clauses.push('b.publisher_id = ?');
    params.push(user.publisher_id!);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT pay.*, b.start_date, b.end_date, s.title AS space_title,
              a.company_name AS advertiser_company, p.platform_name AS publisher_platform
       FROM payments pay
       JOIN bookings b ON b.id = pay.booking_id
       JOIN ad_spaces s ON s.id = b.ad_space_id
       JOIN advertisers a ON a.id = pay.advertiser_id
       JOIN publishers p ON p.id = b.publisher_id
       ${where}
       ORDER BY pay.paid_at DESC`
    )
    .all(...params);
  res.json({ payments: rows });
});

// ---------- REVIEWS ----------

apiRouter.post('/reviews', requireAuth, requireRole('ADVERTISER'), (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      booking_id: z.coerce.number().int().positive(),
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().min(5, 'Please write a brief review.'),
    });
    const d = schema.parse(req.body);
    const booking = db
      .prepare('SELECT id, advertiser_id, publisher_id, status FROM bookings WHERE id = ?')
      .get(d.booking_id) as { id: number; advertiser_id: number; publisher_id: number; status: string } | undefined;
    if (!booking || booking.advertiser_id !== req.user!.advertiser_id) {
      res.status(403).json({ error: 'Booking not found or does not belong to your account.' });
      return;
    }
    if (!['ACTIVE', 'COMPLETED', 'PAID'].includes(booking.status)) {
      res.status(400).json({ error: 'Reviews can only be left for paid, active, or completed bookings.' });
      return;
    }

    withTransaction(() => {
      db.prepare(
        'INSERT INTO reviews (publisher_id, advertiser_id, booking_id, rating, comment) VALUES (?, ?, ?, ?, ?)'
      ).run(booking.publisher_id, req.user!.advertiser_id!, booking.id, d.rating, d.comment.trim());
      recalculatePublisherRating(booking.publisher_id);
    });
    res.status(201).json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Could not submit review.');
  }
});

// ---------- NOTIFICATIONS ----------

apiRouter.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40')
    .all(req.user!.id);
  const unread = (
    db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0').get(req.user!.id) as { c: number }
  ).c;
  res.json({ notifications: rows, unread_count: unread });
});

apiRouter.patch('/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid notification ID.' });
    return;
  }
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

apiRouter.post('/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

// ---------- COMPLAINTS ----------

apiRouter.get('/complaints', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const isAdmin = user.role === 'ADMIN';
  const rows = db
    .prepare(
      `SELECT c.*, u.full_name AS reporter_name, u.email AS reporter_email, u.role AS reporter_role
       FROM complaints c
       JOIN users u ON u.id = c.reporter_id
       ${isAdmin ? '' : 'WHERE c.reporter_id = ?'}
       ORDER BY c.created_at DESC`
    )
    .all(...(isAdmin ? [] : [user.id]));
  res.json({ complaints: rows });
});

apiRouter.post('/complaints', requireAuth, (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      booking_id: z.coerce.number().int().positive().nullable().optional(),
      subject: z.string().min(3, 'Subject is required.'),
      category: z.enum(['REPORTING', 'BILLING', 'CREATIVE', 'CONDUCT', 'GENERAL']).default('GENERAL'),
      description: z.string().min(10, 'Please describe the issue in at least 10 characters.'),
    });
    const d = schema.parse(req.body);
    const id = Number(
      db
        .prepare(
          'INSERT INTO complaints (reporter_id, booking_id, subject, category, description, status) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(req.user!.id, d.booking_id ?? null, d.subject.trim(), d.category, d.description.trim(), 'OPEN').lastInsertRowid
    );
    const admins = db.prepare("SELECT id FROM users WHERE role = 'ADMIN'").all() as Array<{ id: number }>;
    for (const a of admins) {
      createNotification(a.id, 'New Complaint Filed', `${req.user!.full_name}: ${d.subject.trim()}`, 'COMPLAINT', 'complaints');
    }
    res.status(201).json({ id, ok: true });
  } catch (err) {
    handleError(res, err, 'Could not file complaint.');
  }
});

// ---------- ADMIN ROUTES ----------

apiRouter.get('/admin/overview', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const users = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
  const pendingUsers = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE status = 'PENDING'").get() as { c: number }).c;
  const advertisers = (db.prepare('SELECT COUNT(*) AS c FROM advertisers').get() as { c: number }).c;
  const publishers = (db.prepare('SELECT COUNT(*) AS c FROM publishers').get() as { c: number }).c;
  const spaces = (db.prepare('SELECT COUNT(*) AS c FROM ad_spaces').get() as { c: number }).c;
  const bookings = (db.prepare('SELECT COUNT(*) AS c FROM bookings').get() as { c: number }).c;
  const openComplaints = (db.prepare("SELECT COUNT(*) AS c FROM complaints WHERE status IN ('OPEN','IN_REVIEW')").get() as { c: number }).c;
  const rev = db
    .prepare("SELECT COALESCE(SUM(amount),0) AS gross, COALESCE(SUM(platform_fee),0) AS fees, COALESCE(SUM(publisher_payout),0) AS payouts FROM payments WHERE status='PAID'")
    .get() as { gross: number; fees: number; payouts: number };
  res.json({
    users,
    pending_users: pendingUsers,
    advertisers,
    publishers,
    ad_spaces: spaces,
    bookings,
    open_complaints: openComplaints,
    gross_volume: Number(rev.gross.toFixed(2)),
    platform_fees: Number(rev.fees.toFixed(2)),
    publisher_payouts: Number(rev.payouts.toFixed(2)),
  });
});

apiRouter.get('/admin/users', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.status, u.phone, u.created_at,
              COALESCE(a.company_name, p.organization_name, 'Meridian Platform') AS organization_name,
              p.platform_name, p.monthly_visitors
       FROM users u
       LEFT JOIN advertisers a ON a.user_id = u.id
       LEFT JOIN publishers p ON p.user_id = u.id
       ORDER BY u.created_at DESC`
    )
    .all();
  res.json({ users: rows });
});

apiRouter.patch('/admin/users/:id/status', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const schema = z.object({ status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED']) });
    const d = schema.parse(req.body);
    if (id === req.user!.id && d.status !== 'ACTIVE') {
      res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
      return;
    }
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(d.status, id);
    if (d.status === 'ACTIVE') {
      db.prepare('UPDATE advertisers SET verified = 1 WHERE user_id = ?').run(id);
      db.prepare('UPDATE publishers SET verified = 1 WHERE user_id = ?').run(id);
      createNotification(id, 'Account Approved', 'Your Meridian AdMarket account has been approved and verified.', 'SYSTEM', 'overview');
    }
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Could not update user status.');
  }
});

apiRouter.post('/admin/categories', requireAuth, requireRole('ADMIN'), (req, res) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      description: z.string().optional().default(''),
    });
    const d = schema.parse(req.body);
    const slug = d.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const id = Number(
      db.prepare('INSERT INTO categories (name, slug, description, active) VALUES (?, ?, ?, 1)').run(d.name.trim(), slug, d.description.trim()).lastInsertRowid
    );
    res.status(201).json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(id) });
  } catch (err) {
    handleError(res, err, 'Could not create category.');
  }
});

apiRouter.patch('/admin/categories/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const schema = z.object({ active: z.boolean() });
    const d = schema.parse(req.body);
    db.prepare('UPDATE categories SET active = ? WHERE id = ?').run(d.active ? 1 : 0, id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Could not update category.');
  }
});

apiRouter.patch('/admin/complaints/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid complaint ID.' });
      return;
    }
    const schema = z.object({
      status: z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED']),
      admin_resolution: z.string().optional().default(''),
    });
    const d = schema.parse(req.body);
    const comp = db.prepare('SELECT id, reporter_id, subject FROM complaints WHERE id = ?').get(id) as
      | { id: number; reporter_id: number; subject: string }
      | undefined;
    if (!comp) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const resolvedAt = d.status === 'RESOLVED' || d.status === 'DISMISSED' ? new Date().toISOString() : null;
    db.prepare('UPDATE complaints SET status = ?, admin_resolution = ?, resolved_at = ? WHERE id = ?').run(
      d.status,
      d.admin_resolution.trim(),
      resolvedAt,
      id
    );
    createNotification(
      comp.reporter_id,
      `Complaint Updated (${d.status})`,
      `Your ticket "${comp.subject}" was marked ${d.status}. ${d.admin_resolution.trim()}`,
      'COMPLAINT',
      'complaints'
    );
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Could not update complaint.');
  }
});

// ---------- CSV REPORTS ----------

apiRouter.get('/reports/csv', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const reportType = String(req.query.type || 'bookings');

  let headers: string[] = [];
  let lines: string[] = [];

  if (reportType === 'revenue' && (user.role === 'ADMIN' || user.role === 'PUBLISHER')) {
    headers = ['Transaction Ref', 'Date', 'Ad Space', 'Advertiser', 'Publisher', 'Gross Amount', 'Platform Fee', 'Publisher Payout', 'Method', 'Status'];
    const where = user.role === 'PUBLISHER' ? 'WHERE b.publisher_id = ?' : '';
    const rows = db
      .prepare(
        `SELECT pay.transaction_ref, pay.paid_at, s.title, a.company_name, p.platform_name,
                pay.amount, pay.platform_fee, pay.publisher_payout, pay.payment_method, pay.status
         FROM payments pay
         JOIN bookings b ON b.id = pay.booking_id
         JOIN ad_spaces s ON s.id = b.ad_space_id
         JOIN advertisers a ON a.id = pay.advertiser_id
         JOIN publishers p ON p.id = b.publisher_id
         ${where}
         ORDER BY pay.paid_at DESC`
      )
      .all(...(user.role === 'PUBLISHER' ? [user.publisher_id!] : [])) as Array<Record<string, unknown>>;
    lines = rows.map((r) =>
      [r.transaction_ref, r.paid_at, r.title, r.company_name, r.platform_name, r.amount, r.platform_fee, r.publisher_payout, r.payment_method, r.status]
        .map(csvEscape)
        .join(',')
    );
  } else if (reportType === 'campaigns') {
    headers = ['Campaign', 'Ad Space', 'Advertiser', 'Publisher', 'Start Date', 'End Date', 'Status', 'Impressions', 'Clicks', 'CTR (%)', 'Spend'];
    const where = user.role === 'ADVERTISER' ? 'WHERE c.advertiser_id = ?' : user.role === 'PUBLISHER' ? 'WHERE c.publisher_id = ?' : '';
    const param = user.role === 'ADVERTISER' ? [user.advertiser_id!] : user.role === 'PUBLISHER' ? [user.publisher_id!] : [];
    const rows = db
      .prepare(
        `SELECT c.name, s.title, a.company_name, p.platform_name, c.start_date, c.end_date, c.status,
                c.total_impressions, c.total_clicks,
                CASE WHEN c.total_impressions > 0 THEN ROUND((CAST(c.total_clicks AS REAL)/c.total_impressions)*100,2) ELSE 0 END AS ctr,
                c.total_spend
         FROM campaigns c
         JOIN ad_spaces s ON s.id = c.ad_space_id
         JOIN advertisers a ON a.id = c.advertiser_id
         JOIN publishers p ON p.id = c.publisher_id
         ${where}
         ORDER BY c.created_at DESC`
      )
      .all(...param) as Array<Record<string, unknown>>;
    lines = rows.map((r) =>
      [r.name, r.title, r.company_name, r.platform_name, r.start_date, r.end_date, r.status, r.total_impressions, r.total_clicks, r.ctr, r.total_spend]
        .map(csvEscape)
        .join(',')
    );
  } else {
    headers = ['Booking ID', 'Ad Space', 'Advertiser', 'Publisher', 'Start Date', 'End Date', 'Days', 'Total Amount', 'Platform Fee', 'Publisher Payout', 'Status'];
    const where = user.role === 'ADVERTISER' ? 'WHERE b.advertiser_id = ?' : user.role === 'PUBLISHER' ? 'WHERE b.publisher_id = ?' : '';
    const param = user.role === 'ADVERTISER' ? [user.advertiser_id!] : user.role === 'PUBLISHER' ? [user.publisher_id!] : [];
    const rows = db
      .prepare(
        `SELECT b.id, s.title, a.company_name, p.platform_name, b.start_date, b.end_date, b.days_count,
                b.total_amount, b.platform_fee, b.publisher_payout, b.status
         FROM bookings b
         JOIN ad_spaces s ON s.id = b.ad_space_id
         JOIN advertisers a ON a.id = b.advertiser_id
         JOIN publishers p ON p.id = b.publisher_id
         ${where}
         ORDER BY b.created_at DESC`
      )
      .all(...param) as Array<Record<string, unknown>>;
    lines = rows.map((r) =>
      [r.id, r.title, r.company_name, r.platform_name, r.start_date, r.end_date, r.days_count, r.total_amount, r.platform_fee, r.publisher_payout, r.status]
        .map(csvEscape)
        .join(',')
    );
  }

  const csv = [headers.join(','), ...lines].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="meridian_${reportType}_report.csv"`);
  res.send(csv);
});

// ---------- JAVA SPRING BOOT PROJECT EXPORT ----------

apiRouter.get('/export/java-project', async (_req, res) => {
  try {
    const zipBuffer = await buildJavaProjectZip();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="meridian-admarket-springboot.zip"');
    res.send(zipBuffer);
  } catch (err) {
    handleError(res, err, 'Could not generate Java project export.');
  }
});
