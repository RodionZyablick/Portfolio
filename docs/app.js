'use strict';

const owner = 'RodionZyablick';
const api = 'https://api.github.com';
const raw = 'https://raw.githubusercontent.com';
const { repos: snapshot, curated } = window.portfolioData;
// Refresh metadata for the reviewed catalog only. Newly public repositories
// are not showcased before being added to the snapshot.
const catalogNames = new Set(snapshot.map(repo => repo.name));
function isCatalogRepo(repo) {
  return typeof repo?.name === 'string'
    && catalogNames.has(repo.name)
    && typeof repo.default_branch === 'string'
    && repo.html_url === 'https://github.com/' + owner + '/' + repo.name;
}
const archive = document.querySelector('#repos');
const search = document.querySelector('#search');
const language = document.querySelector('#language');
const refresh = document.querySelector('#refresh');
const status = document.querySelector('#sync-status');
const dialog = document.querySelector('#project');
const content = document.querySelector('#project-content');
const mediaCache = new Map();
const covers = new Map();
const visibleCovers = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const thumb = entry.target;
    visibleCovers.unobserve(thumb);
    const repo = repos.find(item => item.name === thumb.dataset.repo);
    if (repo) updateCover(repo, thumb);
  }
}, {rootMargin:'120px'});
const cacheKey = 'portfolio-github-v2:' + owner;
const cached = readCache();
const pollInterval = 3 * 60 * 1000;
let nextCheck = (cached?.time || 0) + pollInterval;
let repos = cached?.repos || snapshot;
let previousFocus;
let currentRequest;

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function link(label, href, className) {
  const element = node('a', label, className);
  element.href = href;
  return element;
}

function knownProject(name) {
  return Object.hasOwn(curated, name) ? curated[name] : {};
}

function readCache() {
  try {
    const entry = JSON.parse(localStorage.getItem(cacheKey));
    if (Number.isFinite(entry?.time) && Array.isArray(entry.repos)
      && entry.repos.every(isCatalogRepo)) return entry;
  } catch { /* Storage may be unavailable in a local or private browser. */ }
  return null;
}

function saveCache(repos) {
  try {
    localStorage.setItem(cacheKey, JSON.stringify({time: Date.now(), repos}));
  } catch { /* The in-memory result remains available. */ }
}

function renderArchive() {
  visibleCovers.disconnect();
  const searchTerm = search.value.trim().toLocaleLowerCase('ru');
  const list = repos.filter(repo => {
    const project = knownProject(repo.name);
    return (!language.value || repo.language === language.value)
      && [repo.name, project.title, project.summary, repo.description, repo.language]
        .join(' ').toLocaleLowerCase('ru').includes(searchTerm);
  });
  archive.replaceChildren(...list.map(repo => {
    const project = knownProject(repo.name);
    const row = node('li', '', 'repo');
    const title = link(project.title || repo.name, safeUrl(repo.html_url));
    title.dataset.openProject = repo.name;
    const thumb = node('img', '', 'thumb');
    thumb.loading = 'lazy';
    thumb.alt = '';
    thumb.src = project.images?.[0]?.src || 'https://opengraph.githubassets.com/portfolio/' + owner + '/' + encodeURIComponent(repo.name);
    if (repo.pushed_at) {
      thumb.dataset.repo = repo.name;
      visibleCovers.observe(thumb);
    }
    title.prepend(thumb);
    const date = repo.pushed_at ? new Date(repo.pushed_at).toLocaleDateString('ru-RU') : '';
    row.append(title, node('span', repo.description || project.summary), node('small', [repo.language, date && 'Пуш ' + date].filter(Boolean).join(' / ')));
    return row;
  }));
  if (!list.length) archive.append(node('li', 'Проекты не найдены.', 'no-results'));
}

function updateLanguages() {
  const selected = language.value;
  const values = [...new Set(repos.map(repo => repo.language).filter(Boolean))].sort();
  language.replaceChildren(new Option('Все языки',''), ...values.map(value => new Option(value, value)));
  if (values.includes(selected)) language.value = selected;
}

async function github(path, signal, cache = 'default') {
  const response = await fetch(api + path, { signal: signal || AbortSignal.timeout(9000), cache });
  if (!response.ok) {
    if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
      const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
      nextCheck = Math.max(nextCheck, reset, Date.now() + Number(response.headers.get('retry-after') || 60) * 1000);
    }
    throw new Error('GitHub ' + response.status);
  }
  return response.json();
}

async function sync(announce = true) {
  if (refresh.disabled) return;
  nextCheck = Date.now() + pollInterval;
  refresh.disabled = true;
  refresh.setAttribute('aria-busy', 'true');
  if (announce) {
    status.hidden = false;
    status.textContent = 'Проверяю обновления на GitHub…';
  }
  try {
    const next = [];
    const signal = AbortSignal.timeout(12000);
    for (let page = 1; ; page++) {
      const batch = await github('/users/' + owner + '/repos?per_page=100&sort=pushed&page=' + page, signal, 'no-cache');
      next.push(...batch.filter(repo => isCatalogRepo(repo) && repo.private === false && !repo.fork && !repo.archived)
        .map(({name, description, language, homepage, has_pages, html_url, default_branch, pushed_at}) =>
          ({name, description, language, homepage, has_pages, html_url, default_branch, pushed_at})));
      if (batch.length < 100) break;
    }
    const changed = JSON.stringify(repos) !== JSON.stringify(next);
    repos = next;
    saveCache(repos);
    if (changed) {
      mediaCache.clear();
      updateLanguages();
      renderArchive();
    }
    if (announce) status.textContent = 'Список обновлён с GitHub.';
  } catch {
    if (announce) status.textContent = 'GitHub сейчас недоступен. Сохранённый список проектов остаётся доступен.';
  } finally {
    refresh.disabled = false;
    refresh.removeAttribute('aria-busy');
  }
}

function imagePath(repo, branch, path) {
  return raw + '/' + owner + '/' + encodeURIComponent(repo.name) + '/'
    + branch.split('/').map(encodeURIComponent).join('/') + '/'
    + path.split('/').map(piece => encodeURIComponent(piece)).join('/');
}

async function updateCover(repo, thumb) {
  const revision = repo.name + '/' + repo.pushed_at;
  if (!covers.has(revision)) {
    const request = (async () => {
      const url = imagePath(repo, repo.default_branch, 'README.md') + '?revision=' + encodeURIComponent(repo.pushed_at);
      const response = await fetch(url, {signal: AbortSignal.timeout(8000)});
      if (!response.ok) return '';
      const first = readmeImages(repo, {path:'README.md'}, await response.text())[0];
      if (!first) return '';
      const picture = new URL(first.src);
      if (picture.hostname === 'raw.githubusercontent.com') picture.searchParams.set('revision', repo.pushed_at);
      return picture.href;
    })();
    covers.set(revision, request);
    request.catch(() => covers.delete(revision));
  }
  try {
    const url = await covers.get(revision);
    if (url && thumb.isConnected) {
      const fallback = thumb.src;
      thumb.addEventListener('error', () => {thumb.src = fallback;}, {once:true});
      thumb.src = url;
    }
  } catch { /* Keep the bundled or GitHub preview while offline. */ }
}

function readmeImages(repo, readme, markdown) {
  const base = imagePath(repo, readme.sha_for_commit || readme.ref || repo.default_branch, readme.path);
  const matches = [...markdown.matchAll(/!\[([^\]]*)\]\(\s*(<[^>]+>|[^\s)]+)[^)]*\)|<img\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>/gi)];
  return matches.flatMap(match => {
    const target = match[2]?.replace(/^<|>$/g, '') || match[3];
    try {
      const url = new URL(target, base);
      if (url.protocol !== 'https:' || !['raw.githubusercontent.com','github.com','user-images.githubusercontent.com','images.githubusercontent.com'].includes(url.hostname)) return [];
      if (/badg|\b(shields|logo|icon|banner|avatar)\b/i.test(url.pathname + ' ' + (match[1] || ''))) return [];
      if (url.hostname === 'github.com' && url.pathname.includes('/blob/')) {
        url.hostname = 'raw.githubusercontent.com';
        url.pathname = url.pathname.replace('/blob/', '/');
        url.search = '';
      }
      if (!/\.(png|jpe?g|webp|gif|avif)$/i.test(url.pathname) && !/\/user-attachments\/assets\//.test(url.pathname)) return [];
      return [{src:url.href, alt:match[1] || 'Скриншот проекта', label:'Из README'}];
    } catch {
      return [];
    }
  });
}

function readmeSummary(markdown) {
  const cleaned = markdown.replace(/```[\s\S]*?```/g,'').replace(/<!--[^]*?-->/g,'');
  const paragraph = cleaned.split(/\r?\n\s*\r?\n/).map(block => block.trim()).find(block =>
    block.length > 35 && !/^(?:[#>!*<|\x60\[-]|\d+\.)/.test(block));
  return paragraph?.replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1').replace(/[`*_]/g, '').replace(/\s+/g, ' ').slice(0, 300) || '';
}

function screenshotPaths(tree) {
  return (tree?.tree || []).filter(item => item.type === 'blob'
    && /\.(png|jpe?g|webp|gif|avif)$/i.test(item.path)
    && /(^|\/)(screenshots?|captures?|previews?)(\/|[._-])|(?:^|[._/ -])(?:screen[ _-]?shot|preview|скриншот)[._/ -]/i.test(item.path)
    && !/(badge|logo|favicon|avatar)/i.test(item.path)).slice(0, 10);
}

async function getMedia(repo, signal) {
  const revision = repo.name + '/' + (repo.pushed_at || repo.default_branch);
  if (mediaCache.has(revision)) return mediaCache.get(revision);
  const prefix = '/repos/' + owner + '/' + encodeURIComponent(repo.name);
  const [readme, tree] = await Promise.allSettled([
    github(prefix + '/readme', signal, 'no-cache'),
    github(prefix + '/git/trees/' + encodeURIComponent(repo.default_branch) + '?recursive=1', signal, 'no-cache')
  ]);
  const pictures = [];
  let summary = '';
  if (readme.status === 'fulfilled' && readme.value.encoding === 'base64') {
    const markdown = new TextDecoder().decode(Uint8Array.from(atob(readme.value.content), value => value.charCodeAt(0)));
    pictures.push(...readmeImages(repo, readme.value, markdown));
    summary = readmeSummary(markdown);
  } else {
    try {
      const url = imagePath(repo, repo.default_branch, 'README.md');
      const response = await fetch(url, {signal});
      if (response.ok) {
        const markdown = await response.text();
        pictures.push(...readmeImages(repo, {path:'README.md'}, markdown));
        summary = readmeSummary(markdown);
      }
    } catch { /* Local project visuals remain available. */ }
  }
  if (tree.status === 'fulfilled') {
    pictures.push(...screenshotPaths(tree.value).map(({path}) => ({
      src:imagePath(repo, repo.default_branch, path), alt:'Скриншот ' + path.split('/').at(-1), label:'Из репозитория'
    })));
  }
  const result = {pictures, summary, available: [readme, tree].some(outcome => outcome.status === 'fulfilled')};
  if (repo.pushed_at) for (const picture of pictures) {
    const url = new URL(picture.src);
    if (url.hostname === 'raw.githubusercontent.com') {
      url.searchParams.set('revision', repo.pushed_at);
      picture.src = url.href;
    }
  }
  if (result.available && !signal.aborted) mediaCache.set(revision, result);
  return result;
}

function gallery(pictures) {
  const list = node('div', '', 'gallery');
  for (const picture of pictures) {
    const figure = node('figure', '', 'project-plate');
    const full = link('', picture.src);
    full.target = '_blank';
    full.rel = 'noopener noreferrer';
    full.setAttribute('aria-label', 'Открыть в полном размере: ' + picture.alt);
    const img = node('img');
    img.alt = picture.alt;
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      figure.remove();
      if (!list.childElementCount) list.append(node('p', 'Скриншоты не загрузились.', 'status'));
    }, {once:true});
    full.append(img);
    figure.append(full, node('figcaption', picture.label));
    list.append(figure);
    img.src = picture.src;
  }
  if (pictures.length < 2) return list;
  const wrapper = node('div');
  const controls = node('div', '', 'rail-controls');
  list.classList.add('filmstrip');
  list.tabIndex = 0;
  list.setAttribute('aria-label', 'Изображения проекта');
  for (const [delta, label] of [[-1,'Предыдущий кадр'], [1,'Следующий кадр']]) {
    const button = node('button', delta < 0 ? '‹' : '›', 'quiet');
    button.setAttribute('aria-label', label);
    button.onclick = () => list.scrollBy({left: delta * list.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    controls.append(button);
  }
  wrapper.append(list, controls);
  return wrapper;
}

function renderProject(repo) {
  const project = knownProject(repo.name);
  const title = node('h2', project.title || repo.name);
  title.id = 'project-title';
  const description = node('p', project.summary || repo.description, 'project-summary');
  const extra = node('p', project.detail, 'project-detail');
  extra.hidden = !project.detail;
  const actions = node('div', '', 'project-actions');
  const demo = safeUrl(repo.homepage) || (repo.has_pages ? 'https://' + owner.toLowerCase() + '.github.io/' + encodeURIComponent(repo.name) + '/' : '');
  if (demo) actions.append(link('Открыть демо', demo, 'btn'));
  actions.append(link('Репозиторий', safeUrl(repo.html_url), 'quiet'));
  actions.append(link('README', safeUrl(repo.html_url) + '#readme', 'quiet'));
  const meta = node('p', [project.kind, repo.language].filter(Boolean).join(' / '), 'project-meta');
  const media = node('div', '', 'project-media');
  const fallback = project.images || [{src: 'https://opengraph.githubassets.com/portfolio/' + owner + '/' + encodeURIComponent(repo.name), alt: repo.name, label: 'Обложка GitHub'}];
  if (fallback.length) media.append(gallery(fallback));
  else media.append(node('p', 'Загружаю скриншоты…', 'status'));
  content.replaceChildren(title, meta, description, extra, actions, media);
  return {description, media, fallback};
}

async function openProject(repo, trigger) {
  currentRequest?.abort();
  const controller = new AbortController();
  currentRequest = controller;
  const { description, media, fallback } = renderProject(repo);
  previousFocus = trigger;
  dialog.showModal();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const result = await getMedia(repo, controller.signal);
    if (currentRequest !== controller || !dialog.open) return;
    if (!description.textContent && result.summary) description.textContent = result.summary;
    const sourcePictures = [];
    const seen = new Set();
    for (const picture of result.pictures) {
      if (seen.has(picture.src)) continue;
      seen.add(picture.src);
      sourcePictures.push(picture);
    }
    if (sourcePictures.length) {
      const backups = fallback.filter(picture => !sourcePictures.some(remote => remote.src.split('/').pop() === picture.src.split('/').pop()));
      media.replaceChildren(gallery([...sourcePictures, ...backups].slice(0, 10)));
    }
    else if (!fallback.length) {
      media.replaceChildren(node('p', result.available ? 'Скриншоты в репозитории не найдены.' : 'Не удалось проверить скриншоты на GitHub.', 'status'));
    }
  } catch {
    if (!fallback.length && currentRequest === controller && dialog.open) {
      media.replaceChildren(node('p', 'Не удалось загрузить скриншоты с GitHub.', 'status'));
    }
  } finally {
    clearTimeout(timer);
  }
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-open-project]');
  if (!trigger || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const repo = repos.find(item => item.name === trigger.dataset.openProject)
    || snapshot.find(item => item.name === trigger.dataset.openProject);
  if (!repo) return;
  event.preventDefault();
  openProject(repo, trigger);
});
dialog.addEventListener('close', () => {
  currentRequest?.abort();
  previousFocus?.focus();
});
search.addEventListener('input', renderArchive);
language.addEventListener('change', renderArchive);
refresh.addEventListener('click', () => sync());
updateLanguages();
renderArchive();
document.querySelector('#filters').hidden = false;
refresh.hidden = false;
function checkUpdates() {
  if (!document.hidden && Date.now() >= nextCheck) sync(false);
}
setInterval(checkUpdates, 15000);
document.addEventListener('visibilitychange', checkUpdates);
window.addEventListener('online', checkUpdates);
checkUpdates();

const compact = document.createElement('button');
compact.className = 'quiet view-toggle';
compact.textContent = 'Компактный список';
compact.setAttribute('aria-pressed', 'false');
refresh.before(compact);
function setCompact(enabled) {
  archive.classList.toggle('compact', enabled);
  compact.setAttribute('aria-pressed', String(enabled));
}
try { setCompact(localStorage.getItem('portfolio-compact') === 'true'); } catch {}
compact.onclick = () => {
  const enabled = !archive.classList.contains('compact');
  setCompact(enabled);
  try { localStorage.setItem('portfolio-compact', String(enabled)); } catch {}
};
