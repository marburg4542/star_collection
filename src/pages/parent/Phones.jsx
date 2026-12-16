// มือถือของลูก: ดูเวลาที่ใช้วันนี้, ล็อค/ปลดล็อค, ให้เวลาเพิ่ม, ปิดกติกาชั่วคราว, ตั้งกติกา, จับคู่เครื่องใหม่
// แอปบนมือถือลูก (ล็อคจอ) เป็นคนบังคับใช้ — หน้านี้แค่ส่งคำสั่งและแสดงสิ่งที่เครื่องรายงานมา
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api.js';
import { useStore } from '../../lib/store.jsx';
import { ago, dayLabel, duration, minutesUntil, timeOf, todayType } from '../../lib/format.js';
import { Avatar, Empty, Sheet, Spinner } from '../../components/ui.jsx';
import { Confirm } from '../../components/Feedback.jsx';
import { GRANT_CHOICES, LOCK, MODE, PROTECTION_NAMES, REQUIRED, SILENT_MS, batteryText, olderVersion, useAction } from './phones/shared.js';
import { ReportSheet } from './phones/ReportSheet.jsx';
import { WebBlockSheet } from './phones/WebBlockSheet.jsx';
import { AppBlockSheet, RulesSheet } from './phones/RulesSheets.jsx';
import { AddPhoneSheet } from './phones/AddPhoneSheet.jsx';
import { PhoneSecurityCard } from './phones/PhoneSecurity.jsx';

// แผนที่ใช้ Leaflet (~150 KB) — โหลดเฉพาะตอนกดเปิด
const FamilyMap = lazy(() => import('./FamilyMap.jsx'));

export default function Phones() {
  const { data, changeTick, kidById } = useStore();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [appLatest, setAppLatest] = useState(null); // รุ่นล่าสุดของแอปล็อคจอที่ให้ดาวน์โหลดจากเว็บนี้
  const [mapOpen, setMapOpen] = useState(false);
  const [webOpen, setWebOpen] = useState(false);

  useEffect(() => {
    fetch('/kidlock/info.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((app) => setAppLatest(app?.version ?? null))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    try {
      setInfo(await api.get('/api/parent/phones'));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  // SSE บอกเมื่อเครื่องต่อ/หลุด/เปลี่ยนสถานะ · เวลาที่ใช้ขยับทุกนาทีจึงโหลดซ้ำทุก 30 วิ ระหว่างเปิดหน้านี้
  useEffect(() => {
    load();
  }, [load, changeTick]);
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 30_000);
    return () => clearInterval(t);
  }, [load]);

  if (!info) return error ? <p className="py-10 text-center text-mute">{error}</p> : <Spinner />;

  const byKid = data.kids.map((k) => ({ kid: k, phones: info.phones.filter((p) => p.kidId === k.id) })).filter((g) => g.phones.length);
  const requests = info.timeRequests.filter((r) => r.status === 'pending');
  const appRequests = info.appRequests ?? [];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="text-lg font-bold">มือถือของลูก</h2>
        <button className="btn btn-soft min-h-10 px-4 text-sm" onClick={() => setAdding(true)} disabled={!data.kids.length}>
          + เพิ่มมือถือ
        </button>
      </div>

      {info.phones.some((p) => !p.releasing) && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button className="btn btn-soft whitespace-nowrap px-2 text-sm" onClick={() => setMapOpen(true)}>
            🗺️ ดูทุกคนบนแผนที่
          </button>
          <button className="btn btn-soft whitespace-nowrap px-2 text-sm" onClick={() => setWebOpen(true)}>
            🌐 บล็อคเว็บ/คำค้น
          </button>
        </div>
      )}
      {info.phones.length > 0 && <PhoneSecurityCard info={info} onChanged={load} />}
      <WebBlockSheet open={webOpen} onClose={() => setWebOpen(false)} />
      {mapOpen && (
        <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-paper"><Spinner /></div>}>
          <FamilyMap phones={info.phones} kids={data.kids} onClose={() => setMapOpen(false)} />
        </Suspense>
      )}

      {requests.length + appRequests.length > 0 && (
        <ul className="mb-5 space-y-3">
          {requests.map((r) => (
            <TimeRequestCard key={r.id} request={r} kid={kidById(r.kidId)} onDone={load} />
          ))}
          {appRequests.map((r) => (
            <AppRequestCard key={`app-${r.id}`} request={r} kid={kidById(r.kidId)} onDone={load} />
          ))}
        </ul>
      )}

      {byKid.length === 0 ? (
        <div className="card rounded-2xl">
          <Empty emoji="📱" title="ยังไม่มีมือถือที่จับคู่">
            กด “เพิ่มมือถือ” แล้วทำตามขั้นตอน: ดาวน์โหลดแอป “ล็อคจอ” ลงมือถือลูก เปิดสิทธิ์ตามที่แอปขอ แล้วใส่รหัสจับคู่
          </Empty>
        </div>
      ) : (
        <div className="space-y-4">
          {byKid.map(({ kid, phones }) => (
            <KidCard key={kid.id} kid={kid} phones={phones} info={info.kids[kid.id]} today={info.today} appLatest={appLatest} onChanged={load} />
          ))}
        </div>
      )}

      <AddPhoneSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

// ---------- PIN มือถือ + เพดานเวลาที่ให้จากบนเครื่อง ----------

function TimeRequestCard({ request, kid, onDone }) {
  const [busy, setBusy] = useState(false);
  async function decide(action) {
    setBusy(true);
    try {
      await api.post(`/api/parent/time-requests/${request.id}/${action}`);
      toast.success(action === 'approve' ? `ให้${kid?.name ?? ''}เล่นเพิ่ม ${request.minutes} นาทีแล้ว` : 'แจ้งเครื่องลูกแล้ว');
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="card animate-rise rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <Avatar kid={kid} size={44} />
        <div className="min-w-0 flex-1">
          <p className="font-bold">
            {kid?.name} ขอเวลาเล่นเพิ่ม {request.minutes} นาที
          </p>
          <p className="text-[13px] text-mute">
            {dayLabel(request.createdAt)} {timeOf(request.createdAt)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn btn-soft flex-1" onClick={() => decide('reject')} disabled={busy}>
          ✗ ไม่อนุมัติ
        </button>
        <button className="btn btn-primary flex-[1.4]" onClick={() => decide('approve')} disabled={busy}>
          ✓ ให้เล่นเพิ่ม
        </button>
      </div>
    </li>
  );
}

// ---------- คำขอใช้แอปที่บล็อค ----------

function AppRequestCard({ request, kid, onDone }) {
  const [busy, setBusy] = useState(false);
  async function decide(action) {
    setBusy(true);
    try {
      await api.post(`/api/parent/app-requests/${request.id}/${action}`);
      toast.success(action === 'approve' ? `ให้${kid?.name ?? ''}ใช้ ${request.label} ${request.minutes} นาทีแล้ว` : 'แจ้งเครื่องลูกแล้ว');
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="card animate-rise rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <Avatar kid={kid} size={44} />
        <div className="min-w-0 flex-1">
          <p className="font-bold">
            {kid?.name} ขอใช้ {request.label} {request.minutes} นาที
          </p>
          <p className="text-[13px] text-mute">
            🚫 แอปนี้ถูกบล็อคอยู่ · {dayLabel(request.createdAt)} {timeOf(request.createdAt)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn btn-soft flex-1 whitespace-nowrap" onClick={() => decide('reject')} disabled={busy}>
          ✗ ไม่ให้
        </button>
        <button className="btn btn-primary flex-[1.6] whitespace-nowrap" onClick={() => decide('approve')} disabled={busy}>
          ✓ ให้ใช้ {request.minutes} นาที
        </button>
      </div>
    </li>
  );
}

// ---------- การ์ดของเด็กแต่ละคน ----------

function KidCard({ kid, phones, info, today, appLatest, onChanged }) {
  const [sheet, setSheet] = useState(null); // 'grant' | 'pause' | 'rules' | { phone }
  const rules = info.rules;
  const limit = rules.enabled ? rules.limits[todayType()] : null;
  const allowance = limit === null ? null : limit * 60 + info.grantMinutes * 60;
  const paused = info.pausedUntil && Date.parse(info.pausedUntil) > Date.now();
  const pct = allowance ? Math.min(100, (info.usedSec / allowance) * 100) : 0;

  return (
    <section className="card rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <Avatar kid={kid} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{kid.name}</p>
          <p className="text-[13px] text-mute">
            {!rules.enabled ? 'ปิดกติกาเวลาอยู่' : paused ? `⏸️ ปิดกติกาถึง ${timeOf(info.pausedUntil)}` : limit === null ? 'วันนี้ไม่จำกัดเวลา' : `วันนี้ได้ ${duration(allowance)}`}
            {info.grantMinutes > 0 && ` (มีเวลาพิเศษ +${duration(info.grantMinutes * 60)})`}
          </p>
        </div>
      </div>

      <div className="mt-3 rounded-2xl bg-sunken px-3 py-2.5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-mute">ใช้ไปวันนี้</span>
          <span className="font-bold tabular">
            {duration(info.usedSec)}
            {allowance !== null && <span className="font-normal text-mute"> / {duration(allowance)}</span>}
          </span>
        </div>
        {allowance !== null && (
          <div className="mt-2 h-2.5 overflow-hidden rounded-full border-2 border-line bg-card">
            <div className={`h-full ${pct >= 100 ? 'bg-bad' : 'bg-purple-500'}`} style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>

      <ul className="mt-3 divide-y divide-hair">
        {phones.map((p) => (
          <PhoneRow key={p.id} phone={p} today={today} appLatest={appLatest} onMenu={() => setSheet({ phone: p })} onChanged={onChanged} />
        ))}
      </ul>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn btn-soft min-h-11 whitespace-nowrap px-2 text-sm" onClick={() => setSheet('grant')}>
          ⏱️ เพิ่มเวลา
        </button>
        <button className="btn btn-soft min-h-11 whitespace-nowrap px-2 text-sm" onClick={() => setSheet('pause')}>
          {paused ? '▶️ เปิดกติกา' : '⏸️ พักกติกา'}
        </button>
        <button className="btn btn-soft min-h-11 whitespace-nowrap px-2 text-sm" onClick={() => setSheet('report')}>
          📊 รายงานแอป
        </button>
        <button className="btn btn-soft min-h-11 whitespace-nowrap px-2 text-sm" onClick={() => setSheet('rules')}>
          ⚙️ กติกา
        </button>
        <button className="btn btn-soft col-span-2 min-h-11 whitespace-nowrap px-2 text-sm" onClick={() => setSheet('apps')}>
          🚫 บล็อคแอป
          {info.blockedApps?.length > 0 && <span className="text-mute"> · บล็อคอยู่ {info.blockedApps.length} แอป</span>}
          {info.appPasses?.length > 0 && <span className="text-purple-600"> · ปลดชั่วคราว {info.appPasses.length}</span>}
        </button>
      </div>

      <ReportSheet open={sheet === 'report'} kid={kid} rules={rules} onClose={() => setSheet(null)} />
      <GrantSheet open={sheet === 'grant'} kid={kid} info={info} limit={limit} onClose={() => setSheet(null)} onDone={onChanged} />
      <PauseSheet open={sheet === 'pause'} kid={kid} paused={paused} onClose={() => setSheet(null)} onDone={onChanged} />
      <RulesSheet open={sheet === 'rules'} kid={kid} info={info} onClose={() => setSheet(null)} onDone={onChanged} />
      <AppBlockSheet open={sheet === 'apps'} kid={kid} info={info} phones={phones} onClose={() => setSheet(null)} onDone={onChanged} />
      <PhoneMenu phone={sheet?.phone ?? null} onClose={() => setSheet(null)} onDone={onChanged} />
    </section>
  );
}

function PhoneRow({ phone, today, appLatest, onMenu, onChanged }) {
  const [busy, setBusy] = useState(false);
  const report = phone.report?.day === today ? phone.report : null;
  const lock = report?.lock ? LOCK[report.lock] : null;
  // โหมด สิทธิ์ และรุ่นแอป ใช้รายงานล่าสุดเสมอ (แม้เป็นของเมื่อวาน) · แอปรุ่นเก่าไม่ได้ส่งมา
  const latest = phone.report;
  const lost = latest?.mode && latest.protections ? REQUIRED[latest.mode].filter((k) => latest.protections[k] === false) : [];
  // แอปในเครื่องไม่อัปเดตเอง — ต้องติดตั้งไฟล์รุ่นใหม่ทับบนเครื่องลูก
  const outdated = !phone.releasing && latest?.version && appLatest && olderVersion(latest.version, appLatest);
  const silent = !phone.online && !phone.releasing && phone.lastSeenAt && Date.now() - Date.parse(phone.lastSeenAt) > SILENT_MS;
  // ยังจำกัดแบตเตอรี่อยู่ → มือถือบางยี่ห้อปิดแอปเองตอนเครื่องว่าง/รีสตาร์ท แล้วไม่มีอะไรล็อค (เจอกับ OPPO ของจริง)
  const batteryLimited = !phone.releasing && latest?.protections && !latest.protections.battery;
  const bat = latest?.battery; // แบตตอนส่งรายงานล่าสุด (เครื่องออฟไลน์ = ค่าก่อนหายไป)
  const back = !silent && phone.lastReturn; // กลับมาหลังเงียบไป (24 ชม.ล่าสุด)
  // แอป 2.7+ อัปเดตตัวเองได้: ผู้ปกครองกดจากเว็บ แล้วกด "อัปเดต" ที่หน้าต่างบนเครื่องลูก
  const selfUpdate = outdated && !olderVersion(latest.version, '2.7');
  const [updating, setUpdating] = useState(false);

  async function requestUpdate() {
    setUpdating(true);
    try {
      const { online } = await api.post(`/api/parent/phones/${phone.id}/update`);
      toast.success(online ? 'สั่งแล้ว — กด “อัปเดต” ที่หน้าต่างบนเครื่องลูก' : 'สั่งแล้ว — เครื่องจะเริ่มอัปเดตเมื่อต่อเน็ต');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdating(false);
    }
  }

  async function toggleLock() {
    setBusy(true);
    try {
      const { online } = await api.post(`/api/parent/phones/${phone.id}/lock`, { locked: !phone.locked });
      toast.success(phone.locked ? 'ปลดล็อคแล้ว' : online ? 'ล็อคเครื่องแล้ว' : 'สั่งล็อคแล้ว — เครื่องจะล็อคเมื่อต่อเน็ต');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="py-2.5">
      <div className="flex items-center gap-2">
        <span className="text-2xl" aria-hidden="true">
          📱
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{phone.name}</p>
          <p className="text-[13px] text-mute">
            {phone.releasing ? (
              <span className="text-bad">กำลังยกเลิกการควบคุม รอเครื่องต่อเน็ต</span>
            ) : phone.online ? (
              <span className="font-semibold text-good">● ออนไลน์</span>
            ) : (
              <span className={silent ? 'font-semibold text-bad' : undefined}>
                {silent && '📵 '}ออฟไลน์ · ล่าสุด {phone.lastSeenAt ? `${dayLabel(phone.lastSeenAt)} ${timeOf(phone.lastSeenAt)}` : '-'}
              </span>
            )}
            {latest?.mode && ` · ${MODE[latest.mode]}`}
            {latest?.version && ` · แอป ${latest.version}`}
            {bat && !phone.releasing && ` · ${batteryText(bat)}`}
            {lock && ` · ${lock.icon} ${lock.text}`}
          </p>
        </div>
        <button className={`btn min-h-10 shrink-0 px-3 text-sm ${phone.locked ? 'btn-primary' : 'btn-soft'}`} onClick={toggleLock} disabled={busy || phone.releasing}>
          {phone.locked ? '🔓 ปลดล็อค' : '🔒 ล็อคเลย'}
        </button>
        <button onClick={onMenu} className="grid size-10 shrink-0 place-items-center rounded-full text-xl text-mute" aria-label={`ตัวเลือกของ ${phone.name}`}>
          ⋯
        </button>
      </div>
      {back && (
        <p className="mt-1.5 rounded-xl bg-sunken px-3 py-2 text-[13px]">
          <span className="font-semibold">
            ↩️ กลับมา {ago(back.backAt)} หลังเงียบไป {duration((Date.parse(back.backAt) - Date.parse(back.silentFrom)) / 1000)}
          </span>
          <span className="text-mute"> — {back.summary}</span>
        </p>
      )}
      {silent && bat && (
        <p className="mt-1.5 rounded-xl bg-sunken px-3 py-2 text-[13px]">
          {bat.level <= 5 && !bat.charging ? (
            <>
              <span className="font-semibold">🪫 น่าจะแบตหมด</span>
              <span className="text-mute"> — แบตเหลือ {bat.level}% ตอนส่งรายงานล่าสุด ชาร์จแล้วเปิดเครื่อง และเปิดแอปล็อคจอดูว่าทำงานอยู่</span>
            </>
          ) : (
            <>
              <span className="font-semibold text-bad">📵 แบตยังเหลือ {bat.level}% แต่เครื่องเงียบไป</span>
              <span className="text-mute"> — แอปล็อคจอน่าจะถูกปิด เครื่องรีสตาร์ท หรือไม่มีเน็ต · เปิดแอปล็อคจอบนเครื่องลูก</span>
            </>
          )}
        </p>
      )}
      {lost.length > 0 && (
        <p className="mt-1.5 rounded-xl bg-sunken px-3 py-2 text-[13px]">
          <span className="font-semibold text-bad">⚠️ ถูกปิด: {lost.map((k) => PROTECTION_NAMES[k]).join(', ')}</span>
          <span className="text-mute"> — ใส่ PIN บนเครื่อง → “ผู้ปกครอง” แล้วกดปุ่มเปิดคืน</span>
        </p>
      )}
      {batteryLimited && (
        <div className="mt-1.5 rounded-xl bg-sunken px-3 py-2 text-[13px]">
          <p className="font-semibold">
            🔋 แอปล็อคจอยังถูกจำกัดแบตเตอรี่ — เครื่องอาจปิดแอปเองตอนว่างหรือรีสตาร์ท แล้วจะไม่ล็อคเลย (เจอบ่อยใน OPPO, realme, Xiaomi, vivo)
          </p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-mute">
            {latest.mode === 'standard' && (
              <li>
                เปิดแอปล็อคจอ → ใส่ PIN (ถ้ายังไม่ขึ้นแป้น กด 🔒 ผู้ปกครองก่อน) → <b className="text-ink">“เปิดหน้าตั้งค่าเครื่อง (ปลดการกัน 10 นาที)”</b>
              </li>
            )}
            <li>ตั้งค่า → แอป → แอปล็อคจอ → แบตเตอรี่ → เลือก “ไม่จำกัด”</li>
            <li>OPPO / realme: เปิด “อนุญาตให้ทำงานในเบื้องหลัง” และ “เริ่มอัตโนมัติ” ด้วย แล้วล็อคการ์ดแอปล็อคจอไว้ในหน้าแอปล่าสุด กัน “ล้างทั้งหมด”</li>
            {latest.mode === 'standard' && <li>กลับมาที่แอปล็อคจอ → “▶️ เปิดกติกากลับ”</li>}
          </ol>
        </div>
      )}
      {selfUpdate && (
        <div className="mt-1.5 rounded-xl bg-sunken px-3 py-2 text-[13px]">
          <p className="font-semibold">
            ⬆️ แอปล็อคจอยังเป็นรุ่น {latest.version} (มีรุ่น {appLatest} แล้ว)
          </p>
          <UpdateStatus phone={phone} latest={latest} />
          <button className="btn btn-soft mt-2 min-h-10 w-full text-sm" onClick={requestUpdate} disabled={updating || phone.releasing}>
            ⬆️ อัปเดตเป็นรุ่น {appLatest} ตอนนี้
          </button>
          {latest.protections && !latest.protections.installer && (
            <p className="mt-1.5 text-mute">
              ครั้งแรกต้องอนุญาตให้แอปอัปเดตตัวเอง: เปิดแอปล็อคจอบนเครื่องลูก → ใส่ PIN → “อัปเดตแอปเองได้” → เปิด
            </p>
          )}
        </div>
      )}
      {outdated && !selfUpdate && (
        <div className="mt-1.5 rounded-xl bg-sunken px-3 py-2 text-[13px]">
          <p className="font-semibold">
            ⬆️ แอปล็อคจอยังเป็นรุ่น {latest.version} (มีรุ่น {appLatest} แล้ว) — อัปเดตบนมือถือลูก:
          </p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-mute">
            {/* แบบปกติ แอปกันหน้าติดตั้งที่มีชื่อ “ล็อคจอ” (กันถอนแอป) — ต้องปลดก่อน ไม่งั้นขึ้น “หน้านี้ต้องให้ผู้ปกครองใส่ PIN…” */}
            {latest.mode === 'standard' && (
              <li>
                เปิดแอปล็อคจอ → ใส่ PIN (ถ้ายังไม่ขึ้นแป้น กด 🔒 ผู้ปกครองก่อน) → กด <b className="text-ink">“ปลดการกัน 10 นาที”</b> แล้วทำข้อต่อไปให้เสร็จใน 10 นาที
              </li>
            )}
            <li>ปิด Play Protect ชั่วคราว (Play Store → รูปโปรไฟล์ → Play Protect → ⚙️)</li>
            <li>ดาวน์โหลดจาก “+ เพิ่มมือถือ → 📲 ติดตั้งจากเว็บ” แล้วติดตั้งทับ ไม่ต้องจับคู่ใหม่</li>
            <li>เปิด Play Protect คืน</li>
          </ol>
        </div>
      )}
      <LocationLine phone={phone} onChanged={onChanged} />
    </li>
  );
}

/** ความคืบหน้าการอัปเดตที่เครื่องรายงานมา (แอป 2.7+) */
function UpdateStatus({ phone, latest }) {
  const u = latest.update;
  // สั่งไปแล้ว แต่เครื่องยังไม่ได้รายงานอะไรหลังจากนั้น (รายงานหลังสั่ง 1 นาทีแล้ว = เครื่องรับคำสั่งไปแล้ว)
  const asked =
    phone.updateRequestedAt &&
    Date.now() - Date.parse(phone.updateRequestedAt) < 10 * 60_000 &&
    !(latest.at && Date.parse(latest.at) > Date.parse(phone.updateRequestedAt) + 60_000);
  if (u && Date.now() - Date.parse(u.at) < 30 * 60_000) {
    if (u.state === 'downloading') return <p className="mt-1 text-mute">⏳ กำลังดาวน์โหลดรุ่นใหม่…</p>;
    if (u.state === 'waiting') return <p className="mt-1 font-semibold text-purple-700">👆 รอกด “อัปเดต” ที่หน้าต่างบนเครื่องลูก</p>;
    if (u.state === 'failed') return <p className="mt-1 font-semibold text-bad">⚠️ อัปเดตไม่สำเร็จ: {u.message || 'ลองใหม่อีกครั้ง'}</p>;
  }
  if (asked) return <p className="mt-1 text-mute">⏳ สั่งแล้ว รอเครื่องรับคำสั่ง (เครื่องต้องต่อเน็ต)</p>;
  return <p className="mt-1 text-mute">กดปุ่มนี้ แล้วกด “อัปเดต” ที่หน้าต่างที่ขึ้นบนเครื่องลูก — ไม่ต้องดาวน์โหลดเองหรือจับคู่ใหม่</p>;
}

/** ตำแหน่งล่าสุดของเครื่อง + ขอตำแหน่งตอนนี้ + เปิดใน Google Maps */
function LocationLine({ phone, onChanged }) {
  const [asking, setAsking] = useState(false);
  const loc = phone.location;
  const status = phone.report?.location;
  // ขอไปแล้วแต่ตำแหน่งใหม่ยังไม่มา (รอไม่เกิน 2 นาที)
  const waiting =
    phone.locateRequestedAt &&
    Date.now() - Date.parse(phone.locateRequestedAt) < 120_000 &&
    (!loc || Date.parse(loc.at) < Date.parse(phone.locateRequestedAt) - 60_000);

  async function locate() {
    setAsking(true);
    try {
      const { online } = await api.post(`/api/parent/phones/${phone.id}/locate`);
      if (!online) toast('เครื่องออฟไลน์อยู่ จะส่งตำแหน่งเมื่อต่อเน็ต', { icon: '📍' });
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAsking(false);
    }
  }

  const note =
    status === 'no-permission'
      ? 'ยังไม่ได้ให้สิทธิ์ตำแหน่ง (ใส่ PIN บนเครื่อง → ให้สิทธิ์ตำแหน่ง)'
      : status === 'off'
        ? 'ตำแหน่ง (GPS) ของเครื่องปิดอยู่'
        : null;

  return (
    <div className="mt-1.5 pl-9 text-[13px]">
      <p className="text-mute">
        📍 ตำแหน่ง{' '}
        {waiting ? 'กำลังขอ…' : loc ? `${ago(loc.at)}${loc.accuracy ? ` · แม่นยำ ±${loc.accuracy} ม.` : ''}` : 'ยังไม่มี'}
      </p>
      {note && <p className="text-bad">{note}</p>}
      <div className="mt-1.5 flex flex-wrap gap-2">
        {loc && (
          <a
            className="btn btn-soft min-h-9 px-3 text-[13px]"
            href={`https://www.google.com/maps/search/?api=1&query=${loc.lat},${loc.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            🗺️ แผนที่
          </a>
        )}
        <button className="btn btn-soft min-h-9 px-3 text-[13px]" onClick={locate} disabled={asking || waiting || phone.releasing} aria-label="ขอตำแหน่งตอนนี้">
          🔄 ขอตำแหน่ง
        </button>
      </div>
    </div>
  );
}

// ---------- หน้าต่างคำสั่ง ----------

function GrantSheet({ open, kid, info, limit, onClose, onDone }) {
  const [busy, run] = useAction(onDone, onClose);
  const [confirmReset, setConfirmReset] = useState(false);
  const grant = (minutes, message) => run(() => api.post(`/api/parent/kids/${kid.id}/screen-grants`, { minutes }), message);
  // รีเซ็ต = เริ่มนับใหม่เหมือนต้นวัน: ใช้ไปกลับเป็น 0 + ล้างเวลาพิเศษของวันนี้ · ยอดใช้ไปมาจากรายงานล่าสุดของเครื่อง อาจช้ากว่าบนเครื่องราวหนึ่งนาที
  const canReset = limit !== null && (info.usedSec > 0 || info.grantMinutes > 0);
  return (
    <>
      <Sheet open={open && !confirmReset} onClose={onClose} title={`ให้${kid.name}เล่นเพิ่มวันนี้`}>
        <p className="mb-3 text-mute">เพิ่มจากเวลาที่ได้ตามกติกา ใช้ได้ถึงเที่ยงคืน (เวลานอนยังล็อคตามปกติ)</p>
        <div className="grid grid-cols-2 gap-2 pb-3">
          {GRANT_CHOICES.map((m) => (
            <button key={m} className="btn btn-soft text-lg" disabled={busy} onClick={() => grant(m, `ให้${kid.name}เล่นเพิ่ม ${duration(m * 60)}แล้ว`)}>
              +{duration(m * 60)}
            </button>
          ))}
        </div>
        {canReset && (
          <div className="border-t border-hair pt-3 pb-3">
            <button className="btn btn-soft w-full" disabled={busy} onClick={() => setConfirmReset(true)}>
              🔄 รีเซ็ตเวลาวันนี้
            </button>
            <p className="mt-1.5 text-[13px] text-mute">เริ่มนับใหม่เหมือนต้นวัน — เช่น หลังทดสอบเครื่องหรือแก้กติกา</p>
          </div>
        )}
      </Sheet>
      <Confirm
        open={open && confirmReset}
        title={`รีเซ็ตเวลาวันนี้ของ${kid.name}?`}
        confirmLabel="รีเซ็ต"
        onClose={() => setConfirmReset(false)}
        onConfirm={async () => {
          await api.post(`/api/parent/kids/${kid.id}/screen-reset`);
          toast.success(`รีเซ็ตแล้ว ${kid.name}เล่นได้อีก ${duration(limit * 60)}`);
          onDone();
          onClose();
        }}
      >
        ใช้ไปวันนี้ {duration(info.usedSec)} จะกลับเป็น 0
        {info.grantMinutes > 0 && ` และเวลาพิเศษ +${duration(info.grantMinutes * 60)} ของวันนี้จะหายด้วย (ดาวที่แลกเวลาไปแล้วไม่คืน)`}
        {` — ${kid.name}จะเล่นได้อีก ${duration(limit * 60)} ตามกติกาวันนี้`}
      </Confirm>
    </>
  );
}

function PauseSheet({ open, kid, paused, onClose, onDone }) {
  const [busy, run] = useAction(onDone, onClose);
  const pause = (minutes, message) => run(() => api.post(`/api/parent/kids/${kid.id}/screen-pause`, { minutes }), message);
  const choices = [
    { label: '30 นาที', minutes: 30 },
    { label: '1 ชั่วโมง', minutes: 60 },
    { label: '2 ชั่วโมง', minutes: 120 },
    { label: 'ถึงพรุ่งนี้ 07:00', minutes: minutesUntil('07:00') },
  ];
  return (
    <Sheet open={open} onClose={onClose} title={paused ? 'เปิดกติกากลับ' : `พักกติกาของ${kid.name}`}>
      {paused ? (
        <div className="pb-3">
          <p className="mb-3 text-mute">กลับไปนับเวลาและล็อคตามกติกาทันที</p>
          <button className="btn btn-primary w-full" disabled={busy} onClick={() => pause(0, 'เปิดกติกากลับแล้ว')}>
            ▶️ เปิดกติกาตอนนี้
          </button>
        </div>
      ) : (
        <div className="pb-3">
          <p className="mb-3 text-mute">ไม่นับเวลาและไม่ล็อคตามกติกาชั่วคราว (เช่น ใช้ทำการบ้าน หรือเดินทาง) — ถ้าผู้ปกครองสั่งล็อคไว้ยังล็อคอยู่</p>
          <div className="grid grid-cols-2 gap-2">
            {choices.map((c) => (
              <button key={c.label} className="btn btn-soft" disabled={busy} onClick={() => pause(c.minutes, `พักกติกา ${c.label}`)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}

// ---------- รายงานการใช้แอป ----------

function PhoneMenu({ phone, onClose, onDone }) {
  const [view, setView] = useState('menu'); // menu | rename | release | remove
  const [name, setName] = useState('');
  const [busy, run] = useAction(onDone, onClose);
  useEffect(() => {
    if (phone) {
      setView('menu');
      setName(phone.name);
    }
  }, [phone]);
  if (!phone) return null;

  return (
    <>
      <Sheet open={view === 'menu' || view === 'rename'} onClose={onClose} title={phone.name}>
        {view === 'rename' ? (
          <form
            className="space-y-3 pb-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => api.put(`/api/parent/phones/${phone.id}`, { name }), 'เปลี่ยนชื่อแล้ว');
            }}
          >
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="ชื่อเครื่อง" />
            <button className="btn btn-primary w-full" disabled={busy}>
              บันทึก
            </button>
          </form>
        ) : (
          <div className="space-y-2 pb-3">
            <button className="btn btn-soft w-full justify-start" onClick={() => setView('rename')}>
              ✏️ เปลี่ยนชื่อเครื่อง
            </button>
            <button className="btn btn-soft w-full justify-start" onClick={() => setView('release')}>
              🔓 ยกเลิกการควบคุมเครื่องนี้
            </button>
            <button className="btn btn-ghost w-full justify-start text-bad" onClick={() => setView('remove')}>
              🗑️ ลบออกจากรายการ (เครื่องหาย/เสีย)
            </button>
          </div>
        )}
      </Sheet>
      <Confirm
        open={view === 'release'}
        title="ยกเลิกการควบคุมเครื่องนี้?"
        confirmLabel="ยกเลิกการควบคุม"
        danger
        onClose={onClose}
        onConfirm={async () => {
          const { online } = await api.post(`/api/parent/phones/${phone.id}/release`);
          toast.success(online ? 'สั่งแล้ว เครื่องกำลังปลดการควบคุม' : 'สั่งแล้ว เครื่องจะปลดการควบคุมเมื่อต่อเน็ต');
          onDone();
        }}
      >
        {phone.name} จะเลิกนับเวลา เลิกล็อค และถอนสิทธิ์ผู้ดูแลของตัวเอง หลังจากนั้นถอนการติดตั้งแอปได้ตามปกติ (เครื่องต้องต่อเน็ตอยู่)
      </Confirm>
      <Confirm
        open={view === 'remove'}
        title="ลบออกจากรายการ?"
        confirmLabel="ลบ"
        danger
        onClose={onClose}
        onConfirm={async () => {
          await api.del(`/api/parent/phones/${phone.id}`);
          toast.success('ลบแล้ว');
          onDone();
        }}
      >
        ใช้เมื่อเครื่องหายหรือเสีย — ถ้าเครื่องยังใช้งานอยู่ แอปจะยังถือสิทธิ์ผู้ดูแลแต่เลิกบังคับกติกา ถ้าจะเลิกใช้จริงให้เลือก “ยกเลิกการควบคุม” แทน
      </Confirm>
    </>
  );
}

// ---------- จับคู่เครื่องใหม่ ----------
