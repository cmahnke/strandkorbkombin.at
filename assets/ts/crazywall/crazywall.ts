interface FragmentSelector {
  type: string;
  conformsTo?: string;
  value: string;
}

interface SpecificResource {
  type?: string;
  source: string;
  selector?: FragmentSelector;
}

interface BodyResource {
  id?: string;
  label?: string;
  type?: string;
  value?: string;
  format?: string;
  language?: string;
  textDirection?: string;
  purpose?: string;
}

interface Annotation {
  id: string;
  type?: string | string[];
  motivation?: string | string[];
  created?: string;
  body?: BodyResource[] | BodyResource;
  target?: SpecificResource | string;
}

/*
 * The board serves an AnnotationCollection (not an AnnotationPage):
 * the depicted object is stated once as the collection's body, and
 * membership in items means "this clip depicts it".
 */
interface AnnotationCollection {
  '@context'?: string | string[];
  id?: string;
  type?: string;
  label?: string;
  total?: number;
  body?: BodyResource;
  items?: Annotation[];
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function extractVideoId(url: string): string {
  const match = url.match(/(?:youtu\.be\/|[?&]v=)([\w-]+)/);
  return match ? (match[1] ?? '') : '';
}

function extractStart(selector?: FragmentSelector): number {
  const match = selector?.value.match(/t=(\d+)/);
  return match && match[1] ? parseInt(match[1], 10) : 0;
}

function formatTimestamp(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function wikidataQid(id: string): string {
  return id.replace(/^.*\/entity\//, '');
}

function buildCard(annotation: Annotation): HTMLElement {
  const target =
    typeof annotation.target === 'string'
      ? ({ source: annotation.target } as SpecificResource)
      : (annotation.target ?? { source: '' });
  const source = target.source ?? '';
  const videoId = extractVideoId(source);
  const start = extractStart(target.selector);

  const bodies = Array.isArray(annotation.body)
    ? annotation.body
    : annotation.body
      ? [annotation.body]
      : [];

  const seed = fnv1a(annotation.id ?? videoId ?? source);
  const rot = ((seed % 120) - 60) / 10;
  const x = (Math.floor(seed / 13) % 21) - 10;
  const y = (Math.floor(seed / 29) % 21) - 10;
  const tints = ['#fffdf5', '#fdf4de', '#f3f7ef', '#fdf0ea'];
  const tint = tints[Math.floor(seed / 7) % tints.length];

  const card = document.createElement('article');
  card.className = 'crazyboard-card crazywall-card';
  card.style.setProperty('--card-rot', `${rot}deg`);
  card.style.setProperty('--card-x', `${x}px`);
  card.style.setProperty('--card-y', `${y}px`);
  card.style.setProperty('--card-bg', tint ?? '#fffdf5');

  const pin = document.createElement('span');
  pin.className = 'crazyboard-pin';
  pin.setAttribute('aria-hidden', 'true');
  card.appendChild(pin);

  const title = document.createElement('h2');
  title.className = 'crazyboard-card-title';
  const titleText = bodies[0]?.label ?? source;
  if (titleText) {
    title.textContent = titleText;
  }
  card.appendChild(title);

  // The item's own Wikidata entity as a plain link below the title
  const own = bodies[0];
  if (own?.id && own.id.includes('wikidata.org')) {
    const wikidata = document.createElement('p');
    wikidata.className = 'crazywall-card-wikidata';
    const anchor = document.createElement('a');
    anchor.href = own.id.replace('http://', 'https://');
    anchor.textContent = wikidataQid(own.id);
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    wikidata.appendChild(anchor);
    card.appendChild(wikidata);
  }

  if (videoId) {
    const videoLink = document.createElement('a');
    videoLink.className = 'crazywall-card-video';
    videoLink.href = start > 0 ? `${source}&t=${start}` : source;
    videoLink.target = '_blank';
    videoLink.rel = 'noopener noreferrer';
    videoLink.dataset.videoId = videoId;
    videoLink.dataset.start = String(start);
    videoLink.setAttribute('aria-label', `${titleText} bei YouTube ansehen`);

    const img = document.createElement('img');
    img.src = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
    img.alt = '';
    img.loading = 'lazy';
    img.width = 320;
    img.height = 180;
    videoLink.appendChild(img);

    const play = document.createElement('span');
    play.className = 'crazywall-play';
    play.setAttribute('aria-hidden', 'true');
    videoLink.appendChild(play);

    card.appendChild(videoLink);
  }

  const meta = document.createElement('p');
  meta.className = 'crazywall-card-meta';
  if (start > 0) {
    const stamp = document.createElement('span');
    stamp.className = 'crazywall-stamp';
    stamp.textContent = formatTimestamp(start);
    meta.appendChild(stamp);
  }
  if (meta.childElementCount > 0) {
    card.appendChild(meta);
  }

  const sourceLink = document.createElement('p');
  sourceLink.className = 'crazyboard-card-more';
  const sourceAnchor = document.createElement('a');
  sourceAnchor.href = source;
  sourceAnchor.target = '_blank';
  sourceAnchor.rel = 'noopener noreferrer';
  sourceAnchor.textContent = 'YouTube';
  sourceLink.appendChild(sourceAnchor);
  card.appendChild(sourceLink);

  return card;
}

function playInline(event: Event): void {
  const link = (event.target as HTMLElement).closest(
    '.crazywall-card-video',
  ) as HTMLAnchorElement | null;
  if (!link) {
    return;
  }
  event.preventDefault();
  const videoId = link.dataset.videoId ?? '';
  if (!videoId) {
    window.open(link.href, '_blank', 'noopener');
    return;
  }
  const start = link.dataset.start ?? '0';
  const iframe = document.createElement('iframe');
  iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0${start !== '0' ? `&start=${start}` : ''}`;
  iframe.title = link.getAttribute('aria-label') ?? 'YouTube video';
  iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
  iframe.allowFullscreen = true;
  iframe.className = 'crazywall-embed';
  link.replaceWith(iframe);
  const board = document.getElementById('crazywall');
  if (board) {
    drawStrings(board);
  }
}

function drawStrings(board: HTMLElement): void {
  const svg = board.querySelector('.crazywall-strings');
  const center = board.querySelector('#crazywall-center');
  const videos = board.querySelector('#crazywall-videos');
  if (!(svg instanceof SVGSVGElement) || !(center instanceof HTMLElement)) {
    return;
  }
  // Pin position (top center) in board coordinates, from the
  // post-transform box so rotated/translated cards are measured
  // as they are displayed
  function pinPoint(el: HTMLElement): { x: number; y: number } {
    const boardRect = board.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2 - boardRect.left,
      y: rect.top - boardRect.top,
    };
  }

  const width = board.offsetWidth;
  const height = board.offsetHeight;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  while (svg.firstChild) {
    svg.removeChild(svg.firstChild);
  }
  const from = pinPoint(center);
  const cards = (videos ?? board).querySelectorAll<HTMLElement>('.crazywall-card');
  cards.forEach((card, index) => {
    const to = pinPoint(card);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const sag = Math.hypot(dx, dy) * 0.12 + 8;
    const direction = index % 2 === 0 ? 1 : -1;
    const midX = (from.x + to.x) / 2 + (Math.abs(dy) > Math.abs(dx) ? direction * sag : 0);
    const midY = (from.y + to.y) / 2 + (Math.abs(dy) > Math.abs(dx) ? 0 : sag);
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`);
    path.setAttribute(
      'class',
      index % 2 === 0 ? 'crazywall-string' : 'crazywall-string crazywall-string-alt',
    );
    svg.appendChild(path);
  });
}

function syncBoardMetrics(board: HTMLElement): void {
  const footer = document.querySelector('footer.footer');
  if (footer) {
    board.style.setProperty('--footer-height', `${Math.ceil(footer.getBoundingClientRect().height)}px`);
  }
  drawStrings(board);
}

function renderCrazywall(): void {
  const script = document.getElementById('crazywall-data') as HTMLScriptElement | null;
  const board = document.getElementById('crazywall');
  if (!script || !board) {
    return;
  }
  let page: AnnotationCollection;
  try {
    page = JSON.parse(script.textContent || '{}') as AnnotationCollection;
  } catch {
    return;
  }
  const items = page.items ?? [];
  if (items.length === 0) {
    return;
  }
  const target =
    document.getElementById('crazywall-videos') ??
    (board.querySelector('#crazywall-videos') as HTMLElement | null) ??
    board;
  const fragment = document.createDocumentFragment();
  items.forEach((annotation) => {
    const motivations = Array.isArray(annotation.motivation)
      ? annotation.motivation
      : [annotation.motivation];
    if (motivations.includes('commenting')) {
      return;
    }
    fragment.appendChild(buildCard(annotation));
  });
  target.appendChild(fragment);
  board.addEventListener('click', playInline);

  // Cards move on hover (straighten, lift, scale) and their sizes
  // settle after fonts and thumbnails arrive — keep the strings
  // attached to the pins through all of it
  const cards = board.querySelectorAll<HTMLElement>('.crazyboard-card');
  const redraw = () => drawStrings(board);
  cards.forEach((card) => {
    card.addEventListener('mouseenter', redraw);
    card.addEventListener('mouseleave', redraw);
    card.addEventListener('transitionend', redraw);
  });

  syncBoardMetrics(board);
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => syncBoardMetrics(board));
    observer.observe(board);
    cards.forEach((card) => observer.observe(card));
  } else {
    window.addEventListener('resize', () => syncBoardMetrics(board));
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderCrazywall);
} else {
  renderCrazywall();
}
