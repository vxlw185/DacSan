// Discover openly licensed food photography. No credentials or DB writes.
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'backups/product-images');
const plan = require('./catalog-image-plan.json');
const agent = 'DacSanThesisDemo/1.0 (https://github.com/vxlw185/DacSan)';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const strip = (value) => String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
async function search(term) {
  const params = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: 'filetype:bitmap ' + term,
    gsrnamespace: '6', gsrlimit: '6', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1000' });
  const response = await fetch('https://commons.wikimedia.org/w/api.php?' + params, { headers: { 'User-Agent': agent }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error('Commons HTTP ' + response.status);
  const data = await response.json();
  return Object.values(data.query?.pages || {}).sort((a,b) => a.index-b.index).map((page) => {
    const info = page.imageinfo?.[0], meta = info?.extmetadata || {};
    return info && { title: page.title, page: info.descriptionurl, url: info.thumburl || info.url, originalUrl: info.url,
      width: info.thumbwidth || info.width, height: info.thumbheight || info.height,
      license: strip(meta.LicenseShortName?.value), licenseUrl: meta.LicenseUrl?.value || '',
      author: strip(meta.Artist?.value), credit: strip(meta.Credit?.value), attribution: strip(meta.Attribution?.value), description: strip(meta.ImageDescription?.value).slice(0,600) };
  }).filter((item) => item && /^(CC BY(?:-SA)? [234]\.0|CC0|Public domain)$/i.test(item.license));
}
async function main() {
  await fs.mkdir(output, { recursive: true });
  let catalog = {}; try { catalog = JSON.parse(await fs.readFile(path.join(output,'commons-candidates.json'),'utf8')); } catch {}
  for (const item of plan) {
    if (catalog[item.id]?.length) continue;
    const candidates = [];
    for (const query of item.queries) {
      for (const result of await search(query)) if (!candidates.some((c) => c.page === result.page)) candidates.push({ query, ...result });
      await pause(350);
      if (candidates.length >= 4) break;
    }
    catalog[item.id] = candidates;
    await fs.writeFile(path.join(output,'commons-candidates.json'), JSON.stringify(catalog,null,2));
    console.log(JSON.stringify({ id: item.id, candidates: candidates.map((c) => c.title) }));
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
