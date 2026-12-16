import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../lib/api.js';
import { useStore } from '../../lib/store.jsx';
import { usePush } from '../../lib/push.js';
import { AVATARS, CATEGORIES, EARN_EMOJIS, KID_COLORS, PENALTY_EMOJIS, REWARD_EMOJIS, SEVERITY } from '../../lib/constants.js';
import { duration } from '../../lib/format.js';
import { Avatar, EmojiPicker, Segmented, Sheet, StarCount, Stepper } from '../../components/ui.jsx';
import { Confirm } from '../../components/Feedback.jsx';
import { MODES, THEMES, useTheme } from '../../lib/theme.js';
import { AddButton, EditorSheet, Row } from '../../components/Editor.jsx';
import { GamesTab } from './Games.jsx';

const TABS = [
  { value: 'kids', label: 'เด็กๆ' },
  { value: 'activities', label: 'ดี/ผิด' },
  { value: 'rewards', label: 'รางวัล' },
  { value: 'games', label: 'เกม' },
  { value: 'system', label: 'ระบบ' },
];

export default function Manage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab') === 'vocab' ? 'games' : params.get('tab'); // ลิงก์แจ้งเตือนเก่า
  const tab = TABS.some((t) => t.value === asked) ? asked : 'kids';
  const autoAdd = params.get('add') === '1';

  return (
    <div>
      <Segmented value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} options={TABS} />
      <div className="mt-5">
        {tab === 'kids' && <KidsTab autoAdd={autoAdd} />}
        {tab === 'activities' && <ActivitiesTab />}
        {tab === 'rewards' && <RewardsTab />}
        {tab === 'games' && <GamesTab />}
        {tab === 'system' && <SystemTab />}
      </div>
    </div>
  );
}

// ---------- เด็กๆ ----------

function KidsTab({ autoAdd }) {
  const { data } = useStore();
  const [editing, setEditing] = useState(autoAdd ? {} : null);
  return (
    <section>
      {data.kids.length > 0 && (
        <ul className="card divide-y divide-hair rounded-2xl">
          {data.kids.map((k) => (
            <Row key={k.id} onClick={() => setEditing(k)} left={<Avatar kid={k} size={42} />} title={k.name} right={<StarCount value={k.balance} size={18} />} />
          ))}
        </ul>
      )}
      {data.kids.length === 0 && <p className="px-1 pb-1 text-mute">เริ่มจากเพิ่มรายชื่อเด็กในบ้านก่อน — ใส่ชื่อเล่น เลือกรูปสัตว์และสีประจำตัว</p>}
      <AddButton onClick={() => setEditing({})}>เพิ่มเด็ก</AddButton>
      <KidEditor kid={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function KidEditor({ kid, onClose }) {
  const { data } = useStore();
  const navigate = useNavigate();
  const isNew = !kid?.id;
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [color, setColor] = useState('sky');
  const [pinInput, setPinInput] = useState('');
  const [removePin, setRemovePin] = useState(false);
  const hasPin = !!kid?.hasPin;

  useEffect(() => {
    if (!kid) return;
    setPinInput('');
    setRemovePin(false);
    const used = new Set(data.kids.map((k) => k.avatar));
    setName(kid.name ?? '');
    setAvatar(kid.avatar ?? AVATARS.find((a) => !used.has(a)) ?? AVATARS[0]);
    setColor(kid.color ?? Object.keys(KID_COLORS)[data.kids.length % 6]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kid]);

  return (
    <EditorSheet
      open={!!kid}
      title={isNew ? 'เพิ่มเด็ก' : `แก้ไข ${kid?.name}`}
      onClose={() => {
        onClose();
        navigate('/parent/manage?tab=kids', { replace: true });
      }}
      onSave={async () => {
        if (pinInput && pinInput.length !== 4) throw new Error('รหัสต้องเป็นตัวเลข 4 หลัก');
        const body = { name, avatar, color };
        const id = isNew ? (await api.post('/api/parent/kids', body)).id : kid.id;
        if (!isNew) await api.put(`/api/parent/kids/${id}`, body);
        if (pinInput) await api.put(`/api/parent/kids/${id}/pin`, { pin: pinInput });
        else if (removePin) await api.del(`/api/parent/kids/${id}/pin`);
        toast.success(`${isNew ? `เพิ่ม${name.trim()}แล้ว` : 'บันทึกแล้ว'}${pinInput ? ' · ตั้งรหัสแล้ว' : removePin ? ' · ลบรหัสแล้ว' : ''}`);
      }}
      onDelete={isNew ? null : () => api.del(`/api/parent/kids/${kid.id}`)}
      deleteText={`ลบ ${kid?.name} ออกจากแอป — ดาวและประวัติทั้งหมดของ${kid?.name}จะหายไปด้วย กู้คืนไม่ได้`}
    >
      <div className="flex justify-center">
        <Avatar kid={{ avatar, color }} size={88} />
      </div>
      <div>
        <label className="label" htmlFor="kid-name">
          ชื่อเล่น
        </label>
        <input id="kid-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="เช่น น้องมะลิ" />
      </div>
      <div>
        <span className="label">สีประจำตัว</span>
        <div className="flex gap-2">
          {Object.entries(KID_COLORS).map(([key, c]) => (
            <button
              type="button"
              key={key}
              onClick={() => setColor(key)}
              aria-label={c.label}
              aria-pressed={color === key}
              className={`size-10 rounded-full transition-transform ${color === key ? 'scale-110 ring-4 ring-line' : ''}`}
              style={{ background: c.hex }}
            />
          ))}
        </div>
      </div>
      <div>
        <span className="label">รูปประจำตัว</span>
        <EmojiPicker value={avatar} onChange={setAvatar} choices={AVATARS} />
      </div>
      <div>
        <label className="label" htmlFor="kid-pin">
          🔒 รหัสเข้าหน้าเด็ก (ตัวเลข 4 หลัก)
        </label>
        <input
          id="kid-pin"
          className="field tabular tracking-[0.3em]"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder={hasPin ? 'ใส่เลขใหม่ถ้าจะเปลี่ยนรหัส' : 'ไม่ตั้ง = ใครก็เข้าได้'}
          disabled={removePin}
        />
        <p className="mt-1.5 text-sm text-mute">
          {removePin
            ? 'จะลบรหัสตอนกดบันทึก — ใครก็เข้าหน้านี้ได้'
            : hasPin
              ? 'ตั้งรหัสไว้แล้ว (ดูรหัสเดิมไม่ได้ ถ้าเด็กลืมให้ตั้งใหม่)'
              : 'ตั้งแล้วต้องใส่รหัสนี้ก่อนเข้าหน้าของเด็กคนนี้ · โหมดผู้ปกครองเข้าได้เสมอ'}
        </p>
        {hasPin && (
          <button
            type="button"
            className="mt-1 text-sm font-semibold text-bad underline-offset-2 hover:underline"
            onClick={() => {
              setRemovePin((r) => !r);
              setPinInput('');
            }}
          >
            {removePin ? 'ไม่ลบแล้ว' : 'ลบรหัส'}
          </button>
        )}
      </div>
    </EditorSheet>
  );
}

// ---------- ทำดี / ทำผิด ----------

function ActivitiesTab() {
  const { data } = useStore();
  const [kind, setKind] = useState('earn');
  const [editing, setEditing] = useState(null);
  const items = data.activities.filter((a) => a.kind === kind);
  const groups = kind === 'earn' ? [[null, items]] : Object.keys(SEVERITY).map((s) => [s, items.filter((a) => a.severity === s)]);

  return (
    <section>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'earn', label: '😊 ทำดี (ได้ดาว)' },
          { value: 'penalty', label: '😣 ทำผิด (หักดาว)' },
        ]}
      />
      {groups.map(([sev, list]) => (
        <div key={sev ?? 'earn'} className="mt-4">
          {sev && (
            <h3 className="mb-2 flex items-center gap-2 px-1 font-bold" style={{ color: SEVERITY[sev].hex }}>
              <span className="size-3 rounded-full" style={{ background: SEVERITY[sev].hex }} />
              ความผิด{SEVERITY[sev].label}
            </h3>
          )}
          {list.length > 0 ? (
            <ul className="card divide-y divide-hair rounded-2xl">
              {list.map((a) => (
                <Row
                  key={a.id}
                  onClick={() => setEditing(a)}
                  left={<span className="w-9 text-center text-2xl">{a.emoji}</span>}
                  title={a.name}
                  right={
                    <span className={`font-bold tabular ${kind === 'earn' ? 'text-good' : 'text-bad'}`}>
                      {kind === 'earn' ? '+' : '−'}
                      {a.stars}
                    </span>
                  }
                />
              ))}
            </ul>
          ) : (
            <p className="px-1 text-sm text-mute">ยังไม่มีรายการ</p>
          )}
        </div>
      ))}
      <AddButton onClick={() => setEditing({ kind, severity: 'medium' })}>{kind === 'earn' ? 'เพิ่มเรื่องทำดี' : 'เพิ่มความผิด'}</AddButton>
      <ActivityEditor activity={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function ActivityEditor({ activity, onClose }) {
  const isNew = !activity?.id;
  const earn = activity?.kind === 'earn';
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [stars, setStars] = useState(1);
  const [severity, setSeverity] = useState('medium');

  useEffect(() => {
    if (!activity) return;
    setName(activity.name ?? '');
    setEmoji(activity.emoji ?? (activity.kind === 'earn' ? '⭐' : '⚠️'));
    setStars(activity.stars ?? (activity.kind === 'earn' ? 1 : 2));
    setSeverity(activity.severity ?? 'medium');
  }, [activity]);

  return (
    <EditorSheet
      open={!!activity}
      title={isNew ? (earn ? 'เพิ่มเรื่องทำดี' : 'เพิ่มความผิด') : 'แก้ไขรายการ'}
      onClose={onClose}
      onSave={async () => {
        const body = { kind: activity.kind, name, emoji, stars, severity: earn ? undefined : severity };
        if (isNew) await api.post('/api/parent/activities', body);
        else await api.put(`/api/parent/activities/${activity.id}`, body);
        toast.success('บันทึกแล้ว');
      }}
      onDelete={isNew ? null : () => api.del(`/api/parent/activities/${activity.id}`)}
      deleteText={`ลบ "${activity?.name}" ออกจากรายการ — ประวัติดาวที่เคยให้ไปแล้วยังอยู่ครบ`}
    >
      <div>
        <label className="label" htmlFor="act-name">
          {earn ? 'ทำดีอะไร' : 'ทำผิดอะไร'}
        </label>
        <input id="act-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </div>
      <div>
        <span className="label">{earn ? 'ได้กี่ดาว' : 'หักกี่ดาว'}</span>
        <Stepper value={stars} onChange={setStars} />
      </div>
      {!earn && (
        <div>
          <span className="label">ความร้ายแรง</span>
          <div className="flex gap-2">
            {Object.entries(SEVERITY).map(([key, info]) => (
              <button
                type="button"
                key={key}
                onClick={() => setSeverity(key)}
                aria-pressed={severity === key}
                className="flex-1 rounded-full border-2 py-2 font-semibold"
                style={severity === key ? { borderColor: info.hex, background: `${info.hex}26`, color: info.hex } : { borderColor: 'transparent', background: 'var(--color-sunken)' }}
              >
                {info.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <span className="label">อีโมจิ</span>
        <EmojiPicker value={emoji} onChange={setEmoji} choices={earn ? EARN_EMOJIS : PENALTY_EMOJIS} />
      </div>
    </EditorSheet>
  );
}

// ---------- ของรางวัล ----------

function RewardsTab() {
  const { data } = useStore();
  const [editing, setEditing] = useState(null);
  const [rateOpen, setRateOpen] = useState(false);
  const rate = data.moneyRate ?? 1;
  return (
    <section>
      <ul className="card mb-4 rounded-2xl">
        <Row
          onClick={() => setRateOpen(true)}
          left={<span className="w-9 text-center text-2xl">💵</span>}
          title="แลกเป็นเงิน"
          sub={rate ? `1 ดาว = ${rate} บาท · เด็กกรอกจำนวนเอง` : 'ปิดอยู่ — เด็กแลกเป็นเงินไม่ได้'}
        />
      </ul>
      <MoneyRateSheet open={rateOpen} rate={rate} onClose={() => setRateOpen(false)} />
      <p className="mb-3 px-1 text-sm text-mute">เรียงจากดาวน้อยไปมาก — ของยิ่งแพง ยิ่งต้องใช้ดาวเยอะ</p>
      {data.rewards.length > 0 && (
        <ul className="card divide-y divide-hair rounded-2xl">
          {data.rewards.map((r) => (
            <Row
              key={r.id}
              onClick={() => setEditing(r)}
              left={<span className="w-9 text-center text-2xl">{r.emoji}</span>}
              title={r.name}
              sub={`${CATEGORIES[r.category]?.label}${r.minutes ? ` · 📱 +${duration(r.minutes * 60)}` : ''}${r.category === 'money' ? ' · ไม่แสดงในหน้าเด็ก' : ''}`}
              right={<StarCount value={r.cost} size={18} />}
            />
          ))}
        </ul>
      )}
      <AddButton onClick={() => setEditing({ category: 'snack' })}>เพิ่มของรางวัล</AddButton>
      <RewardEditor reward={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function MoneyRateSheet({ open, rate, onClose }) {
  const [on, setOn] = useState('on');
  const [value, setValue] = useState(1);
  useEffect(() => {
    if (!open) return;
    setOn(rate ? 'on' : 'off');
    setValue(rate || 1);
  }, [open, rate]);

  return (
    <EditorSheet
      open={open}
      title="แลกเป็นเงิน"
      onClose={onClose}
      onSave={async () => {
        await api.put('/api/parent/money-rate', { rate: on === 'on' ? value : 0 });
        toast.success('บันทึกแล้ว');
      }}
    >
      <Segmented
        value={on}
        onChange={setOn}
        options={[
          { value: 'on', label: 'เปิด' },
          { value: 'off', label: 'ปิด' },
        ]}
      />
      {on === 'on' ? (
        <div>
          <span className="label">1 ดาว = กี่บาท</span>
          <Stepper value={value} onChange={setValue} min={1} max={1000} />
          <p className="mt-1.5 text-sm text-mute">
            เด็กกรอกจำนวนเงินเองได้ไม่เกินดาวที่มี เช่น มี 30 ดาว ขอได้สูงสุด {(30 * value).toLocaleString()} บาท · ผู้ปกครองต้องอนุมัติก่อนเหมือนรางวัลอื่น
          </p>
        </div>
      ) : (
        <p className="text-sm text-mute">หน้าเด็กจะไม่มีการ์ดแลกเป็นเงิน คำขอที่ส่งมาแล้วยังอนุมัติได้ตามปกติ</p>
      )}
      <p className="text-sm text-mute">ของรางวัลหมวดเงินแบบราคาตายตัวจะไม่แสดงในหน้าเด็ก แต่ยังใช้ตอนผู้ปกครองกด "แลกให้" ได้</p>
    </EditorSheet>
  );
}

function RewardEditor({ reward, onClose }) {
  const isNew = !reward?.id;
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🎁');
  const [category, setCategory] = useState('snack');
  const [cost, setCost] = useState(5);
  const [minutes, setMinutes] = useState(30);

  useEffect(() => {
    if (!reward) return;
    setName(reward.name ?? '');
    setEmoji(reward.emoji ?? '🎁');
    setCategory(reward.category ?? 'snack');
    setCost(reward.cost ?? 5);
    setMinutes(reward.minutes ?? 30);
  }, [reward]);

  return (
    <EditorSheet
      open={!!reward}
      title={isNew ? 'เพิ่มของรางวัล' : 'แก้ไขของรางวัล'}
      onClose={onClose}
      onSave={async () => {
        const body = { name, emoji, category, cost, minutes: category === 'screen' ? minutes : undefined };
        if (isNew) await api.post('/api/parent/rewards', body);
        else await api.put(`/api/parent/rewards/${reward.id}`, body);
        toast.success('บันทึกแล้ว');
      }}
      onDelete={isNew ? null : () => api.del(`/api/parent/rewards/${reward.id}`)}
      deleteText={`ลบ "${reward?.name}" — คำขอที่รออนุมัติอยู่ยังอนุมัติได้ตามปกติ`}
    >
      <div>
        <label className="label" htmlFor="reward-name">
          ของรางวัล
        </label>
        <input id="reward-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="เช่น ไอติม 1 แท่ง" />
      </div>
      <div>
        <span className="label">หมวด</span>
        <div className="flex flex-wrap gap-2">
          {Object.entries(CATEGORIES).map(([key, c]) => (
            <button
              type="button"
              key={key}
              onClick={() => setCategory(key)}
              aria-pressed={category === key}
              className={`rounded-full px-3 py-1.5 text-[15px] font-semibold ${category === key ? 'bg-purple-600 text-on-primary' : 'bg-sunken'}`}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </div>
      {category === 'screen' && (
        <div>
          <span className="label">ได้เวลาเล่นมือถือเพิ่มกี่นาที</span>
          <Stepper value={minutes} onChange={setMinutes} min={5} max={1440} step={5} />
          <p className="mt-1.5 text-sm text-mute">อนุมัติแล้วมือถือของลูกได้เวลาเพิ่ม {duration(minutes * 60)} ทันที (เฉพาะวันนั้น)</p>
        </div>
      )}
      <div>
        <span className="label">ใช้กี่ดาว</span>
        <Stepper value={cost} onChange={setCost} max={100000} />
      </div>
      <div>
        <span className="label">อีโมจิ</span>
        <EmojiPicker value={emoji} onChange={setEmoji} choices={REWARD_EMOJIS} />
      </div>
    </EditorSheet>
  );
}

// ---------- ระบบ ----------

function SystemTab() {
  const { data, loadStatus } = useStore();
  const push = usePush({ role: 'parent' }, data.pushKey);
  const { theme, mode, setTheme, setMode } = useTheme();
  const [pinOpen, setPinOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <section className="space-y-3">
      <div className="card rounded-2xl p-4">
        <p className="font-bold">🎨 ธีมของแอป</p>
        <p className="mt-1 text-sm text-mute">เลือกแยกแต่ละเครื่อง — เครื่องอื่นไม่เปลี่ยนตาม</p>
        <Segmented className="mt-3" value={theme} onChange={setTheme} options={THEMES} />
        {theme === 'minimal' && <Segmented className="mt-2" value={mode} onChange={setMode} options={MODES} />}
      </div>

      <div className="card rounded-2xl p-4">
        <p className="font-bold">🔔 แจ้งเตือนเมื่อเด็กขอแลกรางวัล</p>
        <p className="mt-1 text-sm text-mute">เปิดบนเครื่องของผู้ปกครองแต่ละคน (เปิดได้หลายเครื่อง)</p>
        {push.needsInstall ? (
          <p className="mt-2 text-sm text-purple-600">บน iPhone/iPad ต้องเพิ่มแอปไว้บนหน้าจอโฮม แล้วเปิดจากไอคอนก่อน</p>
        ) : !push.supported ? (
          <p className="mt-2 text-sm text-mute">เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน</p>
        ) : (
          <button
            className={`btn mt-3 w-full ${push.on ? 'btn-soft' : 'btn-primary'}`}
            disabled={push.busy}
            onClick={async () => {
              try {
                toast.success((await push.toggle()) === 'on' ? 'เปิดแจ้งเตือนแล้ว' : 'ปิดแจ้งเตือนแล้ว');
              } catch (err) {
                toast.error(err.message);
              }
            }}
          >
            {push.on ? '🔕 ปิดแจ้งเตือนบนเครื่องนี้' : '🔔 เปิดแจ้งเตือนบนเครื่องนี้'}
          </button>
        )}
      </div>

      <ul className="card divide-y divide-hair rounded-2xl">
          <Row onClick={() => setPinOpen(true)} left={<span className="w-9 text-center text-2xl">🔢</span>} title="เปลี่ยน PIN ผู้ปกครอง" />
          <Row
            onClick={() => setCodeOpen(true)}
            left={<span className="w-9 text-center text-2xl">🏠</span>}
            title="เปลี่ยนรหัสครอบครัว"
            sub="ทุกเครื่องต้องใส่รหัสใหม่ (ยกเว้นเครื่องนี้)"
          />
          <Row onClick={() => setLogoutOpen(true)} left={<span className="w-9 text-center text-2xl">🚪</span>} title="ออกจากระบบบนเครื่องนี้" sub="ต้องใส่รหัสครอบครัวใหม่" />
      </ul>

      <PinSheet open={pinOpen} onClose={() => setPinOpen(false)} />
      <FamilyCodeSheet open={codeOpen} onClose={() => setCodeOpen(false)} />
      <Confirm
        open={logoutOpen}
        title="ออกจากระบบบนเครื่องนี้?"
        confirmLabel="ออกจากระบบ"
        danger
        onClose={() => setLogoutOpen(false)}
        onConfirm={async () => {
          await api.post('/api/device/logout');
          await loadStatus();
        }}
      >
        เครื่องนี้จะกลับไปหน้าใส่รหัสครอบครัว ข้อมูลดาวไม่หาย
      </Confirm>
    </section>
  );
}

function PinSheet({ open, onClose }) {
  const { loadStatus } = useStore();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) [setCurrent, setNext, setAgain].forEach((f) => f(''));
  }, [open]);

  async function submit(e) {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(next)) return toast.error('PIN ใหม่ต้องเป็นตัวเลข 4–8 หลัก');
    if (next !== again) return toast.error('PIN ใหม่ทั้งสองช่องไม่ตรงกัน');
    setBusy(true);
    try {
      await api.put('/api/parent/pin', { currentPin: current, newPin: next });
      toast.success('เปลี่ยน PIN แล้ว');
      loadStatus(); // แป้น PIN หน้าแรกต้องรู้ความยาวใหม่
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  const pinField = (id, label, value, set) => (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="field text-center tracking-[0.4em]"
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
    <Sheet open={open} onClose={onClose} title="เปลี่ยน PIN ผู้ปกครอง">
      <form onSubmit={submit} className="space-y-4 pb-3">
        {pinField('pin-current', 'PIN เดิม', current, setCurrent)}
        <div className="grid grid-cols-2 gap-3">
          {pinField('pin-new', 'PIN ใหม่', next, setNext)}
          {pinField('pin-again', 'PIN ใหม่อีกครั้ง', again, setAgain)}
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          เปลี่ยน PIN
        </button>
      </form>
    </Sheet>
  );
}

function FamilyCodeSheet({ open, onClose }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setCode('');
  }, [open]);

  async function submit(e) {
    e.preventDefault();
    if (code.trim().length < 6) return toast.error('รหัสครอบครัวต้องยาวอย่างน้อย 6 ตัวอักษร');
    setBusy(true);
    try {
      await api.put('/api/parent/family-code', { familyCode: code });
      toast.success('เปลี่ยนรหัสครอบครัวแล้ว — เครื่องอื่นต้องใส่รหัสใหม่');
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="เปลี่ยนรหัสครอบครัว">
      <form onSubmit={submit} className="space-y-4 pb-3">
        <p className="text-mute">ทุกเครื่องที่ใช้อยู่ (ยกเว้นเครื่องนี้) จะต้องใส่รหัสใหม่ — ใช้ตอนรหัสหลุดไปถึงคนนอก</p>
        <input className="field" value={code} onChange={(e) => setCode(e.target.value)} placeholder="รหัสครอบครัวใหม่ (6 ตัวอักษรขึ้นไป)" aria-label="รหัสครอบครัวใหม่" autoComplete="off" />
        <button className="btn btn-primary w-full" disabled={busy}>
          เปลี่ยนรหัส
        </button>
      </form>
    </Sheet>
  );
}
