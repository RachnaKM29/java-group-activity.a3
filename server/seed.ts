import { db, recalculatePublisherRating } from './db.ts';
import { hashPassword, computeInitials } from './auth.ts';

const TECH_IMG = '/src/assets/images/adspace_tech_news_1798107515484.jpg';
const FINTECH_IMG = '/src/assets/images/adspace_fintech_daily_1798107514142.jpg';
const MOBILE_IMG = '/src/assets/images/adspace_mobile_lifestyle_1798107516709.jpg';
const VIDEO_IMG = '/src/assets/images/adspace_video_stream_1798107512628.jpg';

export function seedIfEmpty(): void {
  // Always ensure the seeded demo admin account stays usable with Admin@2026 across restarts.
  const targetAdminPass = 'Admin@2026';

  const existingAdmin = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get('admin@meridianads.com') as { id: number } | undefined;

  if (existingAdmin) {
    db.prepare('UPDATE users SET password_hash = ?, status = ? WHERE id = ?').run(
      hashPassword(targetAdminPass),
      'ACTIVE',
      existingAdmin.id
    );
  }

  const userCount = (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
  if (userCount > 0) return;

  const insertUser = db.prepare(
    `INSERT INTO users (email, password_hash, full_name, role, status, phone, avatar_initials)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  // Admin
  const adminId = Number(
    insertUser.run(
      'admin@meridianads.com',
      hashPassword(targetAdminPass),
      'Elena Vance',
      'ADMIN',
      'ACTIVE',
      '+1 (212) 555-0101',
      computeInitials('Elena Vance')
    ).lastInsertRowid
  );

  // Advertisers
  const adv1UserId = Number(
    insertUser.run(
      'advertiser@northstar.io',
      hashPassword('Advertiser@2026'),
      'Marcus Sterling',
      'ADVERTISER',
      'ACTIVE',
      '+1 (415) 555-0142',
      computeInitials('Marcus Sterling')
    ).lastInsertRowid
  );
  const adv2UserId = Number(
    insertUser.run(
      'marketing@kestrelcloud.com',
      hashPassword('Advertiser@2026'),
      'Priya Nair',
      'ADVERTISER',
      'ACTIVE',
      '+1 (650) 555-0188',
      computeInitials('Priya Nair')
    ).lastInsertRowid
  );
  const adv3UserId = Number(
    insertUser.run(
      'growth@harborpay.com',
      hashPassword('Advertiser@2026'),
      'Daniel Cho',
      'ADVERTISER',
      'PENDING',
      '+1 (312) 555-0174',
      computeInitials('Daniel Cho')
    ).lastInsertRowid
  );

  // Publishers
  const pub1UserId = Number(
    insertUser.run(
      'publisher@techchronicle.com',
      hashPassword('Publisher@2026'),
      'Clara Hoffman',
      'PUBLISHER',
      'ACTIVE',
      '+1 (206) 555-0123',
      computeInitials('Clara Hoffman')
    ).lastInsertRowid
  );
  const pub2UserId = Number(
    insertUser.run(
      'ads@fintechbrief.com',
      hashPassword('Publisher@2026'),
      'Robert Mercer',
      'PUBLISHER',
      'ACTIVE',
      '+1 (212) 555-0195',
      computeInitials('Robert Mercer')
    ).lastInsertRowid
  );
  const pub3UserId = Number(
    insertUser.run(
      'revenue@pulseapps.io',
      hashPassword('Publisher@2026'),
      'Hannah Morales',
      'PUBLISHER',
      'ACTIVE',
      '+1 (512) 555-0166',
      computeInitials('Hannah Morales')
    ).lastInsertRowid
  );
  const pub4UserId = Number(
    insertUser.run(
      'partners@streamframe.tv',
      hashPassword('Publisher@2026'),
      'Liam OConnor',
      'PUBLISHER',
      'ACTIVE',
      '+1 (310) 555-0151',
      computeInitials('Liam OConnor')
    ).lastInsertRowid
  );

  // Advertiser Profiles
  const insertAdv = db.prepare(
    `INSERT INTO advertisers (user_id, company_name, industry, website, billing_address, description, tax_id, verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const adv1Id = Number(
    insertAdv.run(
      adv1UserId,
      'Northstar Robotics',
      'Enterprise Software & Hardware',
      'https://northstar-robotics.example',
      '450 Mission St, Suite 900, San Francisco, CA',
      'Autonomous warehouse systems and industrial analytics software.',
      'US-94-3829104',
      1
    ).lastInsertRowid
  );
  const adv2Id = Number(
    insertAdv.run(
      adv2UserId,
      'Kestrel Cloud',
      'Cloud Infrastructure',
      'https://kestrelcloud.example',
      '2100 University Ave, Palo Alto, CA',
      'Managed Kubernetes, observability, and edge compute platform.',
      'US-77-5120482',
      1
    ).lastInsertRowid
  );
  insertAdv.run(
    adv3UserId,
    'HarborPay Financial',
    'Fintech & Payments',
    'https://harborpay.example',
    '155 N Wacker Dr, Chicago, IL',
    'Cross-border B2B settlement and treasury automation.',
    'US-36-9940122',
    0
  );

  // Publisher Profiles
  const insertPub = db.prepare(
    `INSERT INTO publishers (user_id, organization_name, platform_name, platform_url, platform_type, monthly_visitors, audience_summary, payout_account, verified, avg_rating)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const pub1Id = Number(
    insertPub.run(
      pub1UserId,
      'Chronicle Digital Media',
      'Tech Chronicle',
      'https://techchronicle.example',
      'WEBSITE',
      1850000,
      'Senior software architects, engineering VPs, and technical founders across North America and Europe.',
      'ACH **** 4821',
      1,
      0
    ).lastInsertRowid
  );
  const pub2Id = Number(
    insertPub.run(
      pub2UserId,
      'Mercer Business Group',
      'FinTech Brief',
      'https://fintechbrief.example',
      'WEBSITE',
      1240000,
      'CFOs, institutional analysts, treasury directors, and fintech product leads.',
      'ACH **** 7740',
      1,
      0
    ).lastInsertRowid
  );
  const pub3Id = Number(
    insertPub.run(
      pub3UserId,
      'Pulse Mobile Studios',
      'Morning Pulse App',
      'https://pulseapps.example',
      'MOBILE_APP',
      2900000,
      'Daily commuter briefing readers aged 25-44 on iOS and Android devices.',
      'ACH **** 2193',
      1,
      0
    ).lastInsertRowid
  );
  const pub4Id = Number(
    insertPub.run(
      pub4UserId,
      'StreamFrame Broadcast',
      'StreamFrame TV',
      'https://streamframe.example',
      'VIDEO_NETWORK',
      3400000,
      'Connected TV and desktop documentary viewers interested in science, design, and economics.',
      'ACH **** 6032',
      1,
      0
    ).lastInsertRowid
  );

  // Categories
  const insertCat = db.prepare(
    'INSERT INTO categories (name, slug, description, active) VALUES (?, ?, ?, 1)'
  );
  const catTech = Number(
    insertCat.run('Technology & SaaS', 'technology-saas', 'Developer portals, engineering news, and B2B cloud publications.').lastInsertRowid
  );
  const catFinance = Number(
    insertCat.run('Finance & Business', 'finance-business', 'Markets, corporate finance, banking, and executive newsletters.').lastInsertRowid
  );
  const catMobile = Number(
    insertCat.run('Mobile & Lifestyle', 'mobile-lifestyle', 'High-retention iOS and Android utility, news, and commuter apps.').lastInsertRowid
  );
  const catVideo = Number(
    insertCat.run('Video & Streaming', 'video-streaming', 'Connected TV, pre-roll, and mid-roll editorial video inventory.').lastInsertRowid
  );
  const catHealth = Number(
    insertCat.run('Health & Science', 'health-science', 'Research journals, wellness platforms, and biotech briefings.').lastInsertRowid
  );

  // Ad Spaces
  const insertSpace = db.prepare(
    `INSERT INTO ad_spaces (publisher_id, category_id, title, format, dimensions, placement, daily_rate, cpm_rate, est_daily_impressions, status, description, image_url, available_from, available_to)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const sp1Id = Number(
    insertSpace.run(
      pub1Id,
      catTech,
      'Homepage Masthead Leaderboard',
      'BANNER',
      '970 × 250 px',
      'Above the fold, desktop & tablet homepage',
      320,
      18.5,
      17300,
      'AVAILABLE',
      'Prime top-of-page visibility reaching software leaders and technical decision makers every weekday morning.',
      TECH_IMG,
      '2026-12-01',
      '2027-06-30'
    ).lastInsertRowid
  );
  const sp2Id = Number(
    insertSpace.run(
      pub1Id,
      catTech,
      'Engineering Article Sticky Sidebar',
      'BANNER',
      '300 × 600 px',
      'Right rail across deep-dive architecture articles',
      185,
      14.0,
      13200,
      'AVAILABLE',
      'Persistent half-page placement accompanying long-form engineering case studies with 4m 15s average dwell time.',
      TECH_IMG,
      '2026-12-01',
      '2027-05-31'
    ).lastInsertRowid
  );
  const sp3Id = Number(
    insertSpace.run(
      pub2Id,
      catFinance,
      'Executive Markets Briefing Slot',
      'NATIVE',
      '728 × 90 px',
      'Inline header on daily markets & earnings pages',
      410,
      24.0,
      17100,
      'AVAILABLE',
      'Direct access to institutional finance readers during opening-bell analysis and quarterly earnings coverage.',
      FINTECH_IMG,
      '2026-12-01',
      '2027-06-30'
    ).lastInsertRowid
  );
  const sp4Id = Number(
    insertSpace.run(
      pub3Id,
      catMobile,
      'Mobile Feed Interstitial Card',
      'INTERSTITIAL',
      '1080 × 1920 px',
      'Between morning briefing sections on iOS & Android',
      290,
      11.5,
      25200,
      'AVAILABLE',
      'Full-screen portrait placement shown once per session inside the Morning Pulse mobile application.',
      MOBILE_IMG,
      '2026-12-01',
      '2027-08-31'
    ).lastInsertRowid
  );
  const sp5Id = Number(
    insertSpace.run(
      pub4Id,
      catVideo,
      '15s Non-Skippable Pre-Roll Slot',
      'VIDEO',
      '1920 × 1080 px (MP4)',
      'Opening of documentary & economics video series',
      540,
      28.0,
      19300,
      'AVAILABLE',
      'Full HD pre-roll video placement delivered across desktop web and smart TV apps with 94% completion rate.',
      VIDEO_IMG,
      '2026-12-01',
      '2027-06-30'
    ).lastInsertRowid
  );
  const sp6Id = Number(
    insertSpace.run(
      pub2Id,
      catFinance,
      'Treasury Newsletter Sponsored Block',
      'SPONSORED',
      '600 × 200 px',
      'Top feature unit in daily 85K-subscriber digest',
      260,
      19.0,
      13700,
      'AVAILABLE',
      'Clean editorial sponsorship unit positioned directly above the lead market commentary with verified open rates.',
      FINTECH_IMG,
      '2026-12-01',
      '2027-04-30'
    ).lastInsertRowid
  );
  insertSpace.run(
    pub4Id,
    catHealth,
    'Science Special Mid-Roll Video',
    'VIDEO',
    '1920 × 1080 px (MP4)',
    'Mid-roll break inside biotech & science features',
    390,
    22.0,
    17700,
    'AVAILABLE',
    'High-attention mid-roll slot during weekly science deep-dives across web and living-room connected devices.',
    VIDEO_IMG,
    '2026-12-10',
    '2027-05-30'
  );
  insertSpace.run(
    pub3Id,
    catMobile,
    'Weekend Edition Native Feed Tile',
    'NATIVE',
    '600 × 400 px',
    'In-feed placement inside weekend culture digest',
    160,
    9.5,
    16800,
    'AVAILABLE',
    'Blends cleanly inside the Saturday and Sunday mobile feed with high scroll visibility and strong tap-through rate.',
    MOBILE_IMG,
    '2026-12-01',
    '2027-07-31'
  );

  // Advertisements
  const insertAd = db.prepare(
    `INSERT INTO advertisements (advertiser_id, title, media_type, media_url, target_url, headline, call_to_action, file_name, file_size)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const ad1Id = Number(
    insertAd.run(
      adv1Id,
      'Northstar Q4 Warehouse Automation Banner',
      'BANNER',
      TECH_IMG,
      'https://northstar-robotics.example/q4-demo',
      'Cut warehouse pick-time by 38% in 90 days',
      'Book Engineering Demo',
      'northstar_masthead_970x250.jpg',
      248120
    ).lastInsertRowid
  );
  const ad2Id = Number(
    insertAd.run(
      adv1Id,
      'Northstar Executive Case Study Film',
      'VIDEO',
      VIDEO_IMG,
      'https://northstar-robotics.example/case-study',
      'Inside modern automated fulfillment centers',
      'Watch Full Briefing',
      'northstar_preroll_15s.mp4',
      4821000
    ).lastInsertRowid
  );
  const ad3Id = Number(
    insertAd.run(
      adv2Id,
      'Kestrel Zero-Latency Cloud Launch',
      'BANNER',
      FINTECH_IMG,
      'https://kestrelcloud.example/launch',
      'Predictable Kubernetes spend for regulated teams',
      'View Pricing',
      'kestrel_fintech_728x90.jpg',
      189400
    ).lastInsertRowid
  );
  const ad4Id = Number(
    insertAd.run(
      adv2Id,
      'Kestrel Mobile Developer Campaign',
      'BANNER',
      MOBILE_IMG,
      'https://kestrelcloud.example/edge',
      'Deploy globally with single-command observability',
      'Start Trial',
      'kestrel_mobile_1080x1920.jpg',
      312500
    ).lastInsertRowid
  );

  // Bookings (cover full lifecycle statuses so every dashboard view has meaningful live records)
  const insertBooking = db.prepare(
    `INSERT INTO bookings (advertiser_id, publisher_id, ad_space_id, advertisement_id, start_date, end_date, days_count, total_amount, platform_fee, publisher_payout, notes, publisher_note, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  // 1. Active & Paid
  const b1Id = Number(
    insertBooking.run(
      adv1Id,
      pub1Id,
      sp1Id,
      ad1Id,
      '2026-12-10',
      '2026-12-23',
      14,
      4480,
      448,
      4032,
      'Target weekday engineering audience ahead of our Q1 release.',
      'Creative verified against masthead contrast specifications. Approved.',
      'ACTIVE'
    ).lastInsertRowid
  );
  // 2. Paid & Active (video)
  const b2Id = Number(
    insertBooking.run(
      adv1Id,
      pub4Id,
      sp5Id,
      ad2Id,
      '2026-12-14',
      '2026-12-23',
      10,
      5400,
      540,
      4860,
      'Requesting economics & logistics documentary pre-roll rotation.',
      '15-second broadcast spec confirmed. Scheduled for prime rotation.',
      'ACTIVE'
    ).lastInsertRowid
  );
  // 3. Approved awaiting payment (so Advertiser can immediately test Pay!)
  const b3Id = Number(
    insertBooking.run(
      adv1Id,
      pub2Id,
      sp3Id,
      ad1Id,
      '2026-12-26',
      '2027-01-01',
      7,
      2870,
      287,
      2583,
      'Exec briefing alignment for enterprise operations campaign.',
      'Slot reserved for 7 days pending payment confirmation.',
      'APPROVED'
    ).lastInsertRowid
  );
  // 4. Pending publisher approval (so Publisher can immediately test Approve/Reject!)
  const b4Id = Number(
    insertBooking.run(
      adv2Id,
      pub1Id,
      sp2Id,
      ad3Id,
      '2026-12-28',
      '2027-01-06',
      10,
      1850,
      185,
      1665,
      'Promoting regulated cloud migration guide to backend architects.',
      '',
      'PENDING_APPROVAL'
    ).lastInsertRowid
  );
  // 5. Completed & Paid (for reviews & historical revenue)
  const b5Id = Number(
    insertBooking.run(
      adv2Id,
      pub2Id,
      sp6Id,
      ad3Id,
      '2026-11-18',
      '2026-11-27',
      10,
      2600,
      260,
      2340,
      'CFO newsletter sponsorship run prior to annual summit.',
      'Delivered above forecasted open rate.',
      'COMPLETED'
    ).lastInsertRowid
  );
  // 6. Active mobile campaign
  const b6Id = Number(
    insertBooking.run(
      adv2Id,
      pub3Id,
      sp4Id,
      ad4Id,
      '2026-12-16',
      '2026-12-25',
      10,
      2900,
      290,
      2610,
      'Morning briefing commuter interstitial run.',
      'Portrait layout approved.',
      'ACTIVE'
    ).lastInsertRowid
  );

  // Payments for Paid/Active/Completed bookings
  const insertPayment = db.prepare(
    `INSERT INTO payments (booking_id, advertiser_id, transaction_ref, amount, platform_fee, publisher_payout, payment_method, card_last4, status, paid_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertPayment.run(b1Id, adv1Id, 'TXN-MRD-20261209-8841', 4480, 448, 4032, 'CARD', '4242', 'PAID', '2026-12-09 14:22:00');
  insertPayment.run(b2Id, adv1Id, 'TXN-MRD-20261213-9104', 5400, 540, 4860, 'CORPORATE_INVOICE', '9001', 'PAID', '2026-12-13 09:45:00');
  insertPayment.run(b5Id, adv2Id, 'TXN-MRD-20261116-7712', 2600, 260, 2340, 'BANK_TRANSFER', '', 'PAID', '2026-11-16 11:10:00');
  insertPayment.run(b6Id, adv2Id, 'TXN-MRD-20261215-9288', 2900, 290, 2610, 'CARD', '1881', 'PAID', '2026-12-15 16:08:00');

  // Campaigns + daily Analytics
  const insertCamp = db.prepare(
    `INSERT INTO campaigns (booking_id, advertiser_id, publisher_id, ad_space_id, advertisement_id, name, start_date, end_date, budget, status, total_impressions, total_clicks, total_spend)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertMetric = db.prepare(
    `INSERT INTO analytics (campaign_id, metric_date, impressions, clicks, spend, revenue)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const seedCampaignMetrics = (
    bookingId: number,
    advId: number,
    pubId: number,
    spaceId: number,
    adId: number,
    name: string,
    start: string,
    end: string,
    budget: number,
    status: string,
    dailyRows: Array<{ date: string; impressions: number; clicks: number; spend: number }>
  ) => {
    const totalImp = dailyRows.reduce((s, r) => s + r.impressions, 0);
    const totalClk = dailyRows.reduce((s, r) => s + r.clicks, 0);
    const totalSpend = Number(dailyRows.reduce((s, r) => s + r.spend, 0).toFixed(2));
    const campId = Number(
      insertCamp.run(
        bookingId,
        advId,
        pubId,
        spaceId,
        adId,
        name,
        start,
        end,
        budget,
        status,
        totalImp,
        totalClk,
        totalSpend
      ).lastInsertRowid
    );
    for (const r of dailyRows) {
      insertMetric.run(campId, r.date, r.impressions, r.clicks, r.spend, Number((r.spend * 0.9).toFixed(2)));
    }
  };

  seedCampaignMetrics(b1Id, adv1Id, pub1Id, sp1Id, ad1Id, 'Northstar Q4 Masthead Drive', '2026-12-10', '2026-12-23', 4480, 'ACTIVE', [
    { date: '2026-12-17', impressions: 18400, clicks: 412, spend: 320 },
    { date: '2026-12-18', impressions: 19200, clicks: 458, spend: 320 },
    { date: '2026-12-19', impressions: 16800, clicks: 381, spend: 320 },
    { date: '2026-12-20', impressions: 15400, clicks: 342, spend: 320 },
    { date: '2026-12-21', impressions: 17900, clicks: 439, spend: 320 },
    { date: '2026-12-22', impressions: 20100, clicks: 504, spend: 320 },
    { date: '2026-12-23', impressions: 21400, clicks: 546, spend: 320 },
  ]);

  seedCampaignMetrics(b2Id, adv1Id, pub4Id, sp5Id, ad2Id, 'Northstar Pre-Roll Documentary', '2026-12-14', '2026-12-23', 5400, 'ACTIVE', [
    { date: '2026-12-17', impressions: 19100, clicks: 518, spend: 540 },
    { date: '2026-12-18', impressions: 20400, clicks: 562, spend: 540 },
    { date: '2026-12-19', impressions: 18600, clicks: 495, spend: 540 },
    { date: '2026-12-20', impressions: 19900, clicks: 534, spend: 540 },
    { date: '2026-12-21', impressions: 21200, clicks: 601, spend: 540 },
    { date: '2026-12-22', impressions: 22300, clicks: 642, spend: 540 },
    { date: '2026-12-23', impressions: 23000, clicks: 678, spend: 540 },
  ]);

  seedCampaignMetrics(b5Id, adv2Id, pub2Id, sp6Id, ad3Id, 'Kestrel Treasury Summit Digest', '2026-11-18', '2026-11-27', 2600, 'COMPLETED', [
    { date: '2026-11-21', impressions: 14100, clicks: 412, spend: 260 },
    { date: '2026-11-22', impressions: 13800, clicks: 389, spend: 260 },
    { date: '2026-11-23', impressions: 14600, clicks: 445, spend: 260 },
    { date: '2026-11-24', impressions: 15200, clicks: 468, spend: 260 },
    { date: '2026-11-25', impressions: 14900, clicks: 451, spend: 260 },
    { date: '2026-11-26', impressions: 13600, clicks: 392, spend: 260 },
    { date: '2026-11-27', impressions: 14000, clicks: 420, spend: 260 },
  ]);

  seedCampaignMetrics(b6Id, adv2Id, pub3Id, sp4Id, ad4Id, 'Kestrel Mobile Commuter Push', '2026-12-16', '2026-12-25', 2900, 'ACTIVE', [
    { date: '2026-12-17', impressions: 24500, clicks: 610, spend: 290 },
    { date: '2026-12-18', impressions: 26100, clicks: 684, spend: 290 },
    { date: '2026-12-19', impressions: 23800, clicks: 590, spend: 290 },
    { date: '2026-12-20', impressions: 25400, clicks: 641, spend: 290 },
    { date: '2026-12-21', impressions: 27200, clicks: 722, spend: 290 },
    { date: '2026-12-22', impressions: 26900, clicks: 705, spend: 290 },
    { date: '2026-12-23', impressions: 28100, clicks: 758, spend: 290 },
  ]);

  // Reviews
  const insertReview = db.prepare(
    `INSERT INTO reviews (publisher_id, advertiser_id, booking_id, rating, comment)
     VALUES (?, ?, ?, ?, ?)`
  );
  insertReview.run(pub1Id, adv1Id, b1Id, 5, 'Consistent technical readership and clear pacing throughout the masthead run.');
  insertReview.run(pub2Id, adv2Id, b5Id, 5, 'Strong CFO engagement and zero friction from booking approval to final report.');
  insertReview.run(pub4Id, adv1Id, b2Id, 4, 'High completion rate on the 15-second pre-roll placement; clean reporting cadence.');
  insertReview.run(pub3Id, adv2Id, b6Id, 5, 'Impressive morning CTR across iOS and Android commuters.');

  recalculatePublisherRating(pub1Id);
  recalculatePublisherRating(pub2Id);
  recalculatePublisherRating(pub3Id);
  recalculatePublisherRating(pub4Id);

  // Notifications
  const insertNotif = db.prepare(
    `INSERT INTO notifications (user_id, title, message, type, link_section, is_read)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  insertNotif.run(adv1UserId, 'Booking Approved — Payment Ready', 'FinTech Brief approved your Executive Markets Briefing Slot booking ($2,870). Complete payment to launch.', 'APPROVAL', 'bookings', 0);
  insertNotif.run(adv1UserId, 'Campaign Performance Update', 'Northstar Q4 Masthead Drive passed 129,000 impressions with a 2.38% CTR.', 'CAMPAIGN', 'analytics', 0);
  insertNotif.run(pub1UserId, 'New Booking Request Received', 'Kestrel Cloud submitted a 10-day booking request ($1,850) for Engineering Article Sticky Sidebar.', 'BOOKING', 'bookings', 0);
  insertNotif.run(pub1UserId, 'Payout Cleared', 'Net payout of $4,032 for Northstar Q4 Masthead Drive has been posted.', 'PAYMENT', 'earnings', 1);
  insertNotif.run(adminId, 'Account Verification Pending', 'HarborPay Financial registered as an Advertiser and awaits account approval.', 'SYSTEM', 'users', 0);
  insertNotif.run(adminId, 'New Complaint Logged', 'Dispute submitted regarding impression reconciliation on late-November digest slot.', 'COMPLAINT', 'complaints', 0);

  // Complaints
  db.prepare(
    `INSERT INTO complaints (reporter_id, target_user_id, booking_id, subject, category, description, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    adv2UserId,
    pub2UserId,
    b5Id,
    'Clarification on Nov 26 newsletter click count',
    'REPORTING',
    'Our internal UTM tracker recorded 378 clicks on Nov 26 compared to 392 reported on the slot dashboard. Requesting a quick audit note.',
    'OPEN'
  );
}
