import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export function isStandaloneMode(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isIosSafari(): boolean {
  const ua = window.navigator.userAgent;
  return /iP(ad|hone|od)/i.test(ua) && /WebKit/i.test(ua) && !/CriOS|FxiOS/i.test(ua);
}

export function initPWA(onOfflineChange?: (offline: boolean) => void) {
  installed = isStandaloneMode();

  if (import.meta.env.DEV) {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        for (const r of regs) void r.unregister();
      }).catch(() => {});
    }
    if ('caches' in window) {
      caches.keys().then((keys) => {
        for (const k of keys) {
          if (/workbox|precache/i.test(k)) void caches.delete(k);
        }
      }).catch(() => {});
    }
  } else {
    try {
      registerSW({
        immediate: true,
        onOfflineReady() {
          notify();
        },
        onNeedRefresh() {
          notify();
        },
      });
    } catch {
      // SW registration unsupported in this context
    }
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });

  const emitNet = () => onOfflineChange?.(!navigator.onLine);
  window.addEventListener('online', emitNet);
  window.addEventListener('offline', emitNet);
  emitNet();
}

export function createPWAInstallNode(
  openDialog: (title: string, nodes: HTMLElement[]) => void,
  closeDialog: () => void,
  toast: (msg: string) => void,
): HTMLElement {
  const box = document.createElement('div');
  box.className = 'pwa-install-card';

  const render = () => {
    box.textContent = '';
    if (installed || isStandaloneMode()) {
      const done = document.createElement('p');
      done.className = 'sub';
      done.textContent = 'ติดตั้งแอป สวนผักพิกเซล บนอุปกรณ์เรียบร้อยแล้ว พร้อมเล่นแบบเต็มจอและโหมดออฟไลน์';
      box.append(done);
      return;
    }

    const row = document.createElement('div');
    row.className = 'row';
    const status = document.createElement('span');
    status.className = 'sub';
    status.style.flex = '1';

    if (deferredPrompt) {
      status.textContent = 'ติดตั้งเกมไว้บนหน้าจอหลักเพื่อเข้าเล่นเร็วขึ้นและเล่นออฟไลน์ได้';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small';
      btn.textContent = 'ติดตั้งแอป';
      btn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          installed = true;
          deferredPrompt = null;
          toast('ติดตั้งแอป สวนผักพิกเซล สำเร็จ!');
        }
        render();
      });
      row.append(status, btn);
    } else if (isIosSafari()) {
      status.textContent = 'ใช้งานบน iPhone/iPad: เพิ่มลงหน้าจอโฮมเพื่อเปิดแบบเต็มจอ';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn alt small';
      btn.textContent = 'วิธีติดตั้ง (iOS)';
      btn.addEventListener('click', () => {
        const guide = document.createElement('div');
        const p1 = document.createElement('p');
        p1.textContent = '1. แตะปุ่มแชร์ (สี่เหลี่ยมมีลูกศรชี้ขึ้น) ที่แถบด้านล่างของ Safari';
        const p2 = document.createElement('p');
        p2.textContent = '2. เลื่อนลงแล้วเลือก "เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen)';
        const p3 = document.createElement('p');
        p3.textContent = '3. กด "เพิ่ม" เพื่อใช้งานแอป สวนผักพิกเซล เต็มหน้าจอ';
        const ok = document.createElement('button');
        ok.type = 'button';
        ok.className = 'btn';
        ok.textContent = 'เข้าใจแล้ว';
        ok.addEventListener('click', closeDialog);
        guide.append(p1, p2, p3, ok);
        openDialog('วิธีติดตั้งบน iOS Safari', [guide]);
      });
      row.append(status, btn);
    } else {
      status.textContent = navigator.onLine
        ? 'รองรับ PWA: ติดตั้งผ่านไอคอนติดตั้งในแถบที่อยู่ของเบราว์เซอร์ได้'
        : 'กำลังใช้งานแบบออฟไลน์ ข้อมูลถูกบันทึกในเครื่องแล้ว';
      row.append(status);
    }
    box.append(row);
  };

  listeners.add(render);
  render();
  return box;
}
