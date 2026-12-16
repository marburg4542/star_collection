// เพิ่มมือถือเครื่องใหม่: เลือกวิธีติดตั้ง + รหัสจับคู่ / QR
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../../lib/api.js';
import { useStore } from '../../../lib/store.jsx';
import { Avatar, Segmented, Sheet } from '../../../components/ui.jsx';

export const SETUP_METHODS = [
  { value: 'web', label: '📲 ติดตั้งจากเว็บ' },
  { value: 'qr', label: '🛡️ แบบเข้ม (QR)' },
];

/**
 * ข้อความใน QR สำหรับหน้าตั้งค่าเครื่องของ Android (แตะหน้าแรก 6 ครั้ง)
 * ระบบดาวน์โหลดแอปจากเว็บนี้ ตรวจลายเซ็น ตั้งเป็น Device Owner แล้วส่ง { server, code } ให้แอปจับคู่เอง
 */
export function provisioningQr(app, code) {
  const origin = window.location.origin;
  return JSON.stringify({
    'android.app.extra.PROVISIONING_DEVICE_ADMIN_COMPONENT_NAME': app.component,
    'android.app.extra.PROVISIONING_DEVICE_ADMIN_PACKAGE_DOWNLOAD_LOCATION': new URL(app.apk, origin).href,
    'android.app.extra.PROVISIONING_DEVICE_ADMIN_SIGNATURE_CHECKSUM': app.checksum,
    // ไม่งั้นระบบจะปิดแอปติดเครื่องที่ไม่จำเป็น (กล้อง, Chrome ฯลฯ) ตอนตั้งแบบผู้ดูแลจัดการทั้งเครื่อง
    'android.app.extra.PROVISIONING_LEAVE_ALL_SYSTEM_APPS_ENABLED': true,
    'android.app.extra.PROVISIONING_ADMIN_EXTRAS_BUNDLE': { server: origin, code },
  });
}

export function AddPhoneSheet({ open, onClose }) {
  const { data } = useStore();
  const [kidId, setKidId] = useState(null);
  const [method, setMethod] = useState('web');
  const [pair, setPair] = useState(null); // { code, expiresAt, qr? }
  const [app, setApp] = useState(undefined); // ไฟล์แอปบนเซิร์ฟเวอร์ (/kidlock/info.json) · null = ยังไม่มี
  const [downloadQr, setDownloadQr] = useState(null); // QR ของลิงก์ดาวน์โหลดแอป ให้มือถือลูกสแกนจากจอนี้
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);

  // รีเซ็ตเฉพาะตอนเปิดหน้าต่าง — data.kids เป็น array ใหม่ทุกครั้งที่มีอะไรเปลี่ยน ถ้าใส่ไว้ใน deps รหัสที่ขึ้นอยู่จะหาย
  useEffect(() => {
    if (!open) return;
    setKidId(data.kids.length === 1 ? data.kids[0].id : null);
    setPair(null);
    fetch('/kidlock/info.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then(setApp)
      .catch(() => setApp(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!pair) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [pair]);
  const apkUrl = app ? new URL(app.apk, window.location.origin).href : null;
  useEffect(() => {
    if (!apkUrl) return;
    let alive = true;
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toString(apkUrl, { type: 'svg', errorCorrectionLevel: 'M', margin: 2 }))
      .then((svg) => alive && setDownloadQr(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
      .catch(() => alive && setDownloadQr(null));
    return () => {
      alive = false;
    };
  }, [apkUrl]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(apkUrl);
      toast.success('คัดลอกลิงก์แล้ว');
    } catch {
      toast.error('คัดลอกไม่ได้ — กดค้างที่ลิงก์เพื่อคัดลอกเอง');
    }
  }

  async function getCode() {
    setBusy(true);
    try {
      const qr = method === 'qr';
      const next = await api.post('/api/parent/phones/pair-code', { kidId, qr });
      if (qr) {
        const { default: QRCode } = await import('qrcode');
        const svg = await QRCode.toString(provisioningQr(app, next.code), { type: 'svg', errorCorrectionLevel: 'L', margin: 2 });
        next.qr = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      }
      setPair(next);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  const left = pair ? Math.max(0, Date.parse(pair.expiresAt) - Date.now()) : 0;
  const countdown = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
  const kid = data.kids.find((k) => k.id === kidId);

  if (pair?.qr) {
    return (
      <Sheet open={open} onClose={onClose} title={`ตั้งมือถือของ${kid?.name}ด้วย QR`}>
        <div className="pb-4 text-center">
          {left > 0 ? (
            <>
              <img src={pair.qr} alt="QR สำหรับตั้งเครื่อง" className="mx-auto w-full max-w-[300px] rounded-2xl border-2 border-line bg-white" />
              <p className="mt-3 text-[15px]">สแกนด้วยมือถือที่อยู่หน้าตั้งค่าเครื่อง (หลังแตะหน้าแรก 6 ครั้ง)</p>
              <p className="mt-1 text-sm text-mute">ใช้ได้อีก {countdown} นาที · ใช้ได้ครั้งเดียว</p>
            </>
          ) : (
            <button className="btn btn-soft mt-2" onClick={getCode} disabled={busy}>
              QR หมดอายุ สร้างใหม่
            </button>
          )}
          <p className="mt-4 rounded-2xl bg-sunken px-3 py-2.5 text-left text-sm text-mute">
            เครื่องจะดาวน์โหลดแอปล็อคจอและจับคู่เอง จากนั้นตั้งเครื่องต่อจนเสร็จ แล้วเปิดแอป “ล็อคจอ” เพื่อเปิดสิทธิ์ดูการใช้งาน
          </p>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onClose={onClose} title="เพิ่มมือถือของลูก">
      {!pair ? (
        <div className="pb-3">
          <Segmented className="mb-3" value={method} onChange={setMethod} options={SETUP_METHODS} />
          {method === 'qr' ? (
            <div className="mb-4 rounded-2xl bg-sunken px-3 py-2.5 text-[15px]">
              <p className="font-semibold">สำหรับเครื่องใหม่ หรือเครื่องที่ล้างได้ — ไม่ต้องใช้คอม</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-mute">
                <li>สำรองข้อมูล แล้ว<b className="text-ink">ลบบัญชี Google ออกก่อน</b> ค่อยล้างเครื่อง (ไม่งั้นหลังล้างจะถามรหัสบัญชีเดิม)</li>
                <li>หน้า “ยินดีต้อนรับ” แตะที่ว่างบนจอจุดเดิม 6 ครั้ง กล้องสแกน QR จะเปิด (ต่อ Wi‑Fi ถ้าเครื่องถาม)</li>
                <li>เลือกชื่อลูก กด “สร้าง QR” แล้วสแกน</li>
              </ol>
              <p className="mt-2 text-sm text-mute">
                แบบนี้กันได้มากกว่า (กันล้างเครื่อง กันเซฟโหมด) แต่ต้องล้างเครื่อง — เครื่องที่ใช้อยู่แล้วเลือก “ติดตั้งจากเว็บ”
              </p>
            </div>
          ) : (
            <div className="mb-4 rounded-2xl bg-sunken px-3 py-2.5 text-[15px]">
              <p className="font-semibold">ใช้กับเครื่องที่ใช้อยู่ได้เลย ไม่ต้องล้างเครื่อง ไม่ต้องใช้คอม</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-mute">
                <li>
                  บนมือถือลูก สแกน QR นี้ด้วยกล้อง (หรือเปิดลิงก์) เพื่อดาวน์โหลดแอป “ล็อคจอ”
                  {app && (
                    <span className="mt-2 flex items-center gap-3">
                      {downloadQr && <img src={downloadQr} alt="QR ดาวน์โหลดแอปล็อคจอ" className="size-28 shrink-0 rounded-xl border-2 border-line bg-white" />}
                      <span className="min-w-0 text-sm">
                        <a href={apkUrl} className="block break-all font-semibold text-ink underline">
                          {apkUrl}
                        </a>
                        <button type="button" className="btn btn-soft mt-1.5 min-h-9 px-3 text-sm" onClick={copyLink}>
                          คัดลอกลิงก์
                        </button>
                      </span>
                    </span>
                  )}
                </li>
                <li>เปิดไฟล์ที่โหลดมาเพื่อติดตั้ง — ถ้าเครื่องถาม ให้อนุญาต “ติดตั้งแอปที่ไม่รู้จัก” ให้เบราว์เซอร์</li>
                <li>
                  เปิดแอป แล้วเปิดสิทธิ์ตามรายการในแอปให้ครบ: <b className="text-ink">ผู้ดูแลอุปกรณ์ · การช่วยเหลือพิเศษ · ดูการใช้งาน</b>
                </li>
                <li>เลือกชื่อลูกด้านล่าง กด “ขอรหัสจับคู่” แล้วใส่รหัสในแอป</li>
              </ol>
              <p className="mt-2 text-sm text-mute">
                Android 13 ขึ้นไป: ถ้าสวิตช์ “การช่วยเหลือพิเศษ” กดไม่ได้ ให้เข้าหน้าข้อมูลแอป → ⋮ → “อนุญาตการตั้งค่าที่จำกัด” ก่อน (ในแอปมีปุ่มพาไป)
              </p>
            </div>
          )}
          <p className="label">มือถือของใคร</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {data.kids.map((k) => (
              <button
                key={k.id}
                onClick={() => setKidId(k.id)}
                aria-pressed={kidId === k.id}
                className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 ${kidId === k.id ? 'bg-purple-600 text-on-primary' : 'bg-sunken'}`}
              >
                <Avatar kid={k} size={32} />
                <span className="font-semibold">{k.name}</span>
              </button>
            ))}
          </div>
          {app === null && <p className="mb-2 text-sm text-bad">ยังไม่มีไฟล์แอปบนเซิร์ฟเวอร์ — ติดตั้งแอปเองแล้วใช้ “ขอรหัสจับคู่” ไปก่อน</p>}
          <button
            className="btn btn-primary w-full"
            onClick={getCode}
            disabled={!kidId || busy || (method === 'qr' && !app)}
          >
            {method === 'qr' ? 'สร้าง QR' : 'ขอรหัสจับคู่'}
          </button>
        </div>
      ) : (
        <div className="pb-4 text-center">
          <p className="text-mute">ใส่รหัสนี้ในแอปบนมือถือของ{kid?.name}</p>
          <p className="my-3 font-bold tabular tracking-[0.25em] text-5xl">{pair.code}</p>
          {left > 0 ? (
            <p className="text-sm text-mute">หมดอายุใน {countdown} นาที · ใช้ได้ครั้งเดียว</p>
          ) : (
            <button className="btn btn-soft mt-1" onClick={getCode} disabled={busy}>
              รหัสหมดอายุ ขอใหม่
            </button>
          )}
          <p className="mt-4 rounded-2xl bg-sunken px-3 py-2.5 text-left text-sm text-mute">
            ที่อยู่เซิร์ฟเวอร์ในแอป: <span className="font-semibold text-ink">{window.location.origin}</span>
            <br />
            ตั้ง Device Owner ด้วย ADB เองก็ใช้รหัสนี้ได้เหมือนกัน
          </p>
        </div>
      )}
    </Sheet>
  );
}
