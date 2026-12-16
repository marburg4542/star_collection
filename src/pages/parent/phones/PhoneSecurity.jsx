// PIN มือถือ (แยกจาก PIN เว็บ) + เพดานเวลาที่ให้จากบนเครื่อง
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../../lib/api.js';
import { duration } from '../../../lib/format.js';
import { Sheet, Stepper } from '../../../components/ui.jsx';
import { olderVersion } from './shared.js';

/**
 * มือถือลูกเก็บแฮช PIN ไว้ตรวจตอนไม่มีเน็ต — ถ้าเป็น PIN เดียวกับเว็บ ลูกที่ถอดแฮชได้จะเข้าโหมดผู้ปกครองบนเว็บได้ด้วย
 * จึงแยก PIN มือถือ (6–8 หลัก, แอป 2.9+) · เครื่องที่ยังเก็บ PIN เว็บอยู่ขึ้นเป็นสีแดง
 */
export function PhoneSecurityCard({ info, onChanged }) {
  const [open, setOpen] = useState(false);
  const pin = info.phonePin ?? { set: false, minVersion: '2.9' };
  const cap = info.phoneGrantCap ?? 180;
  const active = info.phones.filter((p) => !p.releasing);
  const oldApps = active.filter((p) => p.report?.version && olderVersion(p.report.version, pin.minVersion));
  const warn = active.length > 0 && (!pin.set || oldApps.length > 0);

  return (
    <>
      <div className={`mb-4 rounded-2xl px-3 py-2.5 text-[13px] ${warn ? 'border-2 border-bad bg-card' : 'bg-sunken'}`}>
        {!pin.set ? (
          <p>
            <b className="text-bad">⚠️ ยังไม่ได้ตั้ง PIN มือถือ</b>
            <span className="text-mute"> — ตอนนี้มือถือลูกใช้ PIN เดียวกับเว็บ และเก็บ PIN ที่เข้ารหัสไว้ในเครื่อง ตั้ง PIN มือถือแยก (6–8 หลัก) เพื่อให้ PIN เว็บปลอดภัย</span>
          </p>
        ) : oldApps.length > 0 ? (
          <p>
            <b className="text-bad">⚠️ {oldApps.map((p) => p.name).join(', ')} ยังใช้แอปล็อคจอรุ่นเก่ากว่า {pin.minVersion}</b>
            <span className="text-mute"> — จึงยังใช้ PIN เว็บอยู่ อัปเดตแอปแล้วจะเปลี่ยนเป็น PIN มือถือเอง</span>
          </p>
        ) : (
          <p>
            <b>🔑 PIN มือถือตั้งแล้ว</b>
            <span className="text-mute"> · ให้เวลาจากบนเครื่องได้วันละไม่เกิน {cap ? duration(cap * 60) : '0 นาที (ปิดไว้)'}</span>
          </p>
        )}
        <button className={`btn mt-2 min-h-10 w-full text-sm ${warn && !pin.set ? 'btn-primary' : 'btn-soft'}`} onClick={() => setOpen(true)}>
          {pin.set ? '🔑 เปลี่ยน PIN มือถือ / เพดานเวลา' : '🔑 ตั้ง PIN มือถือ'}
        </button>
      </div>
      <PhoneSecuritySheet open={open} pinSet={pin.set} cap={cap} onClose={() => setOpen(false)} onDone={onChanged} />
    </>
  );
}

export function PhoneSecuritySheet({ open, pinSet, cap, onClose, onDone }) {
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [minutes, setMinutes] = useState(cap);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setPin('');
    setAgain('');
    setMinutes(cap);
  }, [open, cap]);

  async function save(fn, message) {
    setBusy(true);
    try {
      await fn();
      toast.success(message);
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }
  function submitPin(e) {
    e.preventDefault();
    if (!/^\d{6,8}$/.test(pin)) return toast.error('PIN มือถือต้องเป็นตัวเลข 6–8 หลัก');
    if (pin !== again) return toast.error('PIN ทั้งสองช่องไม่ตรงกัน');
    save(() => api.put('/api/parent/phone-pin', { pin }), 'ตั้ง PIN มือถือแล้ว — มือถือลูกได้ PIN ใหม่เมื่อต่อเน็ต');
  }
  const pinField = (id, label, value, set) => (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="field text-center tracking-[0.3em]"
        type="password"
        inputMode="numeric"
        maxLength={8}
        value={value}
        onChange={(e) => set(e.target.value.replace(/\D/g, ''))}
        autoComplete="off"
      />
    </div>
  );

  return (
    <Sheet open={open} onClose={onClose} title="PIN มือถือ">
      <form onSubmit={submitPin} className="space-y-3 pb-4">
        <p className="text-[13px] text-mute">
          ใช้ใส่บนมือถือลูก (ให้เวลาเพิ่ม ปลดล็อค ตั้งค่า) แยกจาก PIN เว็บ ต้องไม่ซ้ำกัน · ใช้ได้กับแอปล็อคจอ 2.9 ขึ้นไป · มือถือได้ PIN ใหม่เมื่อต่อเน็ต
        </p>
        <div className="grid grid-cols-2 gap-3">
          {pinField('phone-pin', pinSet ? 'PIN มือถือใหม่' : 'PIN มือถือ (6–8 หลัก)', pin, setPin)}
          {pinField('phone-pin-again', 'ใส่อีกครั้ง', again, setAgain)}
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          {pinSet ? 'เปลี่ยน PIN มือถือ' : 'ตั้ง PIN มือถือ'}
        </button>
      </form>
      <div className="space-y-3 border-t border-hair pt-4 pb-3">
        <div>
          <h3 className="font-bold">เพดานเวลาที่ให้จากบนเครื่อง</h3>
          <p className="text-[13px] text-mute">
            ใส่ PIN บนมือถือลูกแล้วให้เวลาเพิ่มได้รวมไม่เกินเท่านี้ต่อวันต่อคน (ให้จากเว็บไม่นับ) · ทุกครั้งที่ใส่ PIN บนเครื่องจะมีแจ้งเตือนมาหาผู้ปกครอง
          </p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <Stepper value={minutes} onChange={setMinutes} min={0} max={600} step={15} />
          <span className="text-mute">นาที/วัน</span>
        </div>
        <button className="btn btn-soft w-full" disabled={busy || minutes === cap} onClick={() => save(() => api.put('/api/parent/phone-grant-cap', { minutes }), 'บันทึกเพดานแล้ว')}>
          บันทึกเพดาน
        </button>
      </div>
    </Sheet>
  );
}
