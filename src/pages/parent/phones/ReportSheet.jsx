// รายงานการใช้แอปย้อนหลัง 7 วัน + เส้นเวลา + ประวัติ (เงียบไป / ติดตั้งแอป / เว็บที่บล็อค / ทำจากบนเครื่องด้วย PIN)
import { useEffect, useState } from 'react';
import { api } from '../../../lib/api.js';
import { ago, dayKey, dayLabel, dayToDate, duration, timeOf, weekdayShort } from '../../../lib/format.js';
import { Sheet, Spinner } from '../../../components/ui.jsx';

/** ข้อความของสิ่งที่ทำจากบนเครื่องด้วย PIN */
export function phoneActionText(a) {
  if (a.kind === 'grant') {
    return a.minutes > 0 ? (
      <>
        ⏱️ ให้เวลาเพิ่ม <b>{duration(a.minutes * 60)}</b>
        {a.requested > a.minutes && <span className="text-mute"> (ขอ {duration(a.requested * 60)} เกินเพดาน)</span>}
      </>
    ) : (
      <>
        ⏱️ ขอให้เวลาเพิ่ม {duration(a.requested * 60)} <span className="text-mute">— ไม่ได้ เกินเพดานของวันแล้ว</span>
      </>
    );
  }
  return a.kind === 'unlock' ? '🔓 ปลดล็อค' : a.kind === 'lock' ? '🔒 ล็อค' : '🗑️ ยกเลิกการควบคุม';
}

// ---------- คำขอเวลาเพิ่มจากเครื่องลูก ----------

export const TOP_APPS = 12;

export function ReportSheet({ open, kid, rules, onClose }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0); // 0 = วันนี้

  useEffect(() => {
    if (!open) return;
    setReport(null);
    setError('');
    setIndex(0);
    api
      .get(`/api/parent/kids/${kid.id}/app-usage?days=7`)
      .then(setReport)
      .catch((err) => setError(err.message));
  }, [open, kid.id]);

  const days = report?.days;
  const day = days?.[index];
  const apps = day?.apps ?? [];
  const top = apps.slice(0, TOP_APPS);
  const rest = apps.slice(TOP_APPS);
  const longest = Math.max(1, top[0]?.sec ?? 0);

  return (
    <Sheet open={open} onClose={onClose} title={`การใช้แอปของ${kid.name}`}>
      {!days ? (
        error ? <p className="py-8 text-center text-mute">{error}</p> : <Spinner label="กำลังโหลดรายงาน…" />
      ) : (
        <div className="pb-3">
          <WeekBars days={days} index={index} onSelect={setIndex} />

          <div className="mt-4 flex items-baseline justify-between gap-3">
            <h3 className="font-bold">{index === 0 ? 'วันนี้' : dayLabel(dayToDate(day.day).toISOString())}</h3>
            <span className="font-bold tabular">{duration(day.totalSec)}</span>
          </div>
          <p className="text-[13px] text-mute">นับทุกแอปที่เปิดอยู่บนหน้าจอ รวมโทรศัพท์และแอปที่ใช้ได้เสมอ</p>

          <DayTimeline day={day} rules={rules} today={index === 0} />

          {apps.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-sunken px-3 py-4 text-center text-sm text-mute">
              {index === 0 ? 'ยังไม่มีข้อมูลวันนี้ — มือถือส่งรายงานทุก 5 นาทีเมื่อต่อเน็ต' : 'ไม่มีการใช้แอปในวันนี้'}
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {top.map((a) => (
                <li key={a.pkg}>
                  <div className="flex items-baseline justify-between gap-3 text-[15px]">
                    <span className="min-w-0 truncate font-semibold">{a.label}</span>
                    <span className="shrink-0 tabular text-mute">{a.sec < 60 ? 'ไม่ถึง 1 นาที' : duration(a.sec)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-sunken">
                    <div className="h-full rounded-full bg-purple-500" style={{ width: `${Math.max(2, (a.sec / longest) * 100)}%` }} />
                  </div>
                </li>
              ))}
              {rest.length > 0 && (
                <li className="flex items-baseline justify-between gap-3 text-[15px] text-mute">
                  <span>อื่นๆ อีก {rest.length} แอป</span>
                  <span className="tabular">{duration(rest.reduce((s, a) => s + a.sec, 0))}</span>
                </li>
              )}
            </ul>
          )}

          <ActivityList
            title="🔑 ทำจากบนเครื่องด้วย PIN"
            empty="ยังไม่มี — ให้เวลา ปลดล็อค หรือล็อคจากบนมือถือลูก จะขึ้นที่นี่ (ผู้ปกครองได้แจ้งเตือนด้วย)"
            items={(report.phoneActions ?? []).map((a, i) => ({
              key: `${a.at}-${a.kind}-${i}`,
              main: (
                <>
                  {phoneActionText(a)}
                  <span className="text-mute"> · {a.phone}</span>
                </>
              ),
              at: a.at,
            }))}
          />
          <ActivityList
            title="📵 ช่วงที่เครื่องเงียบไป"
            empty="ยังไม่มี — บอกสาเหตุได้เมื่อเครื่องใช้แอปล็อคจอ 2.7 ขึ้นไป"
            items={report.phoneEvents.map((e) => ({
              key: `${e.phone}-${e.backAt}`,
              main: (
                <>
                  <b>
                    เงียบ {timeOf(e.silentFrom)}–{timeOf(e.backAt)}
                  </b>
                  <span className="text-mute"> ({duration((Date.parse(e.backAt) - Date.parse(e.silentFrom)) / 1000)})</span> · {e.summary}
                </>
              ),
              at: e.backAt,
            }))}
          />
          <ActivityList
            title="📲 ติดตั้ง / ลบแอป"
            empty="ยังไม่มี — มือถือแจ้งเมื่อรายชื่อแอปเปลี่ยน (ผู้ปกครองได้แจ้งเตือนด้วย)"
            items={report.appChanges.map((c) => ({
              key: `${c.kind}-${c.pkg}-${c.at}`,
              main: (
                <>
                  {c.kind === 'install' ? '📲 ติดตั้ง ' : '🗑️ ลบ '}
                  <b>{c.label}</b>
                </>
              ),
              at: c.at,
            }))}
          />
          <ActivityList
            title="🚫 เว็บและคำค้นที่ถูกบล็อค"
            empty="ยังไม่มี — ตั้งรายการได้ที่ปุ่ม “🌐 บล็อคเว็บ/คำค้น” (แอปล็อคจอ 2.5 ขึ้นไป)"
            items={report.webBlocks.map((w) => ({
              key: `${w.at}-${w.matched}-${w.text}`,
              main: (
                <>
                  {w.kind === 'search' ? (
                    <>
                      ค้นหา <b>“{w.text}”</b>
                    </>
                  ) : (
                    <>
                      เปิด <b className="break-all">{w.text}</b>
                    </>
                  )}
                  {w.appLabel && <span className="text-mute"> ใน {w.appLabel}</span>}
                  <span className="text-mute"> (ตรงกับ “{w.matched}”)</span>
                </>
              ),
              at: w.at,
            }))}
          />
        </div>
      )}
    </Sheet>
  );
}

export const DAY_MIN = 1440;
export const minutesOf = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const nextDay = (day) => dayKey(new Date(dayToDate(day).getTime() + 86_400_000).toISOString());
export const isSchoolDay = (day) => ![0, 6].includes(dayToDate(day).getUTCDay());

/**
 * ช่วงเวลานอนในวันนั้น [[นาทีเริ่ม, นาทีจบ]] นับจากเที่ยงคืน — ตรงกับแอปบนเครื่อง:
 * เลือกชุดกติกาตาม "วันที่ตื่น" (คืนก่อนวันเรียนใช้ชุดวันเรียน) · ใช้กติกาปัจจุบันกับวันย้อนหลังด้วย
 */
export function bedtimeRanges(rules, day) {
  if (!rules?.enabled) return [];
  const night = (d) => (isSchoolDay(d) ? rules.bedtime.school : rules.bedtime.holiday);
  const out = [];
  const morning = night(day); // คืนที่ตื่นเช้าวันนี้
  if (morning) {
    const s = minutesOf(morning.start);
    const e = minutesOf(morning.end);
    out.push(s > e ? [0, e] : [s, e]);
  }
  const evening = night(nextDay(day)); // คืนนี้ (ตื่นพรุ่งนี้) — ส่วนก่อนเที่ยงคืน
  if (evening) {
    const s = minutesOf(evening.start);
    const e = minutesOf(evening.end);
    if (s > e) out.push([s, DAY_MIN]);
  }
  return out;
}

/** แบ่งช่วงที่ใช้เครื่องเป็นท่อนๆ ตามว่าอยู่ในเวลานอนไหม (นาทีจากเที่ยงคืน) */
export function splitByBedtime([a, b], beds) {
  const cuts = [a, b, ...beds.flat().filter((x) => x > a && x < b)].sort((x, y) => x - y);
  const parts = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const [s, e] = [cuts[i], cuts[i + 1]];
    if (e > s) parts.push({ s, e, bed: beds.some(([bs, be]) => s >= bs && e <= be) });
  }
  return parts;
}

/** แถบ 24 ชม.: ช่วงที่ปลดล็อคใช้เครื่อง (ไม่นับตอนอยู่หน้าล็อค) · ใช้ช่วงเวลานอนเป็นสีแดง */
export function DayTimeline({ day, rules, today }) {
  if (day.sessions === null) {
    return (
      <p className="mt-3 rounded-2xl bg-sunken px-3 py-3 text-[13px] text-mute">
        ⏰ ช่วงเวลาที่ใช้เครื่องและจำนวนครั้งที่ปลดล็อคจอ ต้องใช้แอปล็อคจอรุ่น 2.5 ขึ้นไป
      </p>
    );
  }
  const dayStart = Date.parse(`${day.day}T00:00:00+07:00`);
  const beds = bedtimeRanges(rules, day.day);
  const parts = day.sessions
    .map(([a, b]) => [Math.max(0, (a - dayStart) / 60_000), Math.min(DAY_MIN, (b - dayStart) / 60_000)])
    .filter(([a, b]) => b > a)
    .flatMap((r) => splitByBedtime(r, beds));
  const bedMin = Math.round(parts.filter((x) => x.bed).reduce((sum, x) => sum + x.e - x.s, 0));
  const first = day.sessions[0]?.[0];
  const last = day.sessions.at(-1)?.[1];
  const pct = (m) => `${(m / DAY_MIN) * 100}%`;
  const iso = (ms) => new Date(ms).toISOString();

  return (
    <div className="mt-3 rounded-2xl bg-sunken px-3 pt-3 pb-2.5">
      <p className="mb-2 text-[13px] font-semibold">⏰ ช่วงที่ปลดล็อคใช้เครื่อง</p>
      <div
        className="relative h-7 overflow-hidden rounded-lg border-2 border-line bg-card"
        role="img"
        aria-label={`ใช้เครื่อง ${day.sessions.length} ช่วง${bedMin ? ` ช่วงเวลานอน ${bedMin} นาที` : ''}`}
      >
        {beds.map(([a, b]) => (
          <div key={`bed-${a}`} className="absolute inset-y-0 bg-night/70" style={{ left: pct(a), width: pct(b - a) }} />
        ))}
        {parts.map((x) => (
          <div
            key={`${x.s}-${x.e}`}
            className={`absolute inset-y-1 rounded-[2px] ${x.bed ? 'bg-bad' : 'bg-purple-500'}`}
            style={{ left: pct(x.s), width: `max(2px, ${pct(x.e - x.s)})` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] leading-none text-mute tabular" aria-hidden="true">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>24</span>
      </div>
      <p className="mt-2 text-[13px]">
        {day.sessions.length === 0 ? (
          <span className="text-mute">{today ? 'ยังไม่ได้ใช้เครื่องวันนี้' : 'ไม่ได้ใช้เครื่องวันนี้'}</span>
        ) : (
          <>
            ใช้ครั้งแรก <b className="tabular">{timeOf(iso(first))}</b> · ล่าสุด <b className="tabular">{timeOf(iso(last))}</b> · ปลดล็อคจอ{' '}
            <b className="tabular">{day.unlocks}</b> ครั้ง
          </>
        )}
      </p>
      {bedMin > 0 && (
        <p className="mt-1 text-[13px] font-semibold text-bad">
          😴 ใช้เครื่องช่วงเวลานอน {duration(bedMin * 60)}
          <span className="font-normal text-mute"> (รวมรับสายและแอปที่ใช้ได้เสมอ)</span>
        </p>
      )}
      <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-mute">
        <span>
          <i className="mr-1 inline-block size-2.5 rounded-[2px] bg-purple-500 align-middle" />
          ใช้เครื่อง
        </span>
        <span>
          <i className="mr-1 inline-block size-2.5 rounded-[2px] bg-bad align-middle" />
          ใช้ช่วงเวลานอน
        </span>
        <span>
          <i className="mr-1 inline-block size-2.5 rounded-[2px] bg-night align-middle" />
          เวลานอนตามกติกา
        </span>
      </p>
    </div>
  );
}

/** รายการย้อนหลัง 30 วัน ใหม่ → เก่า */
export function ActivityList({ title, empty, items }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 8);
  return (
    <section className="mt-5">
      <h3 className="mb-1.5 font-bold">
        {title} <span className="text-[13px] font-normal text-mute">· 30 วัน</span>
      </h3>
      {items.length === 0 ? (
        <p className="rounded-2xl bg-sunken px-3 py-3 text-[13px] text-mute">{empty}</p>
      ) : (
        <>
          <ul className="divide-y divide-hair rounded-2xl bg-sunken px-3">
            {shown.map((x) => (
              <li key={x.key} className="py-2 text-[14px]">
                <span className="break-words">{x.main}</span>
                <span className="block text-[12px] text-mute">{ago(x.at)}</span>
              </li>
            ))}
          </ul>
          {items.length > shown.length && (
            <button type="button" className="mt-1.5 text-[13px] font-semibold text-purple-700 underline" onClick={() => setAll(true)}>
              ดูทั้งหมด ({items.length})
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** กราฟแท่งเวลารวม 7 วัน (เก่า → ใหม่) แตะแท่งเพื่อดูรายแอปของวันนั้น */
export function WeekBars({ days, index, onSelect }) {
  const max = Math.max(1, ...days.map((d) => d.totalSec));
  const ordered = days.map((d, i) => ({ ...d, i })).reverse();
  return (
    <div role="group" aria-label="เวลาใช้แอปรวม 7 วันล่าสุด" className="flex h-36 items-stretch gap-1.5 rounded-2xl bg-sunken px-2 pb-2 pt-3">
      {ordered.map((d) => {
        const active = d.i === index;
        const label = d.i === 0 ? 'วันนี้' : weekdayShort(d.day);
        return (
          <button
            key={d.day}
            type="button"
            onClick={() => onSelect(d.i)}
            aria-pressed={active}
            aria-label={`${label} ใช้แอปรวม ${duration(d.totalSec)}`}
            title={`${label} · ${duration(d.totalSec)}`}
            className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg"
          >
            <span className="flex w-full flex-1 items-end">
              <span
                className={`w-full rounded-t-[4px] ${active ? 'bg-purple-600 outline-2 outline-line' : 'bg-purple-500'}`}
                style={{ height: d.totalSec ? `${Math.max(3, (d.totalSec / max) * 100)}%` : '2px', opacity: d.totalSec ? 1 : 0.35 }}
              />
            </span>
            <span className={`text-[11px] leading-none ${active ? 'font-bold text-ink' : 'text-mute'}`}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- บล็อคเว็บและคำค้น (ใช้กับมือถือลูกทุกเครื่อง) ----------
