// หน้า "มือถือ": ค่าคงที่และตัวช่วยที่หลายส่วนใช้ร่วมกัน
import { useState } from 'react';
import toast from 'react-hot-toast';

export const LOCK = {
  manual: { icon: '🔒', text: 'ผู้ปกครองล็อคไว้' },
  bedtime: { icon: '😴', text: 'เวลานอน' },
  limit: { icon: '⌛', text: 'หมดเวลาเล่นวันนี้' },
  tamper: { icon: '⚠️', text: 'สิทธิ์ในเครื่องถูกปิด ต้องให้ผู้ปกครองแก้' },
};
export const GRANT_CHOICES = [15, 30, 60, 120];
// สิทธิ์ที่ต้องมีเพื่อคุมเครื่องได้ (ตรงกับฝั่งเซิร์ฟเวอร์) — แบบ Device Owner ระบบกันส่วนอื่นไว้ให้แล้ว
// autoTime มาจากแอป 2.9+ เท่านั้น — รุ่นเก่าไม่ส่งค่านี้ จึงนับว่าหายเฉพาะเมื่อเป็น false จริงๆ
export const REQUIRED = { owner: ['usage'], standard: ['admin', 'accessibility', 'usage', 'autoTime'] };
export const PROTECTION_NAMES = { admin: 'ผู้ดูแลอุปกรณ์', accessibility: 'การช่วยเหลือพิเศษ', usage: 'สิทธิ์ดูการใช้งาน', autoTime: 'เวลาอัตโนมัติ' };
export const MODE = { owner: '🛡️ แบบเข้ม', standard: '📲 แบบปกติ' };
export const SILENT_MS = 60 * 60 * 1000;
/** 🔋 64% · ⚡ ชาร์จอยู่ · 🪫 แบตใกล้หมด (แอป 2.5+ ส่งมากับรายงาน) */
export const batteryText = (b) => `${b.charging ? '⚡' : b.level <= 15 ? '🪫' : '🔋'} ${b.level}%`;

/** a เก่ากว่า b ไหม — เทียบทีละส่วน (2.10 ใหม่กว่า 2.9) */
export function olderVersion(a, b) {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff) return diff < 0;
  }
  return false;
}

export function useAction(onDone, onClose) {
  const [busy, setBusy] = useState(false);
  const run = async (fn, message) => {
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
  };
  return [busy, run];
}
