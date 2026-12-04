(async () => {
  const host = document.querySelector('#sources');
  const link = (label, href) => {
    const anchor = document.createElement('a');
    const url = new URL(href);
    if (url.protocol !== 'https:') throw new Error('Invalid source URL');
    anchor.href = url.href; anchor.textContent = label;
    anchor.target = '_blank'; anchor.rel = 'noopener noreferrer';
    return anchor;
  };
  try {
    const response = await fetch('product-image-sources.json');
    if (!response.ok) throw new Error('Sources unavailable');
    const data = await response.json();
    const fragment = document.createDocumentFragment();
    for (const item of data.images) {
      const article = document.createElement('article');
      const heading = document.createElement('h2'); heading.textContent = item.name;
      const credit = document.createElement('p'); credit.textContent = 'Tác giả/ghi nguồn: ' + item.author;
      const source = document.createElement('p'); source.append(link('Trang nguồn ảnh', item.sourcePage));
      const license = document.createElement('p');
      if (item.licenseUrl) license.append(link(item.license, item.licenseUrl));
      else license.textContent = item.license;
      article.append(heading, credit, source, license);
      if (item.attribution) { const note = document.createElement('p'); note.textContent = item.attribution; article.append(note); }
      fragment.append(article);
    }
    host.replaceChildren(fragment);
  } catch {
    host.textContent = 'Chưa tải được danh sách nguồn ảnh. Vui lòng thử lại sau.';
  }
})();
