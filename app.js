'use strict';

const owner = 'RodionZyablick';
const api = 'https://api.github.com';
const raw = 'https://raw.githubusercontent.com';
const { repos: snapshot, curated, ignore } = window.portfolioData;
const archive = document.querySelector('#repos');
const search = document.querySelector('#search');
const language = document.querySelector('#language');
const refresh = document.querySelector('#refresh');
const syncStatus = document.querySelector('#sync-status');
const more = document.querySelector('#more');
const compact = document.querySelector('#list');
const grid = document.querySelector('#grid');
const dialog = document.querySelector('#project');
const content = document.querySelector('#project-content');
const mediaCache = new Map();
const cacheKey = 'portfolio-github-v6:' + owner;
const pollInterval = 60000;
const batchSize = 9;
const maxPages = 10;
const cached = readCache();
let repos = cached?.repos || snapshot;
let limit = batchSize;
let nextCheck = (cached?.time || 0) + pollInterval;
let previousFocus;
let currentRequest;

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#' + id);
  svg.append(use);
  return svg;
}

function link(label, href, className) {
  const element = node('a', label, className);
  element.href = href;
  return element;
}

function knownProject(name) {
  return Object.hasOwn(curated, name) ? curated[name] : {};
}

function projectUrl(name) {
  return 'https://github.com/' + owner + '/' + name;
}

function demoUrl(repo) {
  if (repo.name === 'tokyo-ghoul') return 'demos/tokyo-ghoul/';
  if (!repo.has_pages && !['Berserk', 'Killshot-'].includes(repo.name)) return '';
  const host = owner.toLowerCase() + '.github.io';
  return 'https://' + host + '/' + (repo.name.toLowerCase() === host ? '' : repo.name + '/');
}

// Treat the shared GitHub Pages origin's local storage just like a network response.
function normalize(repo) {
  if (typeof repo?.name !== 'string' || !/^[\w.-]{1,100}$/.test(repo.name)
      || /^\.+$/.test(repo.name) || ignore.includes(repo.name)
      || repo.html_url !== projectUrl(repo.name)
      || typeof repo.default_branch !== 'string' || repo.default_branch.length > 250
      || !repo.default_branch.split('/').every(segment => /^[\w.-]+$/.test(segment) && !/^\.+$/.test(segment))
      || typeof repo.pushed_at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(repo.pushed_at)
      || !Number.isFinite(Date.parse(repo.pushed_at))) return null;
  return {
    name:repo.name, default_branch:repo.default_branch,
    language:typeof repo.language === 'string' ? repo.language.slice(0,50) : null,
    description:typeof repo.description === 'string' ? repo.description.slice(0,350) : null,
    pushed_at:repo.pushed_at, has_pages:repo.has_pages === true, html_url:projectUrl(repo.name)
  };
}

function readCache() {
  try {
    const entry = JSON.parse(localStorage.getItem(cacheKey));
    const age = Date.now() - entry?.time;
    if (!Number.isFinite(entry?.time) || age < 0 || age > 7 * 86400000
        || !Array.isArray(entry.repos) || !entry.repos.length || entry.repos.length > maxPages * 100) return;
    const checked = entry.repos.map(normalize);
    if (checked.every(Boolean) && new Set(checked.map(repo => repo.name)).size === checked.length) {
      return {time:entry.time, repos:checked};
    }
  } catch { /* A snapshot is bundled for offline or private browsing. */ }
}

function saveCache(repos) {
  try { localStorage.setItem(cacheKey, JSON.stringify({time:Date.now(), repos})); } catch {}
}

function cardFor(repo) {
  const project = knownProject(repo.name);
  const row = node('li', '', 'repo');
  const title = link('', projectUrl(repo.name));
  title.dataset.openProject = repo.name;
  const text = node('strong', project.title || repo.name);
  text.append(icon('diagonal'));
  title.append(text);
  const cover = node('div', '', 'cover');
  const image = project.images?.[0];
  if (image) {
    const thumb = node('img', '', 'thumb');
    thumb.loading = 'lazy';
    thumb.alt = '';
    thumb.src = image.src;
    if (['Happy-Birthday-Bear-', 'sharik', 'Backup-Verifier', 'Thirteen-Strikes-Game'].includes(repo.name)) cover.classList.add('fit');
    cover.append(thumb);
    if (project.motion) previews.add(cover, project.motion);
  } else {
    cover.classList.add('generic');
    cover.textContent = repo.name.slice(0,2).toUpperCase();
    cover.setAttribute('aria-hidden', 'true');
    cover.dataset.repo = repo.name;
    newCovers.observe(cover);
  }
  const info = node('small', repo.language || 'GitHub');
  info.dataset.lang = repo.language || '';
  const date = node('time', new Date(repo.pushed_at).toLocaleDateString('ru-RU'));
  date.dateTime = repo.pushed_at;
  date.title = 'Последнее обновление';
  info.append(date);
  row.append(cover, title, node('span', project.summary || repo.description, 'summary'), info);
  return row;
}

function renderArchive(reset = false) {
  if (reset) limit = batchSize;
  const query = search.value.trim().toLocaleLowerCase('ru');
  const list = repos.filter(repo => {
    const project = knownProject(repo.name);
    return (!language.value || repo.language === language.value)
      && [repo.name, project.title, project.summary, repo.description, repo.language]
        .join(' ').toLocaleLowerCase('ru').includes(query);
  });
  const focused = document.activeElement?.dataset.openProject;
  const displayed = list.slice(0,limit);
  previews.removeCards(archive);
  newCovers.disconnect();
  archive.replaceChildren(...displayed.map(cardFor));
  document.querySelector('#count').textContent = list.length;
  more.hidden = list.length <= limit;
  if (focused) {
    const target = [...archive.querySelectorAll('a')].find(item => item.dataset.openProject === focused);
    target?.focus({preventScroll:true});
  }
  if (!list.length) {
    const empty = node('li', '', 'no-results');
    const clear = node('button', 'Сбросить фильтры', 'text-link');
    clear.onclick = () => {
      search.value = language.value = '';
      renderArchive(true);
      search.focus();
    };
    empty.append(node('p', 'По этому запросу ничего не нашлось.'), clear);
    archive.append(empty);
  }
}

function updateLanguages() {
  const selected = language.value;
  const values = [...new Set(repos.map(repo => repo.language).filter(Boolean))].sort();
  language.replaceChildren(new Option('Все языки',''), ...values.map(value => new Option(value,value)));
  if (values.includes(selected)) language.value = selected;
}

function fetchPublic(url, signal) {
  return fetch(url, {signal, cache:'no-cache', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'});
}

async function github(path, signal) {
  const response = await fetchPublic(api + path, signal);
  if (!response.ok) {
    if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
      const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
      const retry = Number(response.headers.get('retry-after')) || 60;
      nextCheck = Math.max(nextCheck, reset || 0, Date.now() + retry * 1000);
    }
    throw new Error('GitHub ' + response.status);
  }
  return response.json();
}

function showStatus(state, label, detail) {
  syncStatus.dataset.state = state;
  syncStatus.textContent = label;
  syncStatus.title = detail;
}

function updated(time) {
  const stamp = new Date(time).toLocaleTimeString('ru-RU',{hour:'2-digit', minute:'2-digit'});
  showStatus('ok', 'GitHub · ' + stamp, 'Последняя проверка в ' + stamp + '. Автообновление раз в минуту.');
}

async function sync(announce = true) {
  if (refresh.disabled) return;
  nextCheck = Date.now() + pollInterval;
  refresh.disabled = true;
  refresh.setAttribute('aria-busy', 'true');
  if (announce) showStatus('loading', 'Проверяю GitHub…', '');
  try {
    const signal = AbortSignal.timeout(12000);
    const checked = new Map();
    for (let page = 1; page <= maxPages; page++) {
      const batch = await github('/users/' + owner + '/repos?per_page=100&sort=pushed&page=' + page, signal);
      if (!Array.isArray(batch) || batch.length > 100) throw new Error('Invalid response');
      for (const source of batch) {
        if (source?.owner?.login !== owner || source.private !== false || source.fork !== false
            || source.archived !== false || source.disabled === true) continue;
        const repo = normalize(source);
        if (repo) checked.set(repo.name, repo);
      }
      if (batch.length < 100) break;
      if (page === maxPages) throw new Error('Incomplete list');
    }
    const nextRepos = [...checked.values()];
    if (!nextRepos.length) throw new Error('Empty response');
    if (JSON.stringify(repos) !== JSON.stringify(nextRepos)) {
      repos = nextRepos;
      mediaCache.clear();
      updateLanguages();
      renderArchive();
    }
    saveCache(repos);
    updated(Date.now());
  } catch {
    showStatus('offline','Сохранённая версия','GitHub недоступен или временно ограничил запросы. Повторю проверку позже.');
  } finally {
    refresh.disabled = false;
    refresh.removeAttribute('aria-busy');
  }
}

function imagePath(repo, path) {
  const parts = [...repo.default_branch.split('/'), ...path.split('/')];
  if (parts.some(part => !part || /^\.+$/.test(part))) return '';
  return raw + '/' + owner + '/' + repo.name + '/' + parts.map(encodeURIComponent).join('/');
}

function readmeImages(repo, markdown) {
  const base = imagePath(repo, 'README.md');
  const matches = markdown.matchAll(/!\[([^\]]{0,300})\]\(\s*(<[^>]+>|[^\s)]+)[^)]*\)|<img\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>/gi);
  const pictures = [];
  for (const match of matches) {
    const target = match[2]?.replace(/^<|>$/g, '') || match[3];
    try {
      const url = new URL(target, base);
      const root = '/' + owner + '/' + repo.name + '/';
      if (url.origin === 'https://github.com' && url.pathname.startsWith(root + 'blob/')) {
        url.hostname = 'raw.githubusercontent.com';
        url.pathname = url.pathname.replace('/blob/', '/');
      }
      if (url.origin !== raw || url.username || url.password || !url.pathname.startsWith(root)
          || !/\.(png|jpe?g|webp|gif|avif)$/i.test(url.pathname)
          || /badg|\b(shields|logo|icon|banner|avatar)\b/i.test(url.pathname + ' ' + (match[1] || ''))) continue;
      url.search = url.hash = '';
      pictures.push({src:url.href, alt:match[1] || 'Скриншот проекта', label:'Из README'});
      if (pictures.length === 10) break;
    } catch { /* Ignore invalid image URLs. */ }
  }
  return pictures;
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

// Only look up a remote cover for newly discovered projects without packaged artwork.
const readmes = new Map();
async function readmeFor(repo) {
  const key = repo.name + '/' + repo.pushed_at;
  if (!readmes.has(key)) {
    const request = (async () => {
      const response = await fetchPublic(imagePath(repo,'README.md'), AbortSignal.timeout(8000));
      if (!response.ok) throw new Error('README ' + response.status);
      const markdown = (await response.text()).slice(0,150000);
      return {pictures:readmeImages(repo,markdown), summary:readmeSummary(markdown)};
    })();
    readmes.set(key,request);
    request.catch(() => readmes.delete(key));
  }
  return readmes.get(key);
}

const newCovers = new IntersectionObserver(entries => {
  for (const {isIntersecting, target} of entries) {
    if (!isIntersecting) continue;
    newCovers.unobserve(target);
    const repo = repos.find(repo => repo.name === target.dataset.repo);
    if (!repo) continue;
    readmeFor(repo).then(({pictures, summary}) => {
      if (!target.isConnected) return;
      if (summary && !repo.description) target.parentElement.querySelector('.summary').textContent = summary;
      const first = pictures.find(pic => !/\.gif$/i.test(pic.src));
      if (!first) return;
      const thumb = node('img', '', 'thumb');
      thumb.alt = '';
      thumb.onload = () => target.replaceChildren(thumb);
      thumb.src = first.src;
    }).catch(() => {});
  }
}, {rootMargin:'180px'});

async function getMedia(repo, signal) {
  const revision = repo.name + '/' + repo.pushed_at;
  if (mediaCache.has(revision)) return mediaCache.get(revision);
  const prefix = '/repos/' + owner + '/' + repo.name;
  const [readme, tree] = await Promise.allSettled([
    readmeFor(repo),
    github(prefix + '/git/trees/' + encodeURIComponent(repo.default_branch) + '?recursive=1', signal)
  ]);
  const pictures = [...(readme.value?.pictures || [])];
  if (tree.status === 'fulfilled') {
    pictures.push(...screenshotPaths(tree.value).map(({path}) => ({
      src:imagePath(repo, path), alt:'Скриншот ' + path.split('/').at(-1), label:'Из репозитория'
    })));
  }
  const result = {
    pictures:pictures.filter(pic => pic.src && !/\.gif$/i.test(pic.src)),
    summary:readme.value?.summary,
    available:[readme,tree].some(outcome => outcome.status === 'fulfilled')
  };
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
    const button = node('button', '', 'round');
    const arrow = icon('arrow');
    if (delta < 0) arrow.classList.add('left');
    button.append(arrow);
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
  const demo = demoUrl(repo);
  if (demo) {
    const visit = link('Открыть сайт', demo, 'btn');
    visit.append(icon('diagonal'));
    actions.append(visit);
    if (repo.name === 'tokyo-ghoul') actions.append(link('Поле цветов', demo + '#flowers', 'text-link'));
  }
  actions.append(link('Репозиторий', projectUrl(repo.name), 'text-link'));
  actions.append(link('README', projectUrl(repo.name) + '#readme', 'text-link'));
  const meta = node('p', [project.kind, repo.language].filter(Boolean).join(' / '), 'project-meta');
  const media = node('div', '', 'project-media');
  const fallback = project.images || [];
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
  dialog.scrollTop = 0;
  previews.refresh();
  // The local gallery contains full-res stills. Keep the large GIFs in the linked README.
  if (repo.name === 'tokyo-ghoul') return;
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
    const extra = sourcePictures.filter(pic =>
      !fallback.some(local => local.src.split('/').pop() === pic.src.split('/').pop()));
    if (extra.length) {
      media.replaceChildren(gallery([...fallback, ...extra].slice(0, 10)));
    } else if (!fallback.length) {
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
  previousFocus?.focus({preventScroll:true});
  previews.refresh();
});
const meme = document.querySelector('#meme');
const clip = meme.querySelector('video');
document.querySelectorAll('.story').forEach(link => {
  link.setAttribute('aria-haspopup','dialog');
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    meme.showModal();
    previews.refresh();
    // Leave playback to the native controls if motion is reduced or autoplay is blocked.
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) clip.play().catch(() => {});
  });
});
meme.addEventListener('close', () => {
  clip.pause();
  clip.currentTime = 0;
  previews.refresh();
});
for (const panel of [dialog,meme]) {
  panel.querySelector('button[autofocus]').onclick = () => panel.close();
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const bounds = panel.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right
        || event.clientY < bounds.top || event.clientY > bounds.bottom) panel.close();
  });
}

function setCompact(enabled) {
  archive.classList.toggle('compact', enabled);
  compact.setAttribute('aria-pressed', String(enabled));
  grid.setAttribute('aria-pressed', String(!enabled));
  try { localStorage.setItem('portfolio-compact', String(enabled)); } catch {}
}
compact.onclick = () => setCompact(true);
grid.onclick = () => setCompact(false);
try { setCompact(localStorage.getItem('portfolio-compact') === 'true'); } catch {}
more.onclick = () => {
  const first = limit;
  limit += batchSize;
  renderArchive();
  archive.children[first]?.querySelector('a')?.focus({preventScroll:true});
};
search.addEventListener('input', () => renderArchive(true));
language.addEventListener('change', () => renderArchive(true));
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.altKey || event.ctrlKey || event.metaKey
      || dialog.open || meme.open || event.target.matches('input,select,textarea,[contenteditable]')) return;
  event.preventDefault();
  search.focus();
});
refresh.addEventListener('click', () => sync());
previews.add(document.querySelector('.tokyo .preview'), curated['tokyo-ghoul'].motion);
previews.add(document.querySelector('.berserk .preview'), curated.Berserk.motion);
previews.add(document.querySelector('.killshot .preview'), curated['Killshot-'].motion);
document.querySelectorAll('.slide:not(.active) .playback').forEach(button => { button.tabIndex = -1; });
updateLanguages();
renderArchive();
document.querySelector('#filters').hidden = false;
refresh.hidden = false;
if (cached) updated(cached.time);
else showStatus('loading','Проверяю GitHub…','');
function checkUpdates() {
  if (!document.hidden && !dialog.open && !meme.open && Date.now() >= nextCheck) sync(false);
}
setInterval(checkUpdates, 5000);
document.addEventListener('visibilitychange', checkUpdates);
dialog.addEventListener('close', checkUpdates);
meme.addEventListener('close', checkUpdates);
window.addEventListener('online', () => sync(false));
checkUpdates();
