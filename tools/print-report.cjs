// Export local report HTML to PDF using the browser's print engine.
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const folder = path.join(root, 'TaiLieu/BaoCaoDoAn');
const browser = process.env.REPORT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
async function main() {
  for (const name of ['BAO_CAO_DO_AN', 'PHU_LUC_CSDL', 'KICH_BAN_DEMO']) {
    const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'dacsan-report-print-'));
    try {
      await new Promise((resolve, reject) => {
        const child = spawn(browser, ['--headless', '--disable-gpu', '--disable-extensions', '--no-first-run', '--allow-file-access-from-files', '--user-data-dir=' + profile,
          '--virtual-time-budget=3000', '--no-pdf-header-footer', '--print-to-pdf=' + path.join(folder, name + '.pdf'), 'file:///' + path.join(folder, name + '.html').replaceAll('\\', '/')], { windowsHide: true, stdio: 'ignore' });
        child.once('error', reject); child.once('exit', (code) => code === 0 ? resolve() : reject(Error('PDF print failed')));
      });
      const stat = await fs.stat(path.join(folder, name + '.pdf'));
      if (stat.size < 1000) throw Error('PDF is empty');
      console.log('Exported ' + name + '.pdf (' + stat.size + ' bytes)');
    } finally {
      if (path.dirname(profile) !== path.resolve(os.tmpdir()) || !path.basename(profile).startsWith('dacsan-report-print-')) throw Error('Unsafe temporary cleanup path');
      await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    }
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
