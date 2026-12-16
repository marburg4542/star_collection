// บล็อคเว็บและคำค้น (ใช้กับทุกเครื่องในบ้าน)
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../../lib/api.js';
import { Sheet, Spinner } from '../../../components/ui.jsx';

export const SITE_HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
/** "https://www.Example.com/x" → "example.com" (ตรงกับที่เซิร์ฟเวอร์จัดรูป) */
export function cleanSite(value) {
  const s = value
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, '')
    .replace(/^www\./, '')
    .replace(/\.$/, '');
  return SITE_HOST.test(s) ? s : null;
}
export const cleanWord = (value) => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

export function ChipList({ items, onRemove, label }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 30);
  if (!items.length) return <p className="rounded-2xl bg-sunken px-3 py-3 text-[13px] text-mute">ยังไม่มีรายการ</p>;
  return (
    <div>
      <ul className="flex flex-wrap gap-1.5" aria-label={label}>
        {shown.map((x) => (
          <li key={x} className="chip-off inline-flex max-w-full items-center gap-1 rounded-full py-1 pr-1 pl-3 text-[14px]">
            <span className="min-w-0 truncate">{x}</span>
            <button type="button" className="grid size-7 shrink-0 place-items-center rounded-full text-mute" onClick={() => onRemove(x)} aria-label={`เอา ${x} ออก`}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      {items.length > shown.length && (
        <button type="button" className="mt-1.5 text-[13px] font-semibold text-purple-700 underline" onClick={() => setAll(true)}>
          ดูทั้งหมด ({items.length})
        </button>
      )}
    </div>
  );
}

export function WebBlockSheet({ open, onClose }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [site, setSite] = useState('');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setList(null);
    setError('');
    api
      .get('/api/parent/web-block')
      .then(setList)
      .catch((err) => setError(err.message));
  }, [open]);

  const set = (patch) => setList((l) => ({ ...l, ...patch }));
  function addSite(e) {
    e.preventDefault();
    const s = cleanSite(site);
    if (!s) return toast.error('ใส่ชื่อเว็บ เช่น example.com');
    if (!list.sites.includes(s)) set({ sites: [s, ...list.sites] });
    setSite('');
  }
  function addWord(e) {
    e.preventDefault();
    const w = cleanWord(word);
    if (!w) return;
    if (w.length > 40) return toast.error('คำยาวได้ไม่เกิน 40 ตัวอักษร');
    if (!list.words.includes(w)) set({ words: [w, ...list.words] });
    setWord('');
  }
  async function save() {
    setBusy(true);
    try {
      await api.put('/api/parent/web-block', { enabled: list.enabled, sites: list.sites, words: list.words });
      toast.success('บันทึกแล้ว — มือถือลูกได้รับทันทีที่ต่อเน็ต');
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  const missing = list ? [...list.starter.sites.filter((x) => !list.sites.includes(x)), ...list.starter.words.filter((x) => !list.words.includes(x))] : [];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="บล็อคเว็บและคำค้น"
      footer={
        list && (
          <button className="btn btn-primary w-full text-lg" onClick={save} disabled={busy}>
            บันทึก
          </button>
        )
      }
    >
      {!list ? (
        error ? <p className="py-8 text-center text-mute">{error}</p> : <Spinner />
      ) : (
        <div className="space-y-5 pb-3">
          <p className="text-[13px] text-mute">
            ใช้กับมือถือลูกทุกเครื่อง (แอปล็อคจอ 2.5 ขึ้นไป ที่เปิดการช่วยเหลือพิเศษ) — แอปดูช่องที่อยู่เว็บในเบราว์เซอร์และช่องค้นหาของ YouTube
            ถ้าตรงกับรายการจะปิดหน้านั้นแล้วแจ้งผู้ปกครอง · กันได้ส่วนใหญ่ แต่ไม่ 100%
          </p>
          <label className="flex items-center justify-between gap-3 rounded-2xl bg-sunken px-4 py-3 font-semibold">
            เปิดใช้การบล็อค
            <input type="checkbox" className="size-6 accent-purple-600" checked={list.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          </label>

          <fieldset disabled={!list.enabled} className={`space-y-5 ${list.enabled ? '' : 'opacity-50'}`}>
            <div>
              <span className="label">เว็บที่บล็อค ({list.sites.length}) — รวมเว็บย่อยด้วย เช่น m.example.com</span>
              <form onSubmit={addSite} className="mb-2 flex gap-2">
                <input className="field" value={site} onChange={(e) => setSite(e.target.value)} placeholder="example.com" inputMode="url" autoCapitalize="off" aria-label="ชื่อเว็บที่จะบล็อค" />
                <button className="btn btn-soft shrink-0 px-4">เพิ่ม</button>
              </form>
              <ChipList items={list.sites} label="เว็บที่บล็อค" onRemove={(x) => set({ sites: list.sites.filter((s) => s !== x) })} />
            </div>

            <div>
              <span className="label">คำที่บล็อค ({list.words.length}) — ในช่องค้นหาและที่อยู่เว็บ</span>
              <p className="mb-2 text-[13px] text-mute">คำภาษาอังกฤษ 3 ตัวอักษรหรือสั้นกว่าต้องตรงทั้งคำ (sex ไม่บล็อค sussex) · คำไทยบล็อคเมื่อมีคำนี้อยู่ในข้อความ จึงควรใช้วลีที่ชัดเจน</p>
              <form onSubmit={addWord} className="mb-2 flex gap-2">
                <input className="field" value={word} onChange={(e) => setWord(e.target.value)} placeholder="คำหรือวลี" autoCapitalize="off" aria-label="คำที่จะบล็อค" />
                <button className="btn btn-soft shrink-0 px-4">เพิ่ม</button>
              </form>
              <ChipList items={list.words} label="คำที่บล็อค" onRemove={(x) => set({ words: list.words.filter((w) => w !== x) })} />
            </div>

            {missing.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost w-full text-sm"
                onClick={() =>
                  set({
                    sites: [...list.sites, ...list.starter.sites.filter((x) => !list.sites.includes(x))],
                    words: [...list.words, ...list.starter.words.filter((x) => !list.words.includes(x))],
                  })
                }
              >
                ↩️ เพิ่มรายการเริ่มต้นที่ลบไปคืน ({missing.length})
              </button>
            )}
          </fieldset>
        </div>
      )}
    </Sheet>
  );
}

// ---------- ตั้งกติกา ----------
