// Capture public UI only. No login credentials, order submission or cloud writes.
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'TaiLieu/BaoCaoDoAn/hinh-anh');
const edge = process.env.REPORT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function main() {
  await fs.mkdir(output, { recursive: true });
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'dacsan-report-browser-'));
  const browser = spawn(edge, ['--headless', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let socket;
  try {
    let port;
    for (let i = 0; i < 200; i++) {
      try { port = Number((await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); if (port) break; } catch {}
      await pause(100);
    }
    if (!port) throw Error('Browser debugging endpoint unavailable');
    const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    const page = pages.find((p) => p.type === 'page');
    socket = new WebSocket(page.webSocketDebuggerUrl); await once(socket, 'open');
    let sequence = 0; const pending = new Map();
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data); const request = pending.get(message.id);
      if (request) { pending.delete(message.id); clearTimeout(request.timer); message.error ? request.reject(Error('Browser command failed')) : request.resolve(message.result); }
    });
    function send(method, params = {}) {
      return new Promise((resolve, reject) => { const id = ++sequence; const timer = setTimeout(() => { pending.delete(id); reject(Error('Browser command timeout')); }, 90000); pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params })); });
    }
    const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
    async function wait(expression) { for (let i = 0; i < 180; i++) { if (await evaluate(expression)) return; await pause(500); } throw Error('Page readiness timeout'); }
    async function shot(name) {
      // The uploaded sample picture contains unrelated personal data. Redact in
      // this ephemeral browser only; never edit the cloud image or save it here.
      await evaluate(`(()=>{const label='<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#e1f5ee"/><text x="450" y="300" text-anchor="middle" font-family="Arial" font-size="38" fill="#0f6e56">Ảnh đã ẩn khi chụp minh chứng</text></svg>';document.querySelectorAll('.card-img img,.detail-img img,.cart-thumb img').forEach(img=>{img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(label);img.loading='eager';});})()`);
      await evaluate('document.fonts.ready'); await pause(800);
      const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await fs.writeFile(path.join(output, name), Buffer.from(result.data, 'base64'));
      console.log('Captured public UI: ' + name);
    }
    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1050, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'https://dacsan.onrender.com/' });
    await wait('document.querySelectorAll(".card").length > 0');
    await wait('[...document.images].filter(i=>i.getBoundingClientRect().top<1000).every(i=>i.complete)');
    await shot('web-trang-chu.png');
    await evaluate('document.querySelector(".card [data-act=detail]").click()');
    await wait('!document.querySelector("#modal").hidden');
    await shot('web-chi-tiet.png');
    await evaluate('document.querySelector("[data-modal-close]").click();document.querySelector(".card .btn-buy:not([disabled])").click();document.querySelector("#cart-open").click();document.querySelector("#checkout-open").click()');
    await wait('!document.querySelector("#modal").hidden && document.querySelector("#modal form")');
    await shot('web-dat-hang.png');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await send('Page.navigate', { url: 'https://dacsan.onrender.com/' });
    await wait('document.querySelectorAll(".card").length > 0');
    await shot('web-man-hinh-nho.png');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'https://dacsan.onrender.com/login.html' });
    await wait('document.querySelector("form") && location.pathname.endsWith("login.html")');
    await shot('web-dang-nhap.png');
    await fs.writeFile(path.join(output, 'nguon-anh.json'), JSON.stringify({ capturedAt: new Date().toISOString(), source: 'https://dacsan.onrender.com', access: 'Fresh anonymous browser; public UI only; no submitted orders or credentials', redaction: 'Uploaded product image content replaced in ephemeral DOM with a labeled placeholder because sample image includes unrelated personal data; cloud content unchanged.', mobileViewport: { width: 390, height: 844 } }, null, 2) + '\n');
  } finally {
    if (socket) socket.close();
    if (browser.exitCode === null) { const ended = once(browser, 'exit'); browser.kill(); await ended; }
    if (path.dirname(profile) !== path.resolve(os.tmpdir()) || !path.basename(profile).startsWith('dacsan-report-browser-')) throw Error('Unsafe cleanup path');
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
