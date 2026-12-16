// ตั้งกติกาเวลา/เวลานอน และบล็อคแอป ของเด็กแต่ละคน
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../../lib/api.js';
import { duration, timeOf } from '../../../lib/format.js';
import { Sheet } from '../../../components/ui.jsx';
import { olderVersion, useAction } from './shared.js';

export function LimitField({ label, value, onChange }) {
  const unlimited = value === null;
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" className="btn btn-soft size-11 !p-0 text-xl" disabled={unlimited || value <= 0} onClick={() => onChange(Math.max(0, value - 15))} aria-label="ลด 15 นาที">
          −
        </button>
        <span className="flex-1 text-center text-lg font-bold">{unlimited ? 'ไม่จำกัด' : value === 0 ? 'ห้ามเล่น' : duration(value * 60)}</span>
        <button type="button" className="btn btn-soft size-11 !p-0 text-xl" disabled={!unlimited && value >= 1440} onClick={() => onChange(unlimited ? 120 : Math.min(1440, value + 15))} aria-label="เพิ่ม 15 นาที">
          +
        </button>
      </div>
      <label className="mt-2 flex items-center gap-2 text-[15px]">
        <input type="checkbox" className="size-5 accent-purple-600" checked={unlimited} onChange={(e) => onChange(e.target.checked ? null : 120)} />
        ไม่จำกัดเวลา
      </label>
    </div>
  );
}

export function BedtimeField({ label, value, onChange, fallback }) {
  const id = label.replace(/\s/g, '');
  return (
    <div>
      <label className="label flex items-center gap-2">
        <input type="checkbox" className="size-5 accent-purple-600" checked={!!value} onChange={(e) => onChange(e.target.checked ? fallback : null)} />
        {label}
      </label>
      {value && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-mute" htmlFor={`${id}-start`}>
              ล็อคตั้งแต่
            </label>
            <input id={`${id}-start`} type="time" className="field" value={value.start} onChange={(e) => onChange({ ...value, start: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-mute" htmlFor={`${id}-end`}>
              ถึง (เช้าวันถัดไป)
            </label>
            <input id={`${id}-end`} type="time" className="field" value={value.end} onChange={(e) => onChange({ ...value, end: e.target.value })} />
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- บล็อคแอป (แอปล็อคจอ 2.8+) ----------

export function AppBlockSheet({ open, kid, info, phones, onClose, onDone }) {
  const blockedApps = info.blockedApps ?? [];
  const [blocked, setBlocked] = useState(() => new Map());
  const [search, setSearch] = useState('');
  const [busy, run] = useAction(onDone, onClose);
  const [ending, setEnding] = useState(null);
  useEffect(() => {
    if (open) {
      setBlocked(new Map(blockedApps.map((a) => [a.pkg, a.label])));
      setSearch('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // แอปในเครื่อง + แอปที่บล็อคไว้แต่ลบออกจากเครื่องไปแล้ว · ที่บล็อคอยู่ขึ้นก่อน
  const apps = useMemo(() => {
    const all = new Map(info.apps.map((a) => [a.pkg, a]));
    for (const a of blockedApps) if (!all.has(a.pkg)) all.set(a.pkg, a);
    const term = search.trim().toLowerCase();
    const was = new Set(blockedApps.map((a) => a.pkg));
    return [...all.values()]
      .filter((a) => !term || a.label.toLowerCase().includes(term) || a.pkg.includes(term))
      .sort((a, b) => (was.has(b.pkg) ? 1 : 0) - (was.has(a.pkg) ? 1 : 0) || a.label.localeCompare(b.label, 'th'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.apps, blockedApps, search, open]);

  const allowed = new Set(info.rules.allowed);
  const old = phones.filter((p) => !p.releasing && p.report?.version && olderVersion(p.report.version, '2.8'));
  const hits = info.blockHits ?? [];
  const passes = info.appPasses ?? [];

  function toggle(app, on) {
    setBlocked((m) => {
      const next = new Map(m);
      if (on) next.set(app.pkg, app.label);
      else next.delete(app.pkg);
      return next;
    });
  }

  async function endPass(pass) {
    setEnding(pass.id);
    try {
      await api.post(`/api/parent/app-requests/${pass.id}/end`);
      toast.success(`บล็อค ${pass.label} อีกครั้งแล้ว`);
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnding(null);
    }
  }

  function save(e) {
    e.preventDefault();
    const list = [...blocked].map(([pkg, label]) => ({ pkg, label }));
    run(() => api.put(`/api/parent/kids/${kid.id}/app-blocks`, { apps: list }), list.length ? `บล็อค ${list.length} แอปแล้ว — มือถือได้รับทันทีที่ต่อเน็ต` : 'เลิกบล็อคแอปทั้งหมดแล้ว');
  }

  return (
    <Sheet open={open} onClose={onClose} title={`บล็อคแอปของ${kid.name}`}>
      <form onSubmit={save} className="space-y-5 pb-3">
        <p className="text-sm text-mute">
          แอปที่บล็อคจะเปิดไม่ได้ตลอดเวลา แม้ยังมีเวลาเล่นเหลือ · ลูกกด “ขอใช้” จากหน้าบล็อคได้ แล้วคุณอนุญาตชั่วคราวจากหน้านี้ · ลูกพยายามเปิด → แจ้งครั้งแรกของวัน
        </p>
        {old.length > 0 && (
          <p className="rounded-2xl bg-bad-soft px-3 py-2.5 text-sm text-bad">
            ⬆️ ต้องใช้แอปล็อคจอรุ่น 2.8 ขึ้นไป — {old.map((p) => `${p.name} (รุ่น ${p.report.version})`).join(', ')} ยังบล็อคแอปไม่ได้ กด “อัปเดตแอป” ที่เครื่องนั้นก่อน
          </p>
        )}

        {passes.length > 0 && (
          <div>
            <span className="label">ใช้ได้ชั่วคราวตอนนี้</span>
            <ul className="divide-y divide-hair rounded-2xl bg-sunken">
              {passes.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.label}</span>
                    <span className="block text-[13px] text-mute">ใช้ได้ถึง {timeOf(p.until)}</span>
                  </span>
                  <button type="button" className="btn btn-soft min-h-9 px-3 text-sm text-bad" onClick={() => endPass(p)} disabled={ending === p.id}>
                    หยุดเลย
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hits.length > 0 && (
          <div>
            <span className="label">วันนี้พยายามเปิดแอปที่บล็อค</span>
            <ul className="divide-y divide-hair rounded-2xl bg-sunken">
              {hits.map((h) => (
                <li key={h.pkg} className="flex items-center gap-3 px-3 py-2 text-[15px]">
                  <span className="min-w-0 flex-1 truncate">{h.label}</span>
                  <span className="shrink-0 text-mute">
                    {h.count} ครั้ง · ล่าสุด {timeOf(h.lastAt)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <span className="label">เลือกแอปที่ไม่ให้เปิด ({blocked.size})</span>
          {apps.length === 0 && !search ? (
            <p className="rounded-2xl bg-sunken px-3 py-2.5 text-sm text-mute">ยังไม่มีรายชื่อแอป — เปิดมือถือลูกให้ต่อเน็ตสักครู่ แล้วเปิดหน้านี้ใหม่</p>
          ) : (
            <>
              {info.apps.length > 10 && <input className="field mb-2" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาแอป" aria-label="ค้นหาแอป" />}
              <ul className="max-h-72 divide-y divide-hair overflow-y-auto rounded-2xl bg-sunken">
                {apps.map((a) => (
                  <li key={a.pkg}>
                    <label className="flex items-center gap-3 px-3 py-2">
                      <input type="checkbox" className="size-5 accent-purple-600" checked={blocked.has(a.pkg)} onChange={(e) => toggle(a, e.target.checked)} />
                      <span className="min-w-0 flex-1 truncate">{a.label}</span>
                      {allowed.has(a.pkg) && blocked.has(a.pkg) && <span className="shrink-0 text-xs text-mute">อยู่ใน “ใช้ได้เสมอ” ด้วย — บล็อคก่อน</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <button className="btn btn-primary w-full text-lg" disabled={busy}>
          บันทึกการบล็อค
        </button>
      </form>
    </Sheet>
  );
}

export function RulesSheet({ open, kid, info, onClose, onDone }) {
  const [rules, setRules] = useState(info.rules);
  const [search, setSearch] = useState('');
  const [busy, run] = useAction(onDone, onClose);
  useEffect(() => {
    if (open) {
      setRules(info.rules);
      setSearch('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (patch) => setRules((r) => ({ ...r, ...patch }));
  const allowed = new Set(rules.allowed);
  const apps = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? info.apps.filter((a) => a.label.toLowerCase().includes(term) || a.pkg.includes(term)) : info.apps;
  }, [info.apps, search]);

  function save(e) {
    e.preventDefault();
    run(() => api.put(`/api/parent/kids/${kid.id}/screen-rules`, { rules }), 'บันทึกกติกาแล้ว — มือถือได้รับทันทีที่ต่อเน็ต');
  }

  return (
    <Sheet open={open} onClose={onClose} title={`กติกาของ${kid.name}`}>
      <form onSubmit={save} className="space-y-5 pb-3">
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-sunken px-4 py-3 font-semibold">
          ใช้กติกาเวลา
          <input type="checkbox" className="size-6 accent-purple-600" checked={rules.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
        </label>

        <fieldset disabled={!rules.enabled} className={`space-y-5 ${rules.enabled ? '' : 'opacity-50'}`}>
          <LimitField label="เล่นได้ต่อวัน · วันเรียน (จ–ศ)" value={rules.limits.school} onChange={(v) => set({ limits: { ...rules.limits, school: v } })} />
          <LimitField label="เล่นได้ต่อวัน · วันหยุด (ส–อา)" value={rules.limits.holiday} onChange={(v) => set({ limits: { ...rules.limits, holiday: v } })} />
          <BedtimeField
            label="เวลานอน คืนก่อนวันเรียน (อา–พฤ)"
            value={rules.bedtime.school}
            fallback={{ start: '21:00', end: '06:30' }}
            onChange={(v) => set({ bedtime: { ...rules.bedtime, school: v } })}
          />
          <BedtimeField
            label="เวลานอน คืนก่อนวันหยุด (ศ–ส)"
            value={rules.bedtime.holiday}
            fallback={{ start: '22:00', end: '07:30' }}
            onChange={(v) => set({ bedtime: { ...rules.bedtime, holiday: v } })}
          />
        </fieldset>

        <div>
          <span className="label">แอปที่ใช้ได้เสมอ (ไม่นับเวลา ใช้ได้ตอนล็อค)</span>
          <p className="mb-2 text-sm text-mute">
            รับสายเข้าได้เสมออยู่แล้ว — ถ้าอยากให้ลูกโทรออกหรือส่งข้อความตอนล็อค ให้ติ๊กแอปโทรศัพท์/ข้อความด้วย (แอป “ล็อคจอ” รุ่น 2.3 ขึ้นไป)
          </p>
          {info.apps.length === 0 ? (
            <p className="rounded-2xl bg-sunken px-3 py-2.5 text-sm text-mute">ยังไม่มีรายชื่อแอป — เปิดมือถือลูกให้ต่อเน็ตสักครู่ แล้วเปิดหน้านี้ใหม่</p>
          ) : (
            <>
              {info.apps.length > 10 && <input className="field mb-2" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาแอป" aria-label="ค้นหาแอป" />}
              <ul className="max-h-64 divide-y divide-hair overflow-y-auto rounded-2xl bg-sunken">
                {apps.map((a) => (
                  <li key={a.pkg}>
                    <label className="flex items-center gap-3 px-3 py-2">
                      <input
                        type="checkbox"
                        className="size-5 accent-purple-600"
                        checked={allowed.has(a.pkg)}
                        onChange={(e) => {
                          const next = new Set(allowed);
                          if (e.target.checked) next.add(a.pkg);
                          else next.delete(a.pkg);
                          set({ allowed: [...next] });
                        }}
                      />
                      <span className="min-w-0 flex-1 truncate">{a.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <button className="btn btn-primary w-full text-lg" disabled={busy}>
          บันทึกกติกา
        </button>
      </form>
    </Sheet>
  );
}

// ---------- ตัวเลือกของเครื่อง: เปลี่ยนชื่อ / ยกเลิกการควบคุม / ลบ ----------
