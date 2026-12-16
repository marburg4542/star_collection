import { lazy, Suspense, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useStore } from './lib/store.jsx';
import { useNewVersion } from './lib/update.js';
import { Spinner, Star } from './components/ui.jsx';
import Setup from './pages/Setup.jsx';
import FamilyCode from './pages/FamilyCode.jsx';
import Home from './pages/Home.jsx';
import KidPage from './pages/KidPage.jsx';
import { KidGate } from './components/KidGate.jsx';

/**
 * โหมดผู้ปกครองและเกม แยกไฟล์ โหลดเมื่อเปิดหน้านั้น — หน้าแรก/หน้าเด็กเปิดเร็วขึ้น
 * เปิดแอปค้างไว้ข้าม deploy แล้วไฟล์ชุดเก่าหายไป → โหลดหน้าใหม่ครั้งเดียว (กันวนด้วย sessionStorage)
 */
function page(loader, name = 'default') {
  return lazy(() =>
    loader()
      .then((m) => {
        sessionStorage.removeItem('chunk-reload');
        return { default: m[name] };
      })
      .catch((err) => {
        if (sessionStorage.getItem('chunk-reload')) throw err;
        sessionStorage.setItem('chunk-reload', '1');
        window.location.reload();
        return new Promise(() => {});
      }),
  );
}
const ParentLayout = page(() => import('./pages/parent/ParentLayout.jsx'));
const Give = page(() => import('./pages/parent/Give.jsx'));
const Requests = page(() => import('./pages/parent/Requests.jsx'));
const History = page(() => import('./pages/parent/History.jsx'));
const Manage = page(() => import('./pages/parent/Manage.jsx'));
const Phones = page(() => import('./pages/parent/Phones.jsx'));
const VocabSetPage = page(() => import('./pages/parent/Vocab.jsx'), 'VocabSetPage');
const VocabPlay = page(() => import('./pages/VocabPlay.jsx'));
const MathPop = page(() => import('./pages/MathPop.jsx'));
const ScaleGame = page(() => import('./pages/ScaleGame.jsx'));
const ShopGame = page(() => import('./pages/ShopGame.jsx'));
const VocabGame = page(() => import('./pages/Games.jsx'), 'VocabGame');

export default function App() {
  return (
    <>
      <Toaster
        position="top-center"
        containerStyle={{ top: 'max(env(safe-area-inset-top), 12px)' }}
        toastOptions={{
          style: {
            background: 'var(--color-card)',
            color: 'var(--color-ink)',
            border: '2px solid var(--color-line)',
            boxShadow: 'var(--toast-shadow)',
            borderRadius: 'var(--toast-radius)',
            fontFamily: 'inherit',
            fontWeight: 600,
          },
          success: { iconTheme: { primary: '#1e9466', secondary: '#ffffff' } },
          error: { iconTheme: { primary: '#d93d63', secondary: '#ffffff' } },
        }}
      />
      <UpdateBanner />
      <Screens />
    </>
  );
}

/** แอปที่เปิดค้างไว้ตอนมีอัปเดต — ให้กดโหลดใหม่เอง ไม่โหลดให้อัตโนมัติ เผื่อกำลังกรอกอะไรค้างอยู่ */
function UpdateBanner() {
  const latest = useNewVersion();
  const [dismissed, setDismissed] = useState(null);
  if (!latest || latest === dismissed) return null;
  return (
    <div role="status" className="pad-top sticky top-0 z-40 flex items-center justify-center gap-3 bg-purple-600 px-4 pb-2 text-sm font-semibold text-on-primary">
      <span>✨ สะสมดาวมีรุ่นใหม่</span>
      <button className="update-btn rounded-full bg-white px-3.5 py-1 text-purple-700" onClick={() => window.location.reload()}>
        โหลดใหม่
      </button>
      <button className="-my-2 -mr-2 grid size-10 place-items-center text-base text-on-primary/80" aria-label="ไว้ทีหลัง" onClick={() => setDismissed(latest)}>
        ✕
      </button>
    </div>
  );
}

function Screens() {
  const { status, data, online } = useStore();
  if (!status) return <Spinner />;
  if (status.error) return <Offline />;
  if (!status.setup) return <Setup />;
  if (!status.device) return <FamilyCode />;
  if (!data) return online ? <Spinner /> : <Offline />;
  return (
    <>
      {!online && (
        <div className="pad-top sticky top-0 z-40 bg-bad/90 px-4 pb-1.5 text-center text-sm font-semibold text-white">
          ออฟไลน์อยู่ — ข้อมูลอาจไม่ใช่ล่าสุด
        </div>
      )}
      <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/" element={<Home />} />
        {/* หน้าของเด็ก — เด็กที่ตั้งรหัสไว้ต้องใส่รหัสก่อน */}
        <Route path="/kid/:id" element={<KidGate />}>
          <Route index element={<KidPage />} />
          <Route path="vocab/:setId" element={<VocabPlay />} />
          <Route path="games/vocab" element={<VocabGame />} />
          <Route path="games/math" element={<MathPop />} />
          <Route path="games/scale" element={<ScaleGame />} />
          <Route path="games/shop" element={<ShopGame />} />
        </Route>
        <Route path="/parent" element={<ParentLayout />}>
          <Route index element={<Give />} />
          <Route path="requests" element={<Requests />} />
          <Route path="phones" element={<Phones />} />
          <Route path="history" element={<History />} />
          <Route path="manage" element={<Manage />} />
          <Route path="vocab/:id" element={<VocabSetPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </>
  );
}

function Offline() {
  return (
    <div className="grid min-h-dvh place-items-center p-8 text-center">
      <div>
        <Star size={56} dim className="mx-auto mb-4" />
        <p className="text-xl font-bold">เชื่อมต่อไม่ได้</p>
        <p className="mt-2 text-mute">ตรวจอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง</p>
        <button className="btn btn-primary mt-6" onClick={() => window.location.reload()}>
          ลองใหม่
        </button>
      </div>
    </div>
  );
}
