// มือถือของลูก — ส่วนที่ไม่แตะฐานข้อมูล: เวลา/วันตามเขตเวลาบ้าน, ค่าคงที่, และตรวจ/แปลงข้อมูลที่เครื่องส่งมา
// (กติกา รายงาน แอป ช่วงเปิดจอ แบต สิทธิ์ ตำแหน่ง) · ทดสอบแยกได้ ไม่ต้องมี express หรือ SQLite
import crypto from 'node:crypto';
import { bad } from './validate.js';
export const TZ = 'Asia/Bangkok';
export const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
export const today = () => dayFmt.format(new Date());
export const yesterday = () => dayFmt.format(new Date(Date.now() - 86_400_000));

export const PAIR_TTL_MS = 10 * 60 * 1000;
// QR ตอนตั้งเครื่องใหม่: ต้องต่อ Wi‑Fi ดาวน์โหลดแอป และผ่านหน้าตั้งค่าหลายหน้าก่อนถึงขั้นจับคู่ — ให้เวลานานกว่า
export const PAIR_QR_TTL_MS = 30 * 60 * 1000;
export const TIME_REQUEST_MINUTES = [15, 30, 60];
export const LOCK_REASONS = ['manual', 'bedtime', 'limit', 'tamper'];
export const MODES = ['owner', 'standard'];
export const PROTECTIONS = ['admin', 'accessibility', 'usage', 'notifications', 'location', 'battery', 'installer', 'autoTime'];
// สิทธิ์ที่ถ้าหายไปแปลว่าคุมเครื่องไม่ได้แล้ว → แจ้งผู้ปกครอง (แบบ Device Owner ระบบกันส่วนอื่นไว้ให้แล้ว รวมถึงบังคับเวลาอัตโนมัติ)
// autoTime (แอป 2.9+): ปิดเวลาอัตโนมัติแล้วเลื่อนวันที่ = ได้เวลาเล่นวันใหม่ / หนีเวลานอน
export const REQUIRED = { owner: ['usage'], standard: ['admin', 'accessibility', 'usage', 'autoTime'] };
export const PROTECTION_NAMES = { admin: 'ผู้ดูแลอุปกรณ์', accessibility: 'การช่วยเหลือพิเศษ', usage: 'สิทธิ์ดูการใช้งาน', autoTime: 'เวลาอัตโนมัติ' };
// แอปรุ่นนี้ขึ้นไปรับ PIN มือถือ (6–8 หลัก) ได้ · รุ่นเก่ามีแป้น 4 หลัก จึงยังได้ PIN เว็บ
export const PHONE_PIN_MIN_VERSION = '2.9';
// ให้เวลาเพิ่มจากบนเครื่อง (ใส่ PIN) ได้ไม่เกินเท่านี้ต่อวันต่อเด็ก — ผู้ปกครองเปลี่ยนได้ในหน้า "มือถือ"
export const DEFAULT_PHONE_GRANT_CAP = 180;
// เครื่องส่งสัญญาณทุกนาทีตอนเปิดใช้ และทุก ~20 นาทีตอนหลับ — เงียบเกินนี้แจ้งผู้ปกครอง
export const SILENT_MS = 60 * 60 * 1000;
export const SILENT_CHECK_MS = 5 * 60 * 1000;
// ไม่ได้ติดต่อเลยนานเกินนี้ = "หายไป" (ตอนเครื่องหลับยังส่งสัญญาณทุก ~20 นาที)
export const GAP_MS = 30 * 60 * 1000;
export const UPDATE_STATES = ['downloading', 'waiting', 'failed'];

// วันเรียน = จันทร์–ศุกร์ · เวลานอนแยกตาม "พรุ่งนี้เป็นวันเรียนไหม" (ตัดสินฝั่งเครื่อง)
export const DEFAULT_RULES = {
  enabled: true,
  limits: { school: 120, holiday: 180 },
  bedtime: { school: { start: '21:00', end: '06:30' }, holiday: { start: '22:00', end: '07:30' } },
  allowed: [],
};

export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
// ชื่อแอปที่รู้จัก เผื่อเครื่องยังไม่ได้ส่งรายชื่อแอปมา
export const KNOWN_APPS = { 'com.google.android.youtube': 'YouTube', 'com.android.chrome': 'Chrome' };
export const PKG = /^[A-Za-z][\w]*(\.[A-Za-z][\w]*)+$/;
export const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const nowIso = () => new Date().toISOString();
export const clockFmt = new Intl.DateTimeFormat('th-TH', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
export const isoOrNull = (v) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null);
export const intOrNull = (v) => (Number.isInteger(v) && v >= 0 ? v : null);

/** รุ่นแอป a ใหม่เท่าหรือกว่า b ไหม (เทียบทีละส่วน: 2.10 ใหม่กว่า 2.9) — ไม่รู้รุ่น = false */
export function versionAtLeast(a, b) {
  if (typeof a !== 'string' || !/^\d+(\.\d+)*$/.test(a)) return false;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0;
  }
  return true;
}

export function minutesText(ms) {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m} นาที`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} ชม. ${m % 60} นาที` : `${h} ชม.`;
}

/**
 * เครื่องกลับมาแล้ว — ดูจากรายงานก่อนหน้ากับรายงานนี้ (แอป 2.7+ ส่ง bootCount/pid มา):
 * นับการเปิดเครื่องเปลี่ยน = รีสตาร์ท/ปิดเครื่อง (แบตล่าสุด ≤ 5% = แบตหมด) · เลขโปรเซสแอปเปลี่ยน = แอปถูกปิด
 * ไม่เปลี่ยนทั้งคู่แต่หายไปนาน = แอปทำงานอยู่ตลอด แค่ติดต่อไม่ได้ (ไม่มีเน็ต)
 * gapFrom = ติดต่อครั้งสุดท้ายก่อนหายไป (null = ไม่ได้หายไปนาน)
 */
export function classifyReturn(prev, report, gapFrom, silentMs = SILENT_MS) {
  if (!prev?.at || report.bootCount == null) return null;
  const silentFrom = gapFrom ?? prev.at;
  const away = Date.parse(report.at) - Date.parse(silentFrom);
  const rebooted = prev.bootCount != null && prev.bootCount !== report.bootCount;
  const appRestarted = prev.pid != null && report.pid != null && prev.pid !== report.pid && prev.version === report.version;
  let kind = null;
  if (rebooted) kind = prev.battery && prev.battery.level <= 5 && !prev.battery.charging ? 'battery' : 'restart';
  else if (appRestarted && away >= 10 * 60_000) kind = 'app';
  else if (gapFrom && away >= silentMs) kind = 'offline';
  if (!kind) return null;
  return {
    kind,
    silentFrom,
    backAt: report.at,
    bootAt: report.bootAt,
    appStartAt: report.appStartAt,
    battery: prev.battery?.level ?? null,
  };
}

/** สาเหตุเป็นประโยคสั้นๆ (ใช้ทั้งแจ้งเตือนและหน้าเว็บ) */
export function returnSummary(e) {
  const at = (iso) => (iso ? clockFmt.format(new Date(iso)) : '?');
  const lateApp = e.appStartAt && e.bootAt && Date.parse(e.appStartAt) - Date.parse(e.bootAt) > 5 * 60_000;
  const app = lateApp ? ` แต่แอปเพิ่งเริ่มทำงาน ${at(e.appStartAt)} (เครื่องไม่เปิดแอปให้เอง — ตั้ง “เริ่มอัตโนมัติ”)` : '';
  switch (e.kind) {
    case 'battery':
      return `🪫 แบตหมด — เปิดเครื่องใหม่ ${at(e.bootAt)}${app}`;
    case 'restart':
      return `🔄 เครื่องปิดหรือรีสตาร์ท — เปิดเครื่องใหม่ ${at(e.bootAt)}${app}`;
    case 'app':
      return `⛔ แอปล็อคจอถูกปิด — กลับมาทำงาน ${at(e.appStartAt)}`;
    default:
      return '📶 ไม่มีเน็ต — แอปยังทำงานอยู่ตลอด';
  }
}

export function readUpdate(u) {
  if (!u || typeof u !== 'object' || !UPDATE_STATES.includes(u.state)) return null;
  return { state: u.state, version: String(u.version ?? '').slice(0, 20), message: String(u.message ?? '').slice(0, 200), at: isoOrNull(u.at) ?? nowIso() };
}

export function minutesOrNull(value, label) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 1440) throw bad(`${label}ต้องเป็นนาที 0–1440`);
  return n;
}

export function nightOrNull(value, label) {
  if (!value) return null;
  if (!HHMM.test(value.start ?? '') || !HHMM.test(value.end ?? '')) throw bad(`${label}ต้องเป็นเวลา HH:MM`);
  if (value.start === value.end) throw bad(`${label}เวลาเริ่มกับเวลาตื่นต้องไม่ตรงกัน`);
  return { start: value.start, end: value.end };
}

export function readRules(body) {
  const b = body ?? {};
  const allowed = Array.isArray(b.allowed) ? [...new Set(b.allowed.map(String))] : [];
  if (allowed.length > 100 || allowed.some((p) => p.length > 200 || !PKG.test(p))) throw bad('รายชื่อแอปไม่ถูกต้อง');
  return {
    enabled: b.enabled !== false,
    limits: {
      school: minutesOrNull(b.limits?.school, 'เวลาเล่นวันเรียน'),
      holiday: minutesOrNull(b.limits?.holiday, 'เวลาเล่นวันหยุด'),
    },
    bedtime: {
      school: nightOrNull(b.bedtime?.school, 'เวลานอนคืนก่อนวันเรียน'),
      holiday: nightOrNull(b.bedtime?.holiday, 'เวลานอนคืนก่อนวันหยุด'),
    },
    allowed,
  };
}

export const validApp = (a) => a && typeof a.pkg === 'string' && a.pkg.length <= 200 && PKG.test(a.pkg);
export const appLabel = (a) => String(a.label ?? a.pkg).trim().slice(0, 60) || a.pkg;

export function readApps(list) {
  if (!Array.isArray(list)) return null;
  return list.slice(0, 400).filter(validApp).map((a) => ({ pkg: a.pkg, label: appLabel(a) }));
}

/** ช่วงเปิดจอ [[เริ่ม, จบ], ...] (epoch ms) เรียงตามเวลา — ช่วงที่ซ้อนกันหรือห่างกันไม่ถึง 30 วิ รวมเป็นช่วงเดียว */
export function mergeSessions(list) {
  const out = [];
  for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1);
    if (last && a <= last[1] + 30_000) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export function readSessions(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const s of list.slice(0, 1000)) {
    const a = Math.round(Number(s?.[0]));
    const b = Math.round(Number(s?.[1]));
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) out.push([a, b]);
  }
  return mergeSessions(out);
}

/**
 * [{ day, apps: [{ pkg, label, sec }], sessions?, unlocks? }] — เวลาที่แต่ละแอปอยู่หน้าจอ
 * เครื่องคำนวณยอดทั้งวันใหม่จากบันทึกของระบบทุกครั้ง จึงเขียนทับได้เลย (แก้ตัวเลขย้อนหลังได้ด้วย)
 * แอป 2.5+ แนบช่วงที่เปิดจอ (sessions) และจำนวนครั้งที่ปลดล็อคจอ (unlocks) ของวันนั้นมาด้วย
 */
export function readAppUsage(list, days) {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, 2)
    // รับเฉพาะวันนี้กับเมื่อวานตามนาฬิกาเซิร์ฟเวอร์ — เครื่องที่ตั้งวันที่ผิดจะเขียนรายงานวันอื่นไม่ได้
    .filter((d) => d && DAY.test(d.day ?? '') && days.includes(d.day) && Array.isArray(d.apps))
    .map((d) => ({
      day: d.day,
      apps: d.apps
        .slice(0, 400)
        .filter(validApp)
        .map((a) => ({ pkg: a.pkg, label: appLabel(a), sec: Math.max(0, Math.min(86_400, Math.round(Number(a.sec) || 0))) })),
      sessions: readSessions(d.sessions),
      unlocks: Number.isInteger(d.unlocks) && d.unlocks >= 0 ? Math.min(d.unlocks, 10_000) : 0,
    }));
}

/** แบตเตอรี่ตอนส่งรายงาน (แอป 2.5+) — ใช้แยก "แบตหมด" กับ "แอปถูกปิด" ตอนเครื่องเงียบไป */
export function readBattery(b) {
  const level = Math.round(Number(b?.level));
  if (!b || typeof b !== 'object' || !Number.isFinite(level) || level < 0 || level > 100) return null;
  return { level, charging: b.charging === true };
}

/** ข้อความแจ้งผู้ปกครองตอนเครื่องเงียบ — ดูจากแบตในรายงานสุดท้ายก่อนหายไป */
export function silentHint(report) {
  const bat = report?.battery;
  if (!bat) return 'อาจปิดเครื่อง แบตหมด ไม่มีเน็ต หรือแอปล็อคจอถูกปิด';
  if (bat.level <= 5 && !bat.charging) return `แบตล่าสุด ${bat.level}% — น่าจะแบตหมด`;
  return `แบตล่าสุด ${bat.level}% — แอปล็อคจออาจถูกปิด เครื่องรีสตาร์ท หรือไม่มีเน็ต ลองเปิดแอปล็อคจอบนเครื่องลูก`;
}

export function readProtections(p) {
  if (!p || typeof p !== 'object') return null;
  // autoTime มีเฉพาะแอป 2.9+ — รุ่นเก่าไม่ส่งมา ก็ไม่ใส่ (หน้าเว็บจะได้ไม่ขึ้นว่าปิดอยู่)
  return Object.fromEntries(PROTECTIONS.filter((k) => k !== 'autoTime' || typeof p[k] === 'boolean').map((k) => [k, p[k] === true]));
}

/** สิทธิ์ที่จำเป็นที่เพิ่งหายไปในรายงานนี้ (เคยมีในรายงานก่อน) — แจ้งครั้งเดียวต่อการหาย */
export function lostProtections(prev, report) {
  if (!report.mode || !report.protections || !prev?.protections) return [];
  return REQUIRED[report.mode].filter((k) => prev.protections[k] && report.protections[k] === false);
}

export function readLocation(b) {
  const lat = Number(b.lat);
  const lng = Number(b.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw bad('ตำแหน่งไม่ถูกต้อง');
  const accuracy = Number(b.accuracy);
  const at = Date.parse(b.at ?? '');
  return {
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
    at: Number.isFinite(at) ? new Date(at).toISOString() : nowIso(),
  };
}
