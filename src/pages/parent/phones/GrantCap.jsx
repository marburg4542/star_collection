// เพดานเวลาที่ผู้ปกครองใส่ PIN ให้จากบนมือถือลูกได้ต่อวัน (ทุกคนใช้ค่าเดียวกัน)
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../../lib/api.js';
import { duration } from '../../../lib/format.js';
import { Sheet, Stepper } from '../../../components/ui.jsx';

export function GrantCapRow({ cap, onChanged }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="mb-4 block w-full px-1 text-left text-[13px] text-mute" onClick={() => setOpen(true)}>
        ⏱️ ใส่ PIN บนมือถือลูกให้เวลาเพิ่มได้วันละไม่เกิน {cap ? duration(cap * 60) : '0 นาที (ปิดไว้)'} ·{' '}
        <span className="font-semibold text-purple-700 underline">เปลี่ยน</span>
      </button>
      <GrantCapSheet open={open} cap={cap} onClose={() => setOpen(false)} onDone={onChanged} />
    </>
  );
}

function GrantCapSheet({ open, cap, onClose, onDone }) {
  const [minutes, setMinutes] = useState(cap);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setMinutes(cap);
  }, [open, cap]);

  async function save() {
    setBusy(true);
    try {
      await api.put('/api/parent/phone-grant-cap', { minutes });
      toast.success('บันทึกแล้ว');
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="เวลาที่ให้จากบนมือถือ">
      <div className="space-y-3 pb-3">
        <p className="text-[13px] text-mute">
          ใส่ PIN บนมือถือลูกแล้วให้เวลาเพิ่มได้รวมไม่เกินเท่านี้ต่อวันต่อคน (ให้จากเว็บไม่นับ) · ทุกครั้งที่ใส่ PIN บนเครื่องจะมีแจ้งเตือนมาหาผู้ปกครอง
        </p>
        <div className="flex items-center justify-between gap-3">
          <Stepper value={minutes} onChange={setMinutes} min={0} max={600} step={15} />
          <span className="text-mute">นาที/วัน</span>
        </div>
        <button className="btn btn-primary w-full" disabled={busy || minutes === cap} onClick={save}>
          บันทึก
        </button>
      </div>
    </Sheet>
  );
}
