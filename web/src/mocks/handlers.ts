import { http, HttpResponse } from 'msw';

// Standard NanoKVM API envelope.
const ok = (data: unknown = null) => HttpResponse.json({ code: 0, msg: 'success', data });

// A fake desktop frame so the screen area shows something during the UI demo.
const demoScreen = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <rect width="1280" height="720" fill="#1e293b"/>
  <text x="640" y="330" fill="#94a3b8" font-family="sans-serif" font-size="42" text-anchor="middle">NanoKVM — Mock Demo</text>
  <text x="640" y="385" fill="#64748b" font-family="sans-serif" font-size="22" text-anchor="middle">No real host connected (UI preview only)</text>
  <rect x="0" y="680" width="1280" height="40" fill="#0f172a"/>
  <circle cx="28" cy="700" r="10" fill="#3b82f6"/>
</svg>`;

// Mock handlers cover the endpoints the desktop UI calls on load so the app
// boots cleanly without a real device. A permissive catch-all returns a success
// envelope for everything else so no request errors out during the demo.
export const handlers = [
  // --- auth ---
  http.post('*/api/auth/login', () => ok({ token: 'mocked_token' })),
  http.get('*/api/auth/account', () => ok({ username: 'admin', isAuthEnabled: true })),

  // --- device / vm info ---
  http.get('*/api/vm/info', () =>
    ok({
      ips: [{ name: 'eth0', addr: '192.168.1.50', version: 'ipv4', type: 'wired' }],
      mdns: 'nanokvm.local',
      image: 'NanoKVM-Pro',
      application: '1.2.14',
      deviceKey: 'DEMO-KEY',
      pn: 'NanoKVM-Pro',
      arch: 'riscv64'
    })
  ),
  http.get('*/api/vm/hardware', () => ok({ version: 'Pro' })),
  http.get('*/api/vm/menubar', () => ok({ disabledItems: [] })),
  http.get('*/api/vm/gpio', () => ok({ pwr: true, hdd: false })),

  // --- toggles shown in Settings → Device ---
  http.get('*/api/vm/ssh', () => ok({ enabled: false })),
  http.get('*/api/vm/ssl', () => ok({ enabled: true })),
  http.get('*/api/vm/mdns', () => ok({ enabled: true })),
  http.get('*/api/vm/hdmi/capture', () => ok({ enabled: true })),
  http.get('*/api/vm/hdmi/passthrough', () => ok({ enabled: false })),
  http.get('*/api/vm/low-power', () => ok({ enabled: false })),
  http.get('*/api/vm/mouse-jiggler', () => ok({ enabled: false, mode: 'default' })),
  http.get('*/api/vm/oled', () => ok({ exist: true, type: 'ssd1306', sleep: 0 })),
  http.get('*/api/vm/ledstrip/get', () => ok({ on: false, hor: 10, ver: 5, brightness: 50 })),
  http.get('*/api/vm/hostname', () => ok({ hostname: 'nanokvm' })),
  http.get('*/api/vm/web-title', () => ok({ title: 'NanoKVM' })),

  // --- date & time ---
  http.get('*/api/vm/timezone', () => ok({ timezone: 'UTC' })),
  http.get('*/api/vm/time', () => ok({ time: new Date().toISOString() })),
  http.get('*/api/vm/time/status', () =>
    ok({ isSynchronized: true, lastSyncTime: Math.floor(Date.now() / 1000) })
  ),
  http.get('*/api/vm/lcd/time/format', () => ok({ format: '24h' })),

  // --- virtual devices / edid / scripts ---
  http.get('*/api/vm/device/virtual', () =>
    ok({
      isNetworkEnabled: true,
      isMicEnabled: false,
      mountedDisk: '',
      isEmmcExist: true,
      isSdCardExist: false
    })
  ),
  http.get('*/api/vm/edid', () => ok({ edid: '' })),
  http.get('*/api/vm/edid/custom', () => ok({ edidList: [] })),
  http.get('*/api/vm/script', () => ok({ files: [] })),

  // --- hid (paste lands here) ---
  http.get('*/api/hid/mode', () => ok({ mode: 'normal' })),
  http.get('*/api/hid/shortcuts', () => ok({ shortcuts: [] })),
  http.get('*/api/hid/shortcut/leader-key', () => ok({ key: '' })),
  http.post('*/api/hid/paste', () => ok()),

  // --- application / update ---
  http.get('*/api/application/version', () =>
    ok({ current: '1.2.14', latest: '1.2.14', hardware: 'Pro' })
  ),
  http.get('*/api/application/preview', () => ok({ enabled: false })),

  // --- extensions ---
  http.get('*/api/extensions/tailscale/status', () => ok({ status: 'notInstall' })),
  http.get('*/api/extensions/kvmadmin/status', () => ok({ status: 'notInstall' })),
  http.get('*/api/extensions/assistant/*', () => ok({ status: 'notInstall' })),

  // --- network ---
  http.get('*/api/network/wifi', () => ok({ supported: false, connected: false })),
  http.get('*/api/network/wol/mac', () => ok({ macs: [] })),
  http.get('*/api/network/static-ip', () => ok({ enabled: false, ip: '' })),

  // --- storage ---
  http.get('*/api/storage/image', () => ok({ files: [] })),
  http.get('*/api/storage/image/mounted', () => ok({ file: '' })),
  http.get('*/api/storage/download/image/enabled', () => ok({ enabled: false })),

  // --- stream: serve a placeholder frame for the MJPEG screen ---
  http.get('*/api/stream/mjpeg', () =>
    new HttpResponse(demoScreen, { headers: { 'Content-Type': 'image/svg+xml' } })
  ),

  // --- catch-all: keep the demo error-free for anything not mocked above ---
  http.get('*/api/*', () => ok({})),
  http.post('*/api/*', () => ok()),
  http.delete('*/api/*', () => ok())
];
