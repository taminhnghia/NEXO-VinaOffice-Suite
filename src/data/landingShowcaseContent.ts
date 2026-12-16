import type { Language } from '../types';

export type LandingSuiteKey =
  | 'crm'
  | 'dms'
  | 'workspace'
  | 'posSupply'
  | 'financeTax'
  | 'servicePortals'
  | 'erpEnterprise';

export type LandingUtilityCategory = 'all' | 'erpBi' | 'smart' | 'crmDms' | 'internal' | 'mobile';
export type LandingPlanId = 'starter' | 'growth' | 'enterprise';

export interface SuiteModuleItem {
  name: string;
  scope: string;
  outcome: string;
}

export interface SuiteCopyConfig {
  id: LandingSuiteKey;
  index: string;
  shortTag: string;
  label: string;
  benchmark: string;
  headline: string;
  summary: string;
  metricValue: string;
  metricLabel: string;
  highlights: string[];
  modules: SuiteModuleItem[];
}

export const SUITE_DATA_EN: SuiteCopyConfig[] = [
  {
    id: 'crm',
    index: '01',
    shortTag: 'CRM & Sales',
    label: 'CRM & Omnichannel Automation',
    benchmark: '360° customer management, automated nurturing & revenue acceleration',
    headline:
      'Unify all leads, omnichannel chats, VoIP call center QA, and retention playbooks in one pipeline.',
    summary:
      'Eliminate lead leakage, duplicate phone numbers, and forgotten follow-ups. NEXO connects ad ROAS tracking, round-robin lead routing, sales roleplay, e-signed quotes, and loyalty retention in one flow.',
    metricValue: '+38%',
    metricLabel: 'Lead conversion & 60-day repeat purchase uplift',
    highlights: [
      'Automatic Lead Scoring, duplicate phone merging, and fair round-robin assignment across sales teams.',
      'Unified Facebook & Zalo OA inbox, VoIP call recording QA, livestream order capture, and interactive sales objection training.',
      'Automated drip nurturing, birthday radar, RFM churn alerts, cross-sell segments, loyalty cards, voucher wallet, affiliate commissions, and ad ROAS tracking.',
    ],
    modules: [
      {
        name: '360° Profiles, Routing & Deduplication',
        scope: 'Lead scoring, team auto-routing, duplicate detection & full activity timeline',
        outcome: 'Zero lost leads and zero rep overlap',
      },
      {
        name: 'Omnichannel Inbox, VoIP QA & Livestream',
        scope: 'Zalo OA, Facebook Messenger, call recordings & live commerce order capture',
        outcome: 'Sub-2-minute response time with standardized sales quality',
      },
      {
        name: 'RFM Automation, Vouchers & Loyalty',
        scope: 'Drip sequences, churn radar, birthday triggers & cross-sell campaigns',
        outcome: 'Predictable repeat revenue from existing customers',
      },
      {
        name: 'Sales Arena, Affiliate & Ad ROAS',
        scope: 'Objection playbooks, revenue forecasting, referral payouts & channel ROI',
        outcome: 'Invest budget strictly into your highest-margin channels',
      },
    ],
  },
  {
    id: 'dms',
    index: '02',
    shortTag: 'Field DMS',
    label: 'DMS & B2B Distributor Network',
    benchmark: 'Field sales governance, GPS route execution & multi-tier distributor management',
    headline:
      'Monitor GPS store visits, capture shelf display photos, and book wholesale orders on-site in real time.',
    summary:
      'Purpose-built for FMCG, distribution, cosmetics, and multi-tier dealer networks. Track field rep routes, outlet stock levels, consignment goods, and distributor credit limits with complete accuracy.',
    metricValue: '94%+',
    metricLabel: 'Weekly planned outlet visit coverage rate',
    highlights: [
      'Anti-spoofing GPS check-ins, timestamped shelf display photos, and camera-based shelf stock audits.',
      'Regional sales and delivery route planning with live COD collection and proof-of-delivery tracking.',
      'Multi-tier wholesale discount tiers, distributor margin simulator, consignment reconciliation, and a 24/7 B2B self-ordering portal.',
    ],
    modules: [
      {
        name: 'GPS Check-in & Outlet Visit Coverage',
        scope: 'Verified store coordinates, field journey logs & weekly coverage analytics',
        outcome: 'Real-time visibility into field team productivity',
      },
      {
        name: 'Display Audits & Camera Shelf Scan',
        scope: 'Timestamped POSM merchandising photos & rapid shelf stock checks',
        outcome: 'Enforce display standards and spot stockouts early',
      },
      {
        name: 'Delivery Routing & Consignment Control',
        scope: 'Area dispatch routing, consignment reconciliation & COD collection',
        outcome: 'Lower logistics cost with transparent consignment stock',
      },
      {
        name: 'Distributor Tiers, Margin Sim & B2B Portal',
        scope: 'Tiered pricing, credit limit controls & 24/7 dealer self-ordering',
        outcome: 'Dealers place replenishment orders anytime without manual entry',
      },
    ],
  },
  {
    id: 'workspace',
    index: '03',
    shortTag: 'Ops & HRM',
    label: 'Internal Operations, OKR & HRM',
    benchmark: 'Company goals, cross-team projects, multi-level approvals, SOPs & automated payroll',
    headline:
      'Unify OKR goal trees, project execution, internal approval workflows, SOP libraries, and HRM payroll.',
    summary:
      'Replace buried chat tasks and slow paper sign-offs with structured cross-department discipline. Goals, projects, fixed assets, work shifts, audit trails, and payroll run on one synchronized backbone.',
    metricValue: '-65%',
    metricLabel: 'Reduction in approval wait time, reporting & payroll closing',
    highlights: [
      'OKR/KPI trees linked directly to live sales metrics, paired with Daily Sales Sprint leaderboards.',
      'Cross-department projects, instant task extraction from meeting notes, and role-based SOP playbooks.',
      'Multi-level internal approvals (expenses, advances, leave, procurement), internal comms, asset tracking, dynamic QR attendance, automated payroll, audit logs & backups.',
    ],
    modules: [
      {
        name: 'OKR Trees, KPIs & Daily Sprint',
        scope: 'Cascade company → department → individual goals powered by live data',
        outcome: 'Full alignment and transparent performance tracking',
      },
      {
        name: 'Projects, Meeting-to-Tasks & SOPs',
        scope: 'Project tracking, automated action extraction & standardized SOP library',
        outcome: 'Clear ownership and faster onboarding for new hires',
      },
      {
        name: 'Multi-Level Internal Approvals',
        scope: '1-tap mobile sign-off for advances, expenses, purchases & leave requests',
        outcome: 'Zero paper bottlenecks with complete approval history',
      },
      {
        name: 'Comms, Assets, Dynamic QR & Payroll',
        scope: 'Asset assignment, shift scheduling, rotating QR check-in, payroll & audit logs',
        outcome: 'Close accurate payroll in minutes with full data governance',
      },
    ],
  },
  {
    id: 'posSupply',
    index: '04',
    shortTag: 'POS & Stock',
    label: 'Retail POS & Supply Chain',
    benchmark: 'High-speed checkout, multi-branch inventory, packing & stockout forecasting',
    headline:
      'Checkout in 15 seconds, balance multi-branch warehouses, track FEFO lots/serials, and accelerate inventory turns.',
    summary:
      'Connect every counter directly to central warehouses, fulfillment packing benches, and suppliers. Control barcode labels, returns, deposits, bundles, stockout alerts, and slow-stock clearance plans.',
    metricValue: '15 sec',
    metricLabel: 'Average checkout with stock deduction, receipt print & customer VietQR',
    highlights: [
      'Camera barcode POS, counter exchanges/returns, deposits, shift closing, barcode/shipping labels, and a dual customer-facing VietQR screen.',
      'Multi-branch & multi-warehouse control, two-way stock transfers, cycle counts, product bundles, FEFO expiry batches, and Serial/IMEI tracking.',
      'Verified packing sessions with carrier handover slips, marketplace sync, supplier PO management, stockout forecasting, and slow-stock clearance.',
    ],
    modules: [
      {
        name: 'Camera POS, Returns & Customer Display',
        scope: 'Barcode scanning, deposits, exchanges, shift close & dual-screen VietQR',
        outcome: '70% fewer cashier errors and faster counter throughput',
      },
      {
        name: 'Multi-Branch & Two-Way Stock Transfers',
        scope: 'Branch revenue comparison, inter-warehouse transfers & cycle stocktakes',
        outcome: 'Keep bestsellers balanced across every store',
      },
      {
        name: 'FEFO Lots, Serials, Bundles & Clearance',
        scope: 'Expiry alerts, serial traceability, bundle pricing & slow-mover liquidation',
        outcome: 'Cut expiry write-offs and free up working capital',
      },
      {
        name: 'Packing, Carrier Handover & Supplier POs',
        scope: 'Scan-to-pack verification, signed courier handovers, e-com sync & POs',
        outcome: 'Zero mis-shipments and proactive replenishment before stockouts',
      },
    ],
  },
  {
    id: 'financeTax',
    index: '05',
    shortTag: 'Finance & Tax',
    label: 'Management Finance & E-Invoicing',
    benchmark: 'Real-time P&L, bank reconciliation, two-way AR/AP & Decree 123 e-invoicing',
    headline:
      'See real cashflow and daily net profit margins with synchronized Decree 123 VAT e-invoicing.',
    summary:
      'Stop guessing real profit at month-end. NEXO combines revenue, COGS, ad spend, cash disbursements, two-way receivables/payables, and VAT e-invoices into a live hourly financial picture.',
    metricValue: '100%',
    metricLabel: 'Data reconciliation across cashbooks, bank statements, AR/AP & tax invoices',
    highlights: [
      'Automated daily P&L and real cashflow statements segmented by sales channel and branch.',
      'Decree 123/2020/ND-CP compliant VAT e-invoices issued directly from retail and wholesale orders.',
      'Camera receipt & transfer slip OCR, photo-verified petty cash approvals, employee advances, bank/VAT matching, two-way aging & recurring contracts.',
    ],
    modules: [
      {
        name: 'Daily P&L & Real Cashflow',
        scope: 'Live revenue, COGS, operating expenses & ad spend rolled up daily',
        outcome: 'Founders know true net profit every hour',
      },
      {
        name: 'Decree 123 E-Invoicing & Tax Compliance',
        scope: '8%/10% VAT invoice issuance from orders, tax ID lookup & filings',
        outcome: 'Eliminate accounting errors and stay 100% compliant',
      },
      {
        name: 'Camera Receipt OCR & Cash Approvals',
        scope: 'Snap paper invoices or bank slips, approve cash payouts & track advances',
        outcome: 'Complete transparency over every branch expense',
      },
      {
        name: 'AR/AP Aging, Bank Match & Renewals',
        scope: 'Customer & supplier statements, bank-VAT reconciliation & recurring billing',
        outcome: 'Collect receivables on time and never miss renewals',
      },
    ],
  },
  {
    id: 'servicePortals',
    index: '06',
    shortTag: 'Service & Portals',
    label: 'After-Sales Service & 10 Public Portals',
    benchmark: 'Service packages, technician dispatch, warranty & 10 no-app self-service portals',
    headline:
      'Manage the full after-sales lifecycle and give customers & dealers 10 self-service web portals with zero app install.',
    summary:
      'Built for modern service, technical, and retail businesses: smoothly run session cards, technician scheduling, and warranty repairs while empowering customers to book, e-sign, track orders, and rate CSAT 24/7.',
    metricValue: '10 portals',
    metricLabel: 'Ready-to-share online portals for retail buyers, dealers & technicians',
    highlights: [
      'Prepaid treatment/service session cards with automatic deduction plus conflict-free technician & room scheduling.',
      'Serial-based repair/warranty tickets, automated 30–90–180 day maintenance reminders, support SLA tickets, and post-purchase CSAT surveys.',
      '10 shareable web portals via Zalo/QR: quick order, loyalty & order lookup, quote e-sign, booking, repair tracker, B2B wholesale, Deal Room, tracked docs & digital e-Card.',
    ],
    modules: [
      {
        name: 'Session Cards & Technician Dispatch',
        scope: 'Auto session deduction, staff & room time-slot scheduling',
        outcome: 'Maximize capacity and retain recurring service clients',
      },
      {
        name: 'Serial Warranty, Repairs & Maintenance',
        scope: 'Repair intake slips, periodic service reminders & live progress lookup',
        outcome: 'Build reliable after-sales revenue and brand trust',
      },
      {
        name: 'Support Tickets & Automated CSAT',
        scope: 'SLA-tracked issue resolution & automated post-order feedback links',
        outcome: 'Catch dissatisfaction early and boost retention',
      },
      {
        name: '10 Public Self-Service Portals',
        scope: 'Booking, quick order, e-sign, VIP portal, B2B wholesale & Deal Room',
        outcome: 'Cut manual sales & CSKH busywork by 50%',
      },
    ],
  },
  {
    id: 'erpEnterprise',
    index: '07',
    shortTag: 'Enterprise ERP',
    label: 'Enterprise ERP, 360° Control & Flowcharts',
    benchmark: 'Executive governance: 360° Cross-Control, What-If Forecast, Custom Approvals & MRP/TT200',
    headline:
      '360° cross-module controls, 90-day What-If forecasting, 4 interactive live flowcharts, and 1–3 tier approvals with in-place revisions.',
    summary:
      'Elevate NEXO into a full enterprise ERP: automatically cross-check revenue, COGS, FEFO stock, cashbooks, and AR/AP; build threshold-based approvals with revision loops; and run MRP/BOM, QC, Landed Cost, TT200 period close, and Guardrails.',
    metricValue: '360°',
    metricLabel: '8-point cross-audit · 4 live flowcharts · 90-day cashflow simulation',
    highlights: [
      '360° Control Center & BI Charts: 8-point automated cross-reconciliation matrix (1-click Excel audit export), 90-day What-If revenue/margin simulator, AR/AP aging, and FEFO shelf-life analytics.',
      '4 Interactive Live Flowcharts (O2C Order-to-Cash, P2P Procure-to-Pay, Multi-tier Approvals, Period Close): click any stage to inspect pending documents and department bottlenecks.',
      'Custom 1–3 Tier Approval Builder with in-place Revision Loop, MRP/BOM manufacturing, QC inspection, Landed Cost allocation, Rebates, TT200 period close, and automated Risk Guardrails.',
    ],
    modules: [
      {
        name: '360° Control, BI Charts & What-If Forecast',
        scope: '8-point cross-check, 90-day simulation, AR/AP Aging, FEFO & Excel export',
        outcome: 'Spot discrepancies immediately and plan next quarter cashflow',
      },
      {
        name: '4 Interactive Cross-Module Flowcharts',
        scope: 'O2C, P2P, Approvals & Close diagrams bound to real operational counts',
        outcome: 'Diagnose company-wide bottlenecks in 10 seconds',
      },
      {
        name: '1–3 Tier Approvals & In-Place Revision Loop',
        scope: 'Threshold-based routing with revision requests — no voucher cancellation',
        outcome: 'Strict spending control with agile exception handling',
      },
      {
        name: 'MRP/BOM, QC, Landed Cost, TT200 & Guardrails',
        scope: 'Bill of materials, quality checks, period close & negative-stock/credit blocks',
        outcome: 'Enterprise-grade compliance with minimal operational risk',
      },
    ],
  },
];

export const PUBLIC_PORTALS_EN = [
  {
    code: '01',
    name: 'Quick Order & VietQR Checkout',
    audience: 'Retail Buyers',
    description: 'Share product links via chat so buyers pick quantities, place orders, and scan exact-amount VietQR codes.',
  },
  {
    code: '02',
    name: 'Customer Self-Service Portal',
    audience: 'Loyalty Members',
    description: 'Check full order history, loyalty points, tier perks, remaining session cards, and personal balance.',
  },
  {
    code: '03',
    name: 'Online Quote & Contract E-Sign',
    audience: 'B2B & Projects',
    description: 'Review itemized quotes, hand-sign digitally on mobile, and auto-convert directly into active orders.',
  },
  {
    code: '04',
    name: 'Online Appointment Booking',
    audience: 'Spa · Consulting · Showroom',
    description: 'Customers pick open slots, services, and branches — bookings sync straight to your dispatch board.',
  },
  {
    code: '05',
    name: 'Repair & Warranty Progress Tracker',
    audience: 'After-Sales Clients',
    description: 'Enter ticket code or scan QR to see inspection, parts waiting, or ready-for-pickup status live.',
  },
  {
    code: '06',
    name: 'B2B Dealer Wholesale Portal',
    audience: 'Dealers & Distributors',
    description: 'Dealers log in with dedicated credentials, see their tier pricing, and place restock orders 24/7.',
  },
  {
    code: '07',
    name: 'Digital Deal Room & Tracked Docs',
    audience: 'Enterprise Clients',
    description: 'Share capability decks, price lists, and delivery milestones with instant alerts when clients view.',
  },
  {
    code: '08',
    name: 'NFC/QR Digital Sales e-Card',
    audience: 'Sales Reps',
    description: 'Replace paper cards with a digital profile featuring product catalog, quick-call, and commission tracking.',
  },
  {
    code: '09',
    name: 'Lead Capture Opt-in Forms',
    audience: 'Website & Ads',
    description: 'Publish consultation or promo forms that feed directly into CRM pipelines with automatic lead routing.',
  },
  {
    code: '10',
    name: 'Post-Purchase CSAT Survey',
    audience: 'Customer Care',
    description: 'Auto-send rating links upon order or service completion to measure satisfaction per staff member.',
  },
];

export const UNIFIED_COMPARISON_EN = [
  {
    pillar: '01 · CRM & Automation',
    replaces: 'Standalone CRM & messaging tools',
    kovaDelivers:
      '360° profiles, auto-routing, deduplication, VoIP QA, Zalo/FB inbox, RFM automation, sales training, affiliate & ROAS.',
    advantage: 'Customer data flows straight into orders, inventory, and accounting.',
  },
  {
    pillar: '02 · Field DMS',
    replaces: 'Separate field-force & route apps',
    kovaDelivers:
      'GPS outlet check-in, camera display & shelf audits, delivery routing, consignment tracking & B2B wholesale portal.',
    advantage: 'Field orders instantly deduct stock and trigger VAT invoicing.',
  },
  {
    pillar: '03 · Internal Ops & HRM',
    replaces: 'Disconnected OKR, project, approval & attendance tools',
    kovaDelivers:
      'OKR trees, projects, meeting-to-tasks, multi-tier approvals, SOP library, assets, dynamic QR attendance & payroll.',
    advantage: 'OKRs and commissions update automatically from live sales performance.',
  },
  {
    pillar: '04 · POS & Supply Chain',
    replaces: 'Standalone retail POS & warehouse software',
    kovaDelivers:
      'Camera POS, dual VietQR display, multi-branch transfers, FEFO lots, serials, scan-to-pack & stockout forecasting.',
    advantage: 'Zero inventory mismatch between store counters and central warehouses.',
  },
  {
    pillar: '05 · Finance & E-Tax',
    replaces: 'Spreadsheets & separate e-invoice portals',
    kovaDelivers:
      'Daily P&L, camera receipt OCR, cash approvals, bank/VAT reconciliation, two-way AR/AP aging & Decree 123 e-invoices.',
    advantage: 'Leaders track real net profit hourly instead of waiting for month-end.',
  },
  {
    pillar: '06 · Service & 10 Portals',
    replaces: 'Separate booking, warranty & custom web portals',
    kovaDelivers:
      'Session cards, technician dispatch, warranty repairs, maintenance reminders, CSAT & 10 public self-service portals.',
    advantage: 'Deliver 24/7 digital customer experiences without custom web dev costs.',
  },
  {
    pillar: '07 · Enterprise ERP 360°',
    replaces: 'External BI dashboards, MRP tools & audit spreadsheets',
    kovaDelivers:
      '8-point 360° cross-control matrix, 90-day What-If forecast, 4 live flowcharts, 1–3 tier approvals with revisions, MRP/BOM, Landed Cost & TT200 close.',
    advantage: 'Executives govern risk and simulate cashflow on live source data.',
  },
];

export const PRACTICAL_UTILITIES_EN: Record<
  string,
  { categoryLabel: string; title: string; description: string; benefit: string }
> = {
  'erp-control-whatif': {
    categoryLabel: 'ERP & BI Control',
    title: '360° Cross-Control, What-If Forecast & 4 Live Flowcharts',
    description:
      'Auto-reconcile 8 core dimensions (Revenue, COGS, FEFO Stock, Cash, AR/AP), drag 90-day growth/cost sliders, and click live O2C/P2P/Approval/Close flowcharts.',
    benefit: 'Catch variances instantly & export 1-click audit Excel',
  },
  'approval-revision-builder': {
    categoryLabel: 'ERP & BI Control',
    title: '1–3 Tier Approval Builder & In-Place Revision Loop',
    description:
      'Configure approval tiers by spending thresholds and document types. Approvers can click "Request Revision" so submitters edit in place without cancelling vouchers.',
    benefit: '100% audit trail & 2× faster exception handling',
  },
  'quick-utilities-dock': {
    categoryLabel: 'ERP & BI Control',
    title: '7-in-1 Quick Utilities Dock',
    description:
      'Always-ready side toolkit: margin & break-even calculator, installment planner, volumetric shipping weight, cash denomination counter, number-to-words & barcode labels.',
    benefit: 'Instant calculations during quoting, shift close & audits',
  },
  'studio-voice-tts': {
    categoryLabel: 'Voice & Camera',
    title: 'Free Production AI Studio Voice (6 Natural Voices)',
    description:
      '6 expressive Studio voices (Kore, Zephyr, Puck, Fenrir, Aoede, Leda) announce new orders, reminders, and daily recaps smoothly on desktop, iOS Safari & Android.',
    benefit: 'Broadcast-clarity voice · Smart audio cache with zero lag',
  },
  'voice-crm': {
    categoryLabel: 'Voice & Camera',
    title: 'Voice-to-Order & Instant Notes',
    description:
      'Speak naturally while on the road or with clients — NEXO extracts customer name, phone, and items to create orders or reminders instantly.',
    benefit: 'Book orders in 8 seconds hands-free',
  },
  'camera-scan': {
    categoryLabel: 'Voice & Camera',
    title: 'Camera Barcode POS, Business Card & Receipt OCR',
    description:
      'Use any smartphone camera to scan barcodes at checkout, capture business cards into CRM, OCR paper receipts/bank slips into cashbooks, and run stocktakes.',
    benefit: '$0 extra hardware scanner cost',
  },
  'voucher-roleplay': {
    categoryLabel: 'Voice & Camera',
    title: 'Voucher Card Studio & Sales Roleplay Arena',
    description:
      'Design branded promotional voucher cards in seconds and let new reps practice handling tough buyer objections directly inside the workspace.',
    benefit: 'New hires close confidently from week one',
  },
  'gps-dms': {
    categoryLabel: 'CRM & Field DMS',
    title: 'GPS Check-in & Camera Shelf Display Audits',
    description:
      'Field reps verify attendance at store coordinates, snap timestamped merchandising photos, and scan shelf stock to generate restock orders on the spot.',
    benefit: 'Eliminate fake visit logs with 100% route visibility',
  },
  'esign-quote': {
    categoryLabel: 'CRM & Field DMS',
    title: 'E-Sign Quotes, Contracts & B2B Wholesale Portal',
    description:
      'Send mobile-signable quotes with VietQR over chat; grant dealers a dedicated B2B portal with custom discount tiers and live credit limits.',
    benefit: 'Cut B2B order closing time down to 1 minute',
  },
  'packing-slowstock': {
    categoryLabel: 'CRM & Field DMS',
    title: 'Scan-to-Pack Fulfillment & Slow-Stock Clearance',
    description:
      'Verify every item against waybills with signed courier handover slips, while auto-flagging aging SKUs to launch cash-recovery bundles.',
    benefit: 'Zero shipping mistakes & unlock trapped warehouse cash',
  },
  'okr-request': {
    categoryLabel: 'Internal Operations',
    title: 'Live OKR Trees & 1-Tap Mobile Approvals',
    description:
      'Cascade OKRs from leadership to departments tied to live revenue, combined with 1-tap mobile approvals for advances, expenses, POs, and leave.',
    benefit: 'Cut approval delays & reporting meetings by 65%',
  },
  'meeting-sop': {
    categoryLabel: 'Internal Operations',
    title: 'Meeting-to-Tasks Extractor & SOP Library',
    description:
      'Paste briefing notes to auto-extract owners, tasks, and deadlines with voice reminders alongside role-specific SOP handbooks.',
    benefit: 'Zero dropped action items after meetings',
  },
  'qr-payroll': {
    categoryLabel: 'Internal Operations',
    title: 'Rotating QR Attendance & Automated Payroll',
    description:
      'Dynamic anti-buddy-punching QR check-in synced automatically with shifts, leave, advances, and sales commissions into monthly payslips.',
    benefit: 'Close 50+ staff payroll accurately in minutes',
  },
  'dual-pos': {
    categoryLabel: 'Executive & Mobile',
    title: 'Dual Customer-Facing POS Display',
    description:
      'Turn any tablet into a customer-facing checkout screen showing live cart items, applied discounts, and dynamic VietQR payment codes.',
    benefit: 'Transparent, premium checkout experience',
  },
  'tv-warroom': {
    categoryLabel: 'Executive & Mobile',
    title: 'TV War-Room, Daily Recap & Privacy Blur',
    description:
      'Cast live sales leaderboards to office TVs, auto-generate daily executive recaps, and blur sensitive revenue numbers with one hotkey in public.',
    benefit: 'Energize teams while protecting financial privacy',
  },
  'webrtc-esign': {
    categoryLabel: 'Internal Operations',
    title: 'Built-in WebRTC Video Rooms & SHA-256 E-Sign',
    description:
      'Launch internal video briefings right inside NEXO with zero third-party installs, plus tamper-evident SHA-256 cryptographic document signing.',
    benefit: 'Instant team sync · Legally verifiable audit signatures',
  },
  'offline-pwa': {
    categoryLabel: 'Executive & Mobile',
    title: 'Installable Mobile App (PWA) & Offline Mode',
    description:
      'Install directly on iPhone, Android, and desktop home screens with no app store friction. One-hand mobile UX that keeps capturing orders even offline.',
    benefit: 'Uninterrupted field & warehouse operations anywhere',
  },
  'arcade-5-games': {
    categoryLabel: 'Office Arcade',
    title: 'Office Break Lounge · 5 Built-in Mini-Games',
    description:
      'Recharge during breaks with 5 crisp mini-games (Tic-Tac-Toe AI, 2048, Neon Snake, Memory Match & 30s Reflex) with toggleable audio and personal high scores.',
    benefit: 'Keep team energy high during midday breaks',
  },
};

export const DAILY_WORKFLOW_EN = [
  {
    time: '08:00',
    milestone: 'Shift Open, QR Attendance & DMS Dispatch',
    before:
      'Attendance via chat groups, managers messaging each field rep for daily routes, and checking progress across fragmented spreadsheets.',
    after:
      'Office & store teams scan rotating QR codes; field reps open GPS route plans; OKRs, appointments, and stock alerts appear on one screen.',
    saved: 'Save 40 mins',
  },
  {
    time: '10:30',
    milestone: 'Omnichannel Closing & On-Site B2B Ordering',
    before:
      'Online reps copy phone numbers manually; field reps photograph paper orders so accounting re-types twice and misapplies dealer discounts.',
    after:
      'Chat leads route automatically; field reps GPS check-in, audit shelves & book wholesale orders on mobile; buyers e-sign quotes & scan VietQR.',
    saved: '3× faster',
  },
  {
    time: '15:00',
    milestone: 'Internal Approvals, Transfers & After-Sales',
    before:
      'Staff chase paper signatures for expenses, branches call each other to verify stock, and teams track treatment sessions or repairs in notebooks.',
    after:
      '1-tap expense approvals with receipt photos; two-way branch transfers stay 100% synced; session cards auto-deduct and clients track repairs online.',
    saved: '90% fewer errors',
  },
  {
    time: '21:00',
    milestone: 'Day Close, OKR Sync & Decree 123 E-Invoices',
    before:
      'Managers and accountants spend hours every night merging reports from 4 tools, tallying attendance, dealer balances, and typing VAT invoices.',
    after:
      'Daily Recap auto-rolls up channel/branch revenue, net P&L, updates OKR progress, and issues synchronized Decree 123 e-invoices in 1 click.',
    saved: 'Save 2.5 hrs/day',
  },
];

export const PRICING_TIERS_EN = [
  {
    id: 'starter' as LandingPlanId,
    name: 'NEXO Starter',
    tagline: 'For growing stores and commercial teams standardizing orders, POS, inventory, and cashbooks.',
    monthlyPriceVnd: 610000,
    annualMonthlyPriceVnd: 490000,
    userLimit: 'Up to 10 users',
    branchLimit: '1 operating branch',
    ctaLabel: 'Start with Starter',
    features: [
      'Role-based dashboards & workspace apps (Leave, Discussions, Events, Approvals)',
      'Camera Barcode POS, dual VietQR display & 1-click Excel catalog import',
      'Actual-quantity O2C sales, customer deposits & pre-shipment stock verification',
      'Multi-UOM inventory, basic AR 131 / AP 331 ledgers & cashbook tracking',
      'Built-in VinaOffice suite (Word, Excel, Slide) & NétViệt Vietnamese IME',
      '4 self-service portals: quick order, booking, digital e-Card & lead form',
    ],
  },
  {
    id: 'growth' as LandingPlanId,
    name: 'NEXO Growth',
    tagline: 'Complete closed-loop ERP for multi-branch retail, F&B, distribution, VinaOffice, and finance governance.',
    monthlyPriceVnd: 1590000,
    annualMonthlyPriceVnd: 1290000,
    userLimit: 'Up to 35 users',
    branchLimit: 'Up to 5 branches / warehouses',
    highlighted: true,
    ctaLabel: 'Start 14-Day Growth Trial',
    features: [
      'Full O2C & P2P closed loop: deposits/prepayments auto-netted on actual shipped & received qty',
      'FEFO lot/expiry WMS, atomic stock checks, automatic backorder split & 3-way match',
      'Full VinaOffice suite (Word, Excel, Slide, PDF OCR, SHA-256 e-sign) with 2-way ERP sync & NétViệt IME',
      'Full CRM 360°, Field DMS GPS routes, OKR, LMS, Wiki, Org Chart & multi-tier approvals',
      'Real-time P&L, TT200 accounting, Decree 123 e-invoicing & all 10 branded web portals',
    ],
  },
  {
    id: 'enterprise' as LandingPlanId,
    name: 'NEXO Enterprise',
    tagline: 'For chains, distributors, and multi-entity groups requiring dedicated deployment and 1:1 rollout.',
    monthlyPriceVnd: 3690000,
    annualMonthlyPriceVnd: 2990000,
    userLimit: 'Unlimited users',
    branchLimit: 'Unlimited branches / warehouses',
    ctaLabel: 'Request Enterprise Plan',
    features: [
      'Full CEO & executive 360° control + VinaOffice with unlimited users, documents & branches',
      'MRP/BOM manufacturing, QC inspection, Landed Cost allocation, Rebates & Risk Guardrails',
      'Custom domain, open REST API/Webhooks for banking, e-invoicing, carriers & marketplaces',
      'Dedicated implementation engineer for Excel migration, role setup & team training',
      '99.95% uptime SLA, full audit trails, role-scoped permissions & automated daily backups',
    ],
  },
];

export const COMPARISON_ROWS_EN = [
  {
    feature: 'Team user seats',
    starter: 'Up to 10 users',
    growth: 'Up to 35 users',
    enterprise: 'Unlimited',
  },
  {
    feature: 'Branches / warehouses / distributor zones',
    starter: '1 branch',
    growth: 'Up to 5 branches',
    enterprise: 'Unlimited',
  },
  {
    feature: 'Pillar 01: CRM, VoIP QA, Omnichannel & RFM Automation',
    starter: 'Core CRM & Pipeline',
    growth: 'Full Omnichannel & RFM',
    enterprise: 'Full + Custom Webhooks',
  },
  {
    feature: 'Pillar 02: Field DMS GPS, Shelf Scan, Routes & B2B Portal',
    starter: 'Basic wholesale orders',
    growth: 'Full GPS, Shelf & Routes',
    enterprise: 'Full Network + B2B Portal',
  },
  {
    feature: 'Pillar 03: Role Dashboards, HR Org Chart, Approvals, LMS & Wiki',
    starter: 'Core Workspace Apps',
    growth: 'All HR, OKR & Approval Modules',
    enterprise: 'Full + Custom Workflows',
  },
  {
    feature: 'Pillars 04 & 05: O2C/P2P Deposits, FEFO WMS, POS & TT200 Accounting',
    starter: 'POS, Stock & Cashbook',
    growth: 'Full Closed-Loop + Decree 123',
    enterprise: 'Full + Multi-Entity',
  },
  {
    feature: 'Pillar 06: Service, Warranty & 10 Public Self-Service Portals',
    starter: '4 Core Portals',
    growth: 'All 10 Portals + Service',
    enterprise: 'Full + Custom Domain',
  },
  {
    feature: 'Pillar 07: ERP 360° Control, What-If, Direct Links & Guardrails',
    starter: 'Basic Controls',
    growth: '360° Control + Direct Links',
    enterprise: 'Full ERP + MRP/QC + Guardrails',
  },
];

export const CASE_STUDIES_EN = [
  {
    metric: 'Saved 24M VND/mo',
    metricNote: 'Closed monthly books in 1 day instead of 5 after unifying O2C, P2P & WMS',
    segment: 'SPECIALTY COFFEE ROASTERY & WHOLESALE · HO CHI MINH CITY',
    summary:
      'Before NEXO, customer deposits, partial FEFO shipments, and supplier prepayments lived in four spreadsheets. Now every warehouse dispatch automatically verifies stock, posts actual-shipped revenue and COGS, and nets deposits directly into AR 131 with zero manual reconciliation.',
    person: 'Le Hoang Tuan',
    role: 'Operations Director · Nam Viet Coffee & Distribution',
  },
  {
    metric: '+42% repeat orders',
    metricNote: '94% weekly GPS route coverage across 18 field sales reps in 90 days',
    segment: 'FMCG & COSMETICS DISTRIBUTION · HANOI',
    summary:
      'Each department logs into its own focused dashboard — Sales sees pipelines and dealer limits, Warehouse scans FEFO lots, and our CEO clicks straight from any alert into the exact SO, PO, or employee org chart profile in one tap.',
    person: 'Nguyen Minh Khang',
    role: 'Commercial Director · An Phat Trading Group',
  },
  {
    metric: '-68% stocktake variance',
    metricNote: 'Unified 6 retail POS counters, central warehouse & TT200 accounting',
    segment: 'RETAIL CHAIN & F&B · DA NANG',
    summary:
      'We imported 1,200 SKUs from Excel in minutes, connected store POS counters to central FEFO batches, and gave accountants real-time 3-way match on every purchase receipt. Shift closing and Decree 123 VAT invoicing now finish before stores lock up.',
    person: 'Tran Thu Ha',
    role: 'Finance Director · Thao Moc Retail & F&B Chain',
  },
];

export const FAQ_ITEMS_EN = [
  {
    q: 'How does NEXO handle deposits, partial shipments, and actual-quantity accounting?',
    a: 'Customers or suppliers can pay deposits (30%, 50%, or 100%) before or after delivery. NEXO verifies physical stock and FEFO expiry before dispatch, posts revenue (511/3331), COGS (632/156), or purchase inventory (156/1331) strictly on actual shipped or received quantities, splits remaining items into backorders, and automatically nets prior deposits against AR 131 or AP 331.',
  },
  {
    q: 'Does each employee get a tailored dashboard based on their role?',
    a: 'Yes. NEXO provides dedicated role dashboards (General Director, Sales, Purchasing, Warehouse, Accounting, HR, and Admin). The General Director has full visibility across every module, while staff only see their authorized workflows plus shared company tools like Leave, Discussions, Events, LMS, Wiki, E-Sign, and Approvals.',
  },
  {
    q: 'Can we open orders, receivables, warehouse slips, and HR profiles directly from links?',
    a: 'Yes. Every order code (SO/PO), AR 131/AP 331 reference, warehouse transfer, and employee name is a direct interactive link governed by role permissions. Clicking an employee name opens their HR profile and reporting line on the interactive Org Chart.',
  },
  {
    q: 'How fast can we import our existing Excel catalog and go live?',
    a: 'Built-in Excel import validates SKU codes, barcodes, multi-UOM conversions, cost/sale pricing, and opening stock in seconds. Teams under 25 users typically go live in 3 to 5 days; multi-branch companies complete full rollout in 14 days.',
  },
  {
    q: 'Can store counters and field reps keep working when internet drops?',
    a: 'Yes. NEXO installs as a lightweight mobile & desktop PWA with offline caching so cashiers and field sales reps keep scanning barcodes and logging orders seamlessly, syncing automatically once reconnected.',
  },
  {
    q: 'Are the VinaOffice digital suite and NétViệt Vietnamese IME built into NEXO ERP?',
    a: 'Yes. VinaOffice is natively embedded inside NEXO ERP so teams can draft Word documents, build Excel spreadsheets, present slides, process PDFs/local Vietnamese OCR, and e-sign with SHA-256 directly in the browser — with two-way sync to HR profiles, accounting journals, and contracts. The pure-client NétViệt IME (Telex/VNI/VIQR, spellcheck, office macros, and encoding converter) is included at no extra cost.',
  },
  {
    q: 'How are permissions and financial records protected across branches?',
    a: 'Granular role and branch access controls restrict cost prices, approvals, and ledgers by permission. Every approval, inventory adjustment, and accounting entry is written to an immutable audit log with daily encrypted backups.',
  },
];

export function formatLandingVnd(amount: number, lang: Language): string {
  if (lang === 'en') {
    return `${Math.round(amount).toLocaleString('en-US')} VND`;
  }
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}
