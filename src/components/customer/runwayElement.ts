import { RUNWAY_CATALOG_JSON } from '@/data/runwayCatalog';

const BAG_STORAGE_KEY = 'runway-styling-bag-v3';
const MAX_BAG_ENTRIES = 50;
const MAX_ITEM_QTY = 20;

interface BagEntry {
  id: number;
  quantity: number;
}

interface CatalogVariant {
  id: number;
  a: boolean;
  o: string[];
}

interface CatalogItem {
  id: string;
  name: string;
  type: string;
  price: number;
  image: string;
  sizes: string[];
  variants: CatalogVariant[];
  url: string;
}

interface CatalogData {
  source: string;
  looks: Array<{ name: string; description: string; image: string; products: string[] }>;
  items: CatalogItem[];
}

let cachedCatalog: CatalogData | null = null;
let toastTimer: number | null = null;

function validateCatalog(raw: unknown): CatalogData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('The product list could not load.');
  }
  const obj = raw as CatalogData;
  if (!Array.isArray(obj.items)) {
    throw new Error('The product list is unavailable.');
  }
  for (const item of obj.items) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.price !== 'number' ||
      !Number.isFinite(item.price) ||
      item.price < 0 ||
      !Array.isArray(item.variants)
    ) {
      throw new Error('The product list is unavailable.');
    }
    for (const v of item.variants) {
      if (
        !v ||
        !Number.isSafeInteger(v.id) ||
        typeof v.a !== 'boolean' ||
        !Array.isArray(v.o) ||
        v.o.some((val) => typeof val !== 'string')
      ) {
        throw new Error('The product list is unavailable.');
      }
    }
  }
  return obj;
}

function getCatalog(): CatalogData {
  if (!cachedCatalog) {
    cachedCatalog = validateCatalog(RUNWAY_CATALOG_JSON);
  }
  return cachedCatalog;
}

function loadBag(): BagEntry[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: BagEntry[] = [];
    for (const entry of parsed) {
      if (
        entry &&
        Number.isSafeInteger(entry.id) &&
        Number.isSafeInteger(entry.quantity) &&
        entry.quantity >= 1 &&
        entry.quantity <= MAX_ITEM_QTY
      ) {
        out.push({ id: entry.id, quantity: entry.quantity });
      }
      if (out.length >= MAX_BAG_ENTRIES) break;
    }
    return out;
  } catch {
    return [];
  }
}

function saveBag(entries: BagEntry[]): void {
  try {
    window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_BAG_ENTRIES)));
  } catch {
    // ignore storage errors
  }
}

function findVariantInfo(variantId: number): { item: CatalogItem; variant: CatalogVariant } | null {
  const catalog = getCatalog();
  for (const item of catalog.items) {
    const variant = item.variants.find((v) => v.id === variantId);
    if (variant) return { item, variant };
  }
  return null;
}

function formatMoney(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

function showToast(message: string): void {
  const el = document.getElementById('bag-status');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-on');
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    el.classList.remove('is-on');
    toastTimer = null;
  }, 2500);
}

function updateCounts(entries: BagEntry[]): void {
  const total = entries.reduce((sum, e) => sum + e.quantity, 0);
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = String(total);
  });
}

export function renderBagDialog(): void {
  const entries = loadBag();
  updateCounts(entries);

  const container = document.getElementById('bag-items');
  const totalEl = document.getElementById('bag-total');
  const exportBtn = document.getElementById('export-bag') as HTMLButtonElement | null;
  if (!container || !totalEl || !exportBtn) return;

  container.replaceChildren();

  if (entries.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'bag-note';
    empty.textContent = 'Your styling bag is empty. Choose a size beside a piece to save it.';
    container.appendChild(empty);
    totalEl.textContent = '';
    exportBtn.disabled = true;
    return;
  }

  let subtotal = 0;

  for (const entry of entries) {
    const info = findVariantInfo(entry.id);
    if (!info) continue;
    const { item, variant } = info;
    const parsedUrl = new URL(item.url);
    if (parsedUrl.hostname !== 'nike-makknzjs.myshopify.com') {
      throw new Error('Invalid product URL.');
    }

    subtotal += item.price * entry.quantity;

    const row = document.createElement('div');
    row.className = 'bag-row';

    const img = document.createElement('img');
    img.src = item.image;
    img.alt = item.name;
    img.width = 60;
    img.height = 80;
    img.loading = 'lazy';
    img.decoding = 'async';

    const details = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = item.name;

    const meta = document.createElement('p');
    const size = variant.o[0] || '';
    meta.textContent = `Size ${size} · Quantity ${entry.quantity} · ${formatMoney(item.price)}`;

    const link = document.createElement('a');
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'View original piece ↗';

    details.append(title, meta, link);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.setAttribute('aria-label', `Remove ${item.name}`);
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => {
      const next = loadBag().filter((e) => e.id !== entry.id);
      saveBag(next);
      renderBagDialog();
    });

    row.append(img, details, removeBtn);
    container.appendChild(row);
  }

  totalEl.textContent = `Reference subtotal ${formatMoney(subtotal)}`;
  exportBtn.disabled = false;
}

export function addToStylingBag(items: Array<{ id: number; quantity: number }>): void {
  const entries = loadBag();
  for (const req of items) {
    const info = findVariantInfo(req.id);
    if (!info || !info.variant.a) {
      throw new Error('Please choose an available size.');
    }
    const existing = entries.find((e) => e.id === req.id);
    if (existing) {
      existing.quantity = Math.min(MAX_ITEM_QTY, existing.quantity + (req.quantity || 1));
    } else if (entries.length < MAX_BAG_ENTRIES) {
      entries.push({ id: req.id, quantity: Math.min(MAX_ITEM_QTY, req.quantity || 1) });
    }
  }
  saveBag(entries);
  renderBagDialog();
  showToast(items.length === 1 ? 'Piece saved to your styling bag' : 'Look saved to your styling bag');
}

export function initRunwayBag(): () => void {
  renderBagDialog();

  const dialog = document.getElementById('bag-dialog') as HTMLDialogElement | null;
  const openBtn = document.getElementById('open-bag');
  const closeBtn = document.getElementById('close-bag');
  const exportBtn = document.getElementById('export-bag');

  const onOpen = () => {
    renderBagDialog();
    dialog?.showModal();
  };
  const onClose = () => {
    dialog?.close();
  };
  const onDialogClick = (e: MouseEvent) => {
    if (!dialog || e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) {
      dialog.close();
    }
  };
  const onExport = () => {
    const entries = loadBag();
    if (entries.length === 0) return;
    const parts: string[] = [
      'RUNWAY — STYLING SHORTLIST',
      'Reference prices; no order or payment has been placed.',
      '',
    ];
    for (const entry of entries) {
      const info = findVariantInfo(entry.id);
      if (!info) continue;
      const size = info.variant.o[0] || '';
      parts.push(`${info.item.name} · Size ${size} · Quantity ${entry.quantity}`);
      parts.push(info.item.url);
    }
    const blob = new Blob([parts.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'runway-outfit-shortlist.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  openBtn?.addEventListener('click', onOpen);
  closeBtn?.addEventListener('click', onClose);
  dialog?.addEventListener('click', onDialogClick);
  exportBtn?.addEventListener('click', onExport);

  return () => {
    openBtn?.removeEventListener('click', onOpen);
    closeBtn?.removeEventListener('click', onClose);
    dialog?.removeEventListener('click', onDialogClick);
    exportBtn?.removeEventListener('click', onExport);
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
  };
}

/* ============================================================================
 * <runway-section> Custom Element
 * ========================================================================== */

interface BodyState {
  el: HTMLElement;
  index: number;
  lookIndex: number;
  w: number;
  x: number;
  v: number;
  g: number;
  lastGoal: number;
  trip: boolean;
  from: number;
  lastBlur: string;
}

const SPRING_K = 95;
const SPRING_C = 2 * Math.sqrt(SPRING_K); // ~19.49358869
const PHONE_BP = 749;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function wrapN(v: number, n: number): number {
  return ((v % n) + n) % n;
}

function wrapPi(phi: number): number {
  const twoPi = Math.PI * 2;
  let r = ((phi % twoPi) + twoPi) % twoPi;
  if (r > Math.PI) r -= twoPi;
  return r;
}

export class RunwaySectionElement extends HTMLElement {
  private stage: HTMLElement | null = null;
  private actorsEl: HTMLElement | null = null;
  private liveEl: HTMLElement | null = null;
  private piecesEl: HTMLElement | null = null;
  private panelEl: HTMLElement | null = null;
  private autoBtn: HTMLElement | null = null;
  private cursorEl: HTMLElement | null = null;
  private lbEl: HTMLElement | null = null;
  private lbStageEl: HTMLElement | null = null;
  private lbKickerEl: HTMLElement | null = null;
  private lbNameEl: HTMLElement | null = null;
  private lbCloseBtn: HTMLElement | null = null;

  private bodies: BodyState[] = [];
  private heroes: HTMLElement[] = [];
  private ticks: HTMLElement[] = [];
  private panels: HTMLElement[] = [];

  private lookCount = 6;
  private bodyCount = 12;
  private index = 0;
  private target = 0;
  private cur = 0;
  private vel = 0;
  private still = false;

  private mode: 'ring' | 'classic' = 'ring';
  private isPhone = false;
  private W = 800;
  private H = 600;
  private unit = 240;
  private fs = 1.08;
  private latchedVH = 0;
  private lastVW = 0;

  private playing = false;
  private visible = true;
  private dragging = false;
  private panelHover = false;
  private zoomed = false;
  private engaged = false;
  private reduceMotion = false;
  private revealed = false;

  private rafId: number | null = null;
  private lastTime = 0;
  private autoTimer: number | null = null;
  private resizeTimer: number | null = null;
  private lbCloseTimer: number | null = null;
  private wheelLockUntil = 0;
  private wheelAcc = 0;
  private suppressClickUntil = 0;

  private pointerDown = false;
  private pointerId = -1;
  private startX = 0;
  private startY = 0;
  private startTarget = 0;
  private dragAbandoned = false;
  private velSamples: Array<{ x: number; time: number }> = [];

  private cursorRaf: number | null = null;
  private cursorX = 0;
  private cursorY = 0;
  private cursorTX = 0;
  private cursorTY = 0;
  private cursorHasPos = false;

  private ioVis: IntersectionObserver | null = null;
  private ioReveal: IntersectionObserver | null = null;
  private roStage: ResizeObserver | null = null;

  private sheetHost: HTMLDivElement | null = null;
  private activePicker: { card: HTMLElement; picker: HTMLElement; placeholder: Comment; plus: HTMLElement } | null = null;

  private lbModel: HTMLElement | null = null;
  private activeRunwayFigure: HTMLElement | null = null;

  private cleanupFns: Array<() => void> = [];

  connectedCallback(): void {
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.classList.add('rw--js');

    this.stage = this.querySelector('[data-rw-stage]');
    this.actorsEl = this.querySelector('[data-rw-actors]');
    this.liveEl = this.querySelector('[data-rw-live]');
    this.piecesEl = this.querySelector('[data-rw-pieces]');
    this.panelEl = this.querySelector('.rw__panel');
    this.autoBtn = this.querySelector('[data-rw-auto]');
    this.cursorEl = this.querySelector('[data-rw-cursor]');
    this.lbEl = this.querySelector('[data-rw-lb]');
    this.lbStageEl = this.querySelector('[data-rw-lb-stage]');
    this.lbKickerEl = this.querySelector('[data-rw-lb-kicker]');
    this.lbNameEl = this.querySelector('[data-rw-lb-name]');
    this.lbCloseBtn = this.querySelector('[data-rw-zoom-close]');

    this.heroes = Array.from(this.querySelectorAll('[data-rw-hero]'));
    this.ticks = Array.from(this.querySelectorAll('[data-rw-tick]'));
    this.panels = Array.from(this.querySelectorAll('[data-rw-panel]'));
    this.lookCount = this.heroes.length || 6;
    this.bodyCount = this.lookCount * Math.ceil(8 / this.lookCount);

    this.setupBodies();
    this.setupImages();
    this.setupPickersInitial();
    this.setupCursor();
    this.setupObservers();
    this.bindEvents();

    this.measure();

    const startOffset = this.reduceMotion ? 0 : 1.15;
    this.cur = -startOffset;
    this.target = 0;
    this.vel = 0;
    for (const b of this.bodies) {
      const g = wrapN(b.index - this.target, this.bodyCount);
      b.lastGoal = g;
      b.g = g + startOffset;
      b.x = g + startOffset;
      b.v = 0;
    }

    this.setIndex(0, true);
    this.renderAll();
    this.kick();

    if (this.dataset.autoplay === 'true' && !this.reduceMotion) {
      this.play(true);
    }
  }

  disconnectedCallback(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.cursorRaf !== null) cancelAnimationFrame(this.cursorRaf);
    if (this.autoTimer !== null) clearTimeout(this.autoTimer);
    if (this.resizeTimer !== null) clearTimeout(this.resizeTimer);
    if (this.lbCloseTimer !== null) clearTimeout(this.lbCloseTimer);

    this.ioVis?.disconnect();
    this.ioReveal?.disconnect();
    this.roStage?.disconnect();

    this.dockActivePicker();
    this.sheetHost?.remove();
    this.sheetHost = null;

    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
  }

  private setupBodies(): void {
    if (!this.actorsEl) return;
    const originals = Array.from(this.actorsEl.querySelectorAll<HTMLElement>('[data-rw-model]'));
    const allEls: HTMLElement[] = [...originals];

    while (allEls.length < this.bodyCount && originals.length > 0) {
      const src = originals[allEls.length % originals.length];
      const clone = src.cloneNode(true) as HTMLElement;
      const idx = allEls.length;
      clone.dataset.index = String(idx);
      clone.setAttribute('data-rw-clone', '');
      clone.querySelectorAll('img').forEach((img) => {
        img.loading = 'lazy';
      });
      this.actorsEl.appendChild(clone);
      allEls.push(clone);
    }

    this.bodies = allEls.map((el, i) => ({
      el,
      index: i,
      lookIndex: i % this.lookCount,
      w: el.offsetWidth || 300,
      x: i,
      v: 0,
      g: i,
      lastGoal: i,
      trip: false,
      from: i,
      lastBlur: '',
    }));
  }

  private setupImages(): void {
    const imgs = Array.from(this.querySelectorAll<HTMLImageElement>('img[data-model-image]'));
    for (const img of imgs) {
      const mark = () => img.classList.add('is-decoded');
      if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') {
          img.decode().then(mark).catch(mark);
        } else {
          mark();
        }
      } else {
        const onLoad = () => {
          if (typeof img.decode === 'function') {
            img.decode().then(mark).catch(mark);
          } else {
            mark();
          }
        };
        img.addEventListener('load', onLoad, { once: true });
      }
    }

    // Feet detection on each hero's data-probe
    this.heroes.forEach((hero, lookIdx) => {
      const probeUrl = hero.getAttribute('data-probe');
      if (!probeUrl) return;
      const probeImg = new Image();
      probeImg.crossOrigin = 'anonymous';
      probeImg.decoding = 'async';
      probeImg.onload = () => {
        try {
          const w = 48;
          const h = Math.max(1, Math.round((probeImg.naturalHeight / probeImg.naturalWidth) * w));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(probeImg, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          let lastRow = h - 1;
          outer: for (let y = h - 1; y >= 0; y--) {
            const rowOffset = y * w * 4;
            for (let x = 0; x < w; x++) {
              if (data[rowOffset + x * 4 + 3] > 40) {
                lastRow = y;
                break outer;
              }
            }
          }
          const foot = clamp((h - 1 - lastRow) / h, 0, 0.4);
          const val = foot.toFixed(4);
          hero.style.setProperty('--rw-foot', val);
          for (const b of this.bodies) {
            if (b.lookIndex === lookIdx) {
              b.el.style.setProperty('--rw-foot', val);
            }
          }
        } catch {
          // tainted canvas or decode error: keep 0
        }
      };
      probeImg.src = probeUrl;
    });
  }

  private setupPickersInitial(): void {
    const cards = Array.from(this.querySelectorAll<HTMLElement>('.rw__item[data-rw-card]'));
    for (const card of cards) {
      this.syncCardVariants(card, false);
    }
  }

  private setupCursor(): void {
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!canHover || !this.cursorEl || !this.stage) {
      this.cursorEl?.remove();
      this.cursorEl = null;
      return;
    }

    this.classList.add('rw--cursor');

    const stepCursor = () => {
      const factor = this.reduceMotion ? 1 : 0.18;
      this.cursorX += (this.cursorTX - this.cursorX) * factor;
      this.cursorY += (this.cursorTY - this.cursorY) * factor;
      if (this.cursorEl) {
        this.cursorEl.style.transform = `translate3d(${this.cursorX.toFixed(2)}px, ${this.cursorY.toFixed(2)}px, 0)`;
      }
      if (Math.hypot(this.cursorTX - this.cursorX, this.cursorTY - this.cursorY) >= 0.2) {
        this.cursorRaf = requestAnimationFrame(stepCursor);
      } else {
        this.cursorX = this.cursorTX;
        this.cursorY = this.cursorTY;
        if (this.cursorEl) {
          this.cursorEl.style.transform = `translate3d(${this.cursorX.toFixed(2)}px, ${this.cursorY.toFixed(2)}px, 0)`;
        }
        this.cursorRaf = null;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !this.stage || !this.cursorEl) return;
      const rect = this.stage.getBoundingClientRect();
      this.cursorTX = e.clientX - rect.left;
      this.cursorTY = e.clientY - rect.top;

      if (!this.cursorHasPos) {
        this.cursorX = this.cursorTX;
        this.cursorY = this.cursorTY;
        this.cursorHasPos = true;
        this.cursorEl.style.transform = `translate3d(${this.cursorX}px, ${this.cursorY}px, 0)`;
        this.cursorEl.classList.add('is-on');
      } else if (!this.cursorEl.classList.contains('is-on')) {
        this.cursorEl.classList.add('is-on');
      }

      const target = e.target as HTMLElement | null;
      const overZoom = Boolean(target?.closest('.rw__zoom')) && !this.dragging;
      const overLink = Boolean(target?.closest('.rw__pin, .rw__hit')) && !this.dragging;
      this.cursorEl.classList.toggle('is-view', overZoom);
      this.cursorEl.classList.toggle('is-link', overLink);

      if (this.cursorRaf === null) {
        this.cursorRaf = requestAnimationFrame(stepCursor);
      }
    };

    const onLeave = () => {
      this.cursorHasPos = false;
      this.cursorEl?.classList.remove('is-on', 'is-link', 'is-view');
    };

    this.stage.addEventListener('pointermove', onMove);
    this.stage.addEventListener('pointerleave', onLeave);
    this.cleanupFns.push(() => {
      this.stage?.removeEventListener('pointermove', onMove);
      this.stage?.removeEventListener('pointerleave', onLeave);
    });
  }

  private setupObservers(): void {
    this.ioVis = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        this.visible = Boolean(entry?.isIntersecting);
        if (this.visible) {
          this.kick();
          if (this.playing) this.scheduleAutoplay();
        } else {
          if (this.autoTimer !== null) {
            clearTimeout(this.autoTimer);
            this.autoTimer = null;
          }
        }
      },
      { threshold: 0 }
    );
    this.ioVis.observe(this);

    if (this.reduceMotion) {
      this.revealed = true;
      this.classList.add('is-revealed');
    } else {
      this.ioReveal = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting) && !this.revealed) {
            this.revealed = true;
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                this.classList.add('is-revealed');
              });
            });
            this.ioReveal?.disconnect();
          }
        },
        { threshold: 0, rootMargin: '0px 0px -22% 0px' }
      );
      this.ioReveal.observe(this);
    }

    if (this.stage) {
      this.roStage = new ResizeObserver(() => this.measure());
      this.roStage.observe(this.stage);
    }
  }

  private bindEvents(): void {
    const onResize = () => {
      if (this.resizeTimer !== null) clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.measure(), 120);
    };
    window.addEventListener('resize', onResize);

    const onVisChange = () => {
      if (!document.hidden && this.visible) {
        this.kick();
        if (this.playing) this.scheduleAutoplay();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    // Panel hover pauses autoplay
    const onPanelEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        this.panelHover = true;
      }
    };
    const onPanelLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        this.panelHover = false;
        if (this.playing) this.restartAutoplayBar();
      }
    };
    this.panelEl?.addEventListener('pointerenter', onPanelEnter);
    this.panelEl?.addEventListener('pointerleave', onPanelLeave);

    // Engage on panel interaction
    const onPanelClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input, select, label')) {
        this.engage();
      }
    };
    const onPanelChange = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest<HTMLElement>('.rw__item[data-rw-card]');
      if (card) {
        this.engage();
        this.syncCardVariants(card, true);
      }
    };
    this.panelEl?.addEventListener('click', onPanelClick);
    this.panelEl?.addEventListener('change', onPanelChange);

    // Hover hot-linking on panel rows
    const onPanelOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('.rw__item[data-rw-card]');
      if (card) {
        const n = Number(card.dataset.rwCard);
        if (Number.isFinite(n)) this.hot(n, false);
      }
    };
    const onPanelOut = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest<HTMLElement>('.rw__item[data-rw-card]');
      const rel = e.relatedTarget as Node | null;
      if (card && (!rel || !card.contains(rel))) {
        this.clearHot();
      }
    };
    this.panelEl?.addEventListener('pointerover', onPanelOver);
    this.panelEl?.addEventListener('pointerout', onPanelOut);

    // Stage drag / swipe
    const onStageDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.zoomed) return;
      this.pointerDown = true;
      this.pointerId = e.pointerId;
      this.startX = e.clientX;
      this.startY = e.clientY;
      this.startTarget = this.target;
      this.dragAbandoned = false;
      this.velSamples = [{ x: e.clientX, time: performance.now() }];
    };

    const onStageMove = (e: PointerEvent) => {
      if (!this.pointerDown || e.pointerId !== this.pointerId || this.dragAbandoned) return;
      if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
        onStageUp(e);
        return;
      }
      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;

      if (!this.dragging) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
          this.dragAbandoned = true;
          this.pointerDown = false;
          return;
        }
        if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
          this.dragging = true;
          this.classList.add('is-dragging');
          this.setStill(false);
          try {
            this.stage?.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        } else {
          return;
        }
      }

      const now = performance.now();
      this.velSamples.push({ x: e.clientX, time: now });
      if (this.velSamples.length > 6) this.velSamples.shift();

      this.target = this.startTarget - dx / this.unit;
      this.kick();
    };

    const onStageUp = (e: PointerEvent) => {
      if (!this.pointerDown || e.pointerId !== this.pointerId) return;
      this.pointerDown = false;
      if (!this.dragging) return;

      this.dragging = false;
      this.classList.remove('is-dragging');
      this.suppressClickUntil = performance.now() + 60;
      try {
        if (this.stage?.hasPointerCapture(e.pointerId)) {
          this.stage.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }

      const dx = e.clientX - this.startX;
      const first = this.velSamples[0];
      const last = this.velSamples[this.velSamples.length - 1];
      const dt = first && last ? last.time - first.time : 0;
      const vx = dt > 0 ? (last.x - first.x) / dt : 0; // px/ms
      const from = Math.round(this.startTarget);

      if (this.isPhone) {
        if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) {
          this.moveTo(from + (dx > 0 ? -1 : 1));
        } else {
          this.moveTo(from);
        }
      } else {
        let i = Math.round(this.target - (vx * 160) / this.unit);
        if (i === from && Math.abs(vx) > 0.3) {
          i = from + (vx > 0 ? -1 : 1);
        }
        i = clamp(i, from - 2, from + 2);
        this.moveTo(i);
      }
    };

    this.stage?.addEventListener('pointerdown', onStageDown);
    this.stage?.addEventListener('pointermove', onStageMove);
    this.stage?.addEventListener('pointerup', onStageUp);
    this.stage?.addEventListener('pointercancel', onStageUp);

    // Trackpad horizontal wheel
    const onWheel = (e: WheelEvent) => {
      if (this.zoomed) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (now < this.wheelLockUntil) return;
      this.wheelAcc += e.deltaX;
      if (Math.abs(this.wheelAcc) > 45) {
        if (this.wheelAcc > 0) this.next();
        else this.prev();
        this.wheelAcc = 0;
        this.wheelLockUntil = now + 520;
      }
    };
    this.stage?.addEventListener('wheel', onWheel, { passive: false });

    // Keyboard
    const onStageKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.prev();
      }
    };
    this.stage?.addEventListener('keydown', onStageKey);

    const onSectionKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (this.activePicker) {
        const plus = this.activePicker.plus;
        this.dockActivePicker();
        plus.focus();
      } else if (this.zoomed) {
        this.closePopup();
      }
    };
    this.addEventListener('keydown', onSectionKey);

    // Click suppression after drag
    const onClickCapture = (e: MouseEvent) => {
      if (performance.now() < this.suppressClickUntil) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    this.addEventListener('click', onClickCapture, true);

    // Delegated click router
    const onSectionClick = (e: MouseEvent) => {
      this.handleClick(e);
    };
    this.addEventListener('click', onSectionClick);

    this.cleanupFns.push(() => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisChange);
      this.panelEl?.removeEventListener('pointerenter', onPanelEnter);
      this.panelEl?.removeEventListener('pointerleave', onPanelLeave);
      this.panelEl?.removeEventListener('click', onPanelClick);
      this.panelEl?.removeEventListener('change', onPanelChange);
      this.panelEl?.removeEventListener('pointerover', onPanelOver);
      this.panelEl?.removeEventListener('pointerout', onPanelOut);
      this.stage?.removeEventListener('pointerdown', onStageDown);
      this.stage?.removeEventListener('pointermove', onStageMove);
      this.stage?.removeEventListener('pointerup', onStageUp);
      this.stage?.removeEventListener('pointercancel', onStageUp);
      this.stage?.removeEventListener('wheel', onWheel);
      this.stage?.removeEventListener('keydown', onStageKey);
      this.removeEventListener('keydown', onSectionKey);
      this.removeEventListener('click', onClickCapture, true);
      this.removeEventListener('click', onSectionClick);
    });
  }

  private handleClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // 1. pick-close
    if (target.closest('[data-rw-pick-close]')) {
      const plus = this.activePicker?.plus;
      this.dockActivePicker();
      plus?.focus();
      return;
    }

    // 2. popup close button
    if (target.closest('[data-rw-zoom-close]')) {
      this.closePopup();
      return;
    }

    // 3. click on popup backdrop or popup stage (beside the model)
    if (this.zoomed && target.closest('[data-rw-lb]') && !target.closest('.rw__lb-model')) {
      this.closePopup();
      return;
    }

    // 4. [data-rw-zoom]
    if (target.closest('[data-rw-zoom]')) {
      this.openPopup();
      return;
    }

    // 5. next
    if (target.closest('[data-rw-next]')) {
      this.next();
      return;
    }

    // 6. prev
    if (target.closest('[data-rw-prev]')) {
      this.prev();
      return;
    }

    // 7. tick
    const tick = target.closest<HTMLElement>('[data-rw-tick]');
    if (tick) {
      const i = Number(tick.dataset.rwTick);
      if (Number.isFinite(i)) this.go(i);
      return;
    }

    // 8. autoplay toggle
    if (target.closest('[data-rw-auto]')) {
      if (!this.playing) this.engaged = false;
      this.play(!this.playing);
      return;
    }

    // 9. pin
    const pin = target.closest<HTMLElement>('[data-rw-pin]');
    if (pin) {
      this.engage();
      const n = Number(pin.dataset.rwPin);
      if (Number.isFinite(n)) this.hot(n, true);
      return;
    }

    // 10. queue body [data-rw-go]
    const goBtn = target.closest<HTMLElement>('[data-rw-go]');
    if (goBtn) {
      const bodyEl = goBtn.closest<HTMLElement>('[data-rw-model]');
      const bodyIdx = Number(bodyEl?.dataset.index);
      const b = this.bodies.find((item) => item.index === bodyIdx);
      if (b) {
        const k = this.getBodyRank(b);
        if (k === 0) {
          this.openPopup();
        } else if (Math.abs(k) < 6) {
          this.moveTo(Math.round(this.target) + k);
        }
      }
      return;
    }

    // 11. size confirm
    const confirmBtn = target.closest<HTMLElement>('[data-rw-confirm]');
    if (confirmBtn) {
      const picker = confirmBtn.closest<HTMLElement>('[data-rw-picker]');
      const card =
        this.activePicker && this.activePicker.picker === picker
          ? this.activePicker.card
          : confirmBtn.closest<HTMLElement>('.rw__item[data-rw-card]');
      if (card) {
        this.engage();
        card.dataset.touched = '1';
        this.addSingleCard(card);
      }
      return;
    }

    // 12. plus button
    const addBtn = target.closest<HTMLElement>('[data-rw-add]');
    if (addBtn) {
      const card = addBtn.closest<HTMLElement>('.rw__item[data-rw-card]');
      if (card && !card.classList.contains('is-added') && !card.classList.contains('is-loading')) {
        this.engage();
        this.toggleCardPicker(card);
      }
      return;
    }

    // 13. add full look
    const allBtn = target.closest<HTMLElement>('[data-rw-all]');
    if (allBtn) {
      const panel = allBtn.closest<HTMLElement>('[data-rw-panel]');
      if (panel) {
        this.engage();
        this.addFullLook(panel);
      }
    }
  }

  private getHeaderHeight(): number {
    let sum = 0;
    const selectors =
      'header.landing-header, .shopify-section-group-header-group, #shopify-section-header, #shopify-section-announcement-bar';
    document.querySelectorAll<HTMLElement>(selectors).forEach((el) => {
      if (el.contains(this)) return;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      sum += el.getBoundingClientRect().height;
    });
    return sum;
  }

  private measure(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const wasPhone = this.isPhone;
    this.isPhone = vw <= PHONE_BP;
    this.mode = this.isPhone ? 'classic' : 'ring';

    if (this.isPhone) {
      if (vw !== this.lastVW || Math.abs(vh - this.latchedVH) >= 160 || this.latchedVH === 0) {
        this.latchedVH = vh;
        this.lastVW = vw;
      }
      const pct = clamp(Number(this.dataset.mheightVh || 109), 50, 120);
      const frameH = Math.round((this.latchedVH * pct) / 100);
      this.style.setProperty('--rw-frame-h', `${frameH}px`);
    } else {
      const headerH = this.getHeaderHeight();
      const frameH = Math.max(380, Math.round(vh - headerH));
      this.style.setProperty('--rw-frame-h', `${frameH}px`);
    }

    if (wasPhone && !this.isPhone) {
      this.dockActivePicker();
    }

    if (!this.stage) return;
    const rect = this.stage.getBoundingClientRect();
    this.W = rect.width || 800;
    this.H = rect.height || 600;

    this.fs = this.mode === 'ring' ? 1.08 : 1;
    this.stage.style.setProperty('--rw-fs', String(this.fs));

    const modelH =
      this.mode === 'ring'
        ? Math.max(200, Math.round((this.H - 34 - 18) / 1.08))
        : Math.max(200, Math.round(this.H - (this.isPhone ? 24 : 36) - 18));
    this.stage.style.setProperty('--rw-model-h', `${modelH}px`);

    const hx = this.mode === 'ring' ? 0.5 * this.W : 0.3 * this.W;
    const hy = this.mode === 'ring' ? 34 : 22;
    this.stage.style.setProperty('--rw-hx', `${hx.toFixed(1)}px`);
    this.stage.style.setProperty('--rw-hy', `${hy}px`);
    this.style.setProperty('--rw-ax', `${((hx / this.W) * 100).toFixed(2)}%`);

    this.unit =
      this.mode === 'ring'
        ? Math.max(this.isPhone ? 90 : 120, 0.3 * this.W)
        : Math.max(90, this.W * 0.32 * 1.6);

    for (const b of this.bodies) {
      b.w = b.el.offsetWidth || Math.round(modelH * 0.5625);
    }

    if (this.zoomed && this.lbModel && this.lbStageEl) {
      const sRect = this.lbStageEl.getBoundingClientRect();
      const h = Math.max(160, Math.min(sRect.height, sRect.width / 0.5625));
      this.lbModel.style.setProperty('--rw-model-h', `${Math.round(h)}px`);
      const sizes = `${Math.round(h * 0.5625)}px`;
      this.lbModel.querySelectorAll('img[data-model-image]').forEach((img) => {
        img.setAttribute('sizes', sizes);
      });
    }

    this.renderAll();
  }

  private setStill(val: boolean): void {
    if (this.still === val) return;
    this.still = val;
    this.classList.toggle('rw--still', val);
  }

  private getBodyRank(b: BodyState): number {
    if (this.mode === 'ring') {
      const step = (Math.PI * 2) / this.bodyCount;
      const phi = wrapPi((b.index - this.cur) * step);
      return Math.round(phi / step);
    }
    const g = wrapN(b.index - Math.round(this.target), this.bodyCount);
    return g > this.bodyCount / 2 ? g - this.bodyCount : g;
  }

  private setIndex(i: number, silent = false): void {
    const idx = wrapN(i, this.lookCount);
    this.index = idx;

    // Update body accessibility
    for (const b of this.bodies) {
      const k = this.getBodyRank(b);
      const maxK = this.mode === 'ring' ? 2 : 3;
      const hit = b.el.querySelector<HTMLElement>('.rw__hit');
      if (k !== 0 && Math.abs(k) <= maxK) {
        b.el.removeAttribute('aria-hidden');
        if (hit) hit.tabIndex = 0;
      } else {
        b.el.setAttribute('aria-hidden', 'true');
        if (hit) hit.tabIndex = -1;
      }
    }

    if (silent) {
      this.style.setProperty('--rw-progress', ((idx + 1) / this.lookCount).toFixed(3));
      this.kick();
      return;
    }

    if (this.zoomed) this.closePopup();
    if (this.isPhone) this.dockActivePicker();

    this.style.setProperty('--rw-progress', ((idx + 1) / this.lookCount).toFixed(3));

    // Toggle heroes
    this.heroes.forEach((hero, hi) => {
      const isCurrent = hi === idx;
      const wasCurrent = hero.classList.contains('is-on');
      hero.classList.toggle('is-on', isCurrent);
      hero.classList.toggle('was', !isCurrent && wasCurrent);
      hero.setAttribute('aria-hidden', isCurrent ? 'false' : 'true');
      const zoomBtn = hero.querySelector<HTMLElement>('[data-rw-zoom]');
      if (zoomBtn) zoomBtn.tabIndex = isCurrent ? 0 : -1;
    });

    // Light sweep
    if (!this.reduceMotion && this.stage) {
      this.stage.classList.remove('is-sweep');
      void this.stage.offsetWidth;
      this.stage.classList.add('is-sweep');
    }

    // Live region
    const activeHero = this.heroes[idx];
    const label = activeHero?.dataset.label || '';
    if (this.liveEl && label) {
      this.liveEl.textContent = label;
    }

    // Ticks
    this.ticks.forEach((tick, ti) => {
      tick.setAttribute('aria-current', ti === idx ? 'true' : 'false');
      tick.classList.toggle('is-past', ti < idx);
    });

    // Panels
    this.panels.forEach((p, pi) => {
      p.hidden = pi !== idx;
      p.classList.remove('is-in');
    });
    const activePanel = this.panels[idx];
    if (activePanel) {
      void activePanel.offsetWidth;
      activePanel.classList.add('is-in');
      const tpl = activePanel.querySelector<HTMLTemplateElement>('template[data-rw-pieces-text]');
      if (this.piecesEl && tpl) {
        this.piecesEl.textContent = tpl.content.textContent || '';
        this.piecesEl.classList.remove('is-swap');
        void this.piecesEl.offsetWidth;
        this.piecesEl.classList.add('is-swap');
      }
    }

    this.clearHot();
    if (this.playing) {
      this.restartAutoplayBar();
    }
    this.kick();
  }

  private moveTo(T: number): void {
    this.target = T;
    this.setStill(false);
    this.setIndex(T);
    this.kick();
  }

  private next(): void {
    this.moveTo(Math.round(this.target) + 1);
  }

  private prev(): void {
    this.moveTo(Math.round(this.target) - 1);
  }

  private go(i: number): void {
    let d = wrapN(i - this.index, this.lookCount);
    if (d > this.lookCount / 2) d -= this.lookCount;
    this.moveTo(Math.round(this.target) + d);
  }

  private play(on: boolean): void {
    this.playing = on;
    this.classList.toggle('is-playing', on);
    if (this.autoBtn) {
      this.autoBtn.classList.toggle('is-playing', on);
      this.autoBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (on) {
      this.restartAutoplayBar();
    } else {
      this.ticks.forEach((t) => t.classList.remove('is-run'));
      if (this.autoTimer !== null) {
        clearTimeout(this.autoTimer);
        this.autoTimer = null;
      }
    }
  }

  private restartAutoplayBar(): void {
    this.ticks.forEach((t) => t.classList.remove('is-run'));
    const current = this.ticks[this.index];
    if (current) {
      void current.offsetWidth;
      current.classList.add('is-run');
    }
    this.scheduleAutoplay();
  }

  private scheduleAutoplay(): void {
    if (this.autoTimer !== null) clearTimeout(this.autoTimer);
    if (!this.playing) return;
    const speed = Number(this.dataset.speed || 5000);
    this.autoTimer = window.setTimeout(() => {
      if (
        this.playing &&
        this.visible &&
        !this.dragging &&
        !document.hidden &&
        !this.panelHover &&
        !this.zoomed &&
        !this.engaged
      ) {
        this.next();
      } else if (this.playing) {
        this.restartAutoplayBar();
      }
    }, speed);
  }

  private engage(): void {
    if (this.engaged) return;
    this.engaged = true;
    this.play(false);
  }

  private kick(): void {
    if (!this.visible || document.hidden) return;
    if (this.rafId === null) {
      this.lastTime = 0;
      this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    }
  }

  private tick(ts: number): void {
    this.rafId = null;
    if (!this.visible || document.hidden) return;

    const dt = this.lastTime === 0 ? 1 / 60 : Math.min(0.034, (ts - this.lastTime) / 1000);
    this.lastTime = ts;

    let settled = true;

    if (this.mode === 'ring') {
      if (this.reduceMotion || this.dragging) {
        this.cur = this.target;
        this.vel = 0;
        settled = !this.dragging;
      } else {
        const sub = dt / 3;
        for (let s = 0; s < 3; s++) {
          const acc = -SPRING_K * (this.cur - this.target) - SPRING_C * this.vel;
          this.vel += acc * sub;
          this.cur += this.vel * sub;
        }
        if (Math.abs(this.cur - this.target) <= 0.0005 && Math.abs(this.vel) <= 0.0005) {
          this.cur = this.target;
          this.vel = 0;
          settled = true;
        } else {
          settled = false;
        }
      }
    } else {
      // Classic mode
      const N = this.bodyCount;
      for (const b of this.bodies) {
        const goal = wrapN(b.index - this.target, N);
        if (Math.abs(goal - b.lastGoal) > N / 2) {
          b.trip = true;
          b.from = b.x;
        }
        b.lastGoal = goal;

        if (this.reduceMotion) {
          b.g = goal;
          b.x = goal;
          b.v = 0;
          b.trip = false;
        } else {
          const tau = this.dragging ? 0.016 : b.trip ? 0.1 : 0.03 + 0.04 * Math.min(goal, 4);
          b.g += (goal - b.g) * (1 - Math.exp(-dt / tau));
          const sub = dt / 3;
          for (let s = 0; s < 3; s++) {
            const acc = -SPRING_K * (b.x - b.g) - SPRING_C * b.v;
            b.v += acc * sub;
            b.x += b.v * sub;
          }
          if (b.trip && Math.abs(b.x - goal) < 0.02) {
            b.trip = false;
          }
          if (Math.abs(b.x - goal) <= 0.0006 && Math.abs(b.v) <= 0.0006 && !b.trip) {
            b.x = goal;
            b.g = goal;
            b.v = 0;
          } else {
            settled = false;
          }
        }
      }
      if (this.dragging) settled = false;
    }

    this.setStill(settled);
    this.renderAll();

    if (!settled) {
      this.rafId = requestAnimationFrame((t) => this.tick(t));
    }
  }

  private put(
    b: BodyState,
    x: number,
    bottom: number,
    scale: number,
    opacity: number,
    blur: number,
    z: number
  ): void {
    const halfW = (b.w * scale) / 2;
    let op = opacity;
    if (x + halfW < -4 || x - halfW > this.W + 4) {
      op = 0;
    }
    const el = b.el;
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
    el.style.opacity = op.toFixed(3);
    el.style.zIndex = String(z);
    el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
    el.style.pointerEvents = op < 0.5 ? 'none' : '';

    const bRound = Math.round(blur * 10) / 10;
    const nextBlur = bRound <= 0.05 ? '' : `blur(${bRound.toFixed(1)}px)`;
    if (nextBlur !== b.lastBlur) {
      b.lastBlur = nextBlur;
      el.style.filter = nextBlur;
    }
  }

  private renderAll(): void {
    const W = this.W;
    const H = this.H;

    if (this.mode === 'ring') {
      const cx = 0.5 * W;
      const R = (this.isPhone ? 0.72 : 0.62) * W;
      const P = (this.isPhone ? 1.9 : 1.65) * W;
      const floor = H - 34;
      const horizon = 0.36 * H;
      const step = (Math.PI * 2) / this.bodyCount;

      for (const b of this.bodies) {
        const phi = wrapPi((b.index - this.cur) * step);
        const zDepth = R * (1 - Math.cos(phi));
        const persp = P / (P + zDepth);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (this.fs - 1) * clamp(1 - sl, 0, 1));
        const x = cx + R * Math.sin(phi) * persp;
        const feet = horizon + (floor - horizon) * persp;
        const bottom = H - feet;
        const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
        let op = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
        if (this.still && sl < 0.02) op = 0;
        const z = Math.round(scale * 1000);
        this.put(b, x, bottom, scale, op, blur, z);
      }
    } else {
      // Classic phone mode
      const ax = this.isPhone ? 0.3 : 0.4;
      const ay = this.isPhone ? 22 : 36;
      const sx = this.isPhone ? 0.32 : 0.125;
      const sy = this.isPhone ? 22 : 58;
      const sr = 0.76;
      const ex = this.isPhone ? 0.55 : 0.38;
      const d = this.isPhone ? 4 : 5;
      const N = this.bodyCount;

      for (const b of this.bodies) {
        const goal = wrapN(b.index - this.target, N);
        let k = b.x;
        let e = -1;

        if (b.trip) {
          const span = Math.abs(goal - b.from) || 1;
          const u = clamp(Math.abs(b.x - b.from) / span, 0, 1);
          if (goal > b.from) {
            if (u < 0.5) e = 2 * u * 1.4;
            else k = goal + 2 * (1 - u);
          } else {
            if (u < 0.5) k = b.from + 2 * u;
            else e = 2 * (1 - u) * 1.4;
          }
        } else if (k < 0) {
          e = Math.min(-k, 1.4);
        }

        if (e >= 0) {
          const x = W * (ax - ex * e);
          const bottom = ay - 22 * e;
          const scale = 1 + 0.14 * e;
          const op = Math.max(0, 1 - 1.05 * e);
          const blur = 4 * Math.min(e, 1);
          this.put(b, x, bottom, scale, op, blur, 1100);
        } else {
          const x = W * (ax + sx * k);
          const bottom = ay + sy * k;
          const scale = Math.pow(sr, k);
          let op = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (d - k));
          if (this.still && Math.abs(k) < 0.02) op = 0;
          const blur = Math.min(0.9 * k, 3.2);
          const z = 1000 - Math.round(10 * k);
          this.put(b, x, bottom, scale, op, blur, z);
        }
      }
    }
  }

  private clearHot(): void {
    this.querySelectorAll('.is-hot').forEach((el) => el.classList.remove('is-hot'));
    this.lbModel?.querySelectorAll('.is-hot').forEach((el) => el.classList.remove('is-hot'));
  }

  private hot(n: number, scroll: boolean): void {
    this.clearHot();
    const pinContainer = this.zoomed && this.lbModel ? this.lbModel : this.heroes[this.index];
    const pin = pinContainer?.querySelector<HTMLElement>(`[data-rw-pin="${n}"]`);
    pin?.classList.add('is-hot');

    const activePanel = this.panels[this.index];
    const card = activePanel?.querySelector<HTMLElement>(`.rw__item[data-rw-card="${n}"]`);
    if (!card) return;
    card.classList.add('is-hot');

    if (scroll) {
      this.revealCard(card);
    }
  }

  private revealCard(card: HTMLElement): void {
    const list = card.closest<HTMLElement>('.rw__items');
    const behavior: ScrollBehavior = this.reduceMotion ? 'auto' : 'smooth';
    if (list && list.scrollWidth > list.clientWidth + 2) {
      const listRect = list.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      list.scrollTo({ left: list.scrollLeft + (cardRect.left - listRect.left - 20), behavior });
    } else if (list && list.scrollHeight > list.clientHeight + 2) {
      list.scrollTo({ top: card.offsetTop - list.offsetTop - 12, behavior });
    } else {
      const rect = card.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight - 140) {
        window.scrollBy({ top: rect.top - 0.3 * window.innerHeight, behavior });
      }
    }
  }

  private syncCardVariants(card: HTMLElement, markTouched: boolean): void {
    const picker =
      this.activePicker?.card === card
        ? this.activePicker.picker
        : card.querySelector<HTMLElement>('[data-rw-picker]');
    if (!picker) return;

    const jsonEl = picker.querySelector<HTMLScriptElement>('script[data-rw-variants]');
    if (!jsonEl?.textContent) return;
    let variants: CatalogVariant[] = [];
    try {
      variants = JSON.parse(jsonEl.textContent) as CatalogVariant[];
    } catch {
      return;
    }

    const checked = picker.querySelector<HTMLInputElement>('input[data-rw-option]:checked');
    const selectedVal = checked?.value || '';

    picker.querySelectorAll<HTMLElement>('.rw__pill').forEach((pill) => {
      const input = pill.querySelector<HTMLInputElement>('input');
      if (!input) return;
      const avail = variants.some((v) => v.a && v.o[0] === input.value);
      pill.classList.toggle('is-unavailable', !avail);
    });

    const match = variants.find((v) => v.o[0] === selectedVal && v.a);
    const confirmBtn = picker.querySelector<HTMLButtonElement>('[data-rw-confirm]');
    const confirmLabel = picker.querySelector<HTMLElement>('[data-rw-confirm-label]');

    if (match) {
      card.dataset.selected = String(match.id);
      if (confirmBtn) confirmBtn.disabled = false;
      if (confirmLabel) confirmLabel.textContent = confirmLabel.dataset.add || 'Add to bag';
    } else {
      delete card.dataset.selected;
      if (confirmBtn) confirmBtn.disabled = true;
      if (confirmLabel) confirmLabel.textContent = this.dataset.msgSoldout || 'Sold out';
    }

    if (markTouched) {
      card.dataset.touched = '1';
    }
  }

  private toggleCardPicker(card: HTMLElement): void {
    const isPicking = card.classList.contains('is-picking');
    if (isPicking) {
      if (this.isPhone) {
        this.dockActivePicker();
      } else {
        this.closeInlinePicker(card);
      }
      return;
    }

    if (this.isPhone) {
      this.openSheetPicker(card);
    } else {
      this.openInlinePicker(card);
    }
  }

  private openInlinePicker(card: HTMLElement): void {
    const picker = card.querySelector<HTMLElement>('[data-rw-picker]');
    const plus = card.querySelector<HTMLElement>('[data-rw-add]');
    if (!picker || !plus) return;

    picker.hidden = false;
    card.classList.add('is-picking');
    plus.setAttribute('aria-expanded', 'true');
    this.revealCard(card);

    const checked = picker.querySelector<HTMLInputElement>('input[data-rw-option]:checked');
    checked?.focus({ preventScroll: true });
  }

  private closeInlinePicker(card: HTMLElement): void {
    const picker = card.querySelector<HTMLElement>('[data-rw-picker]');
    const plus = card.querySelector<HTMLElement>('[data-rw-add]');
    if (!picker || !plus) return;

    picker.hidden = true;
    card.classList.remove('is-picking');
    plus.setAttribute('aria-expanded', 'false');
  }

  private openSheetPicker(card: HTMLElement): void {
    this.dockActivePicker();
    const picker = card.querySelector<HTMLElement>('[data-rw-picker]');
    const plus = card.querySelector<HTMLElement>('[data-rw-add]');
    if (!picker || !plus) return;

    if (!this.sheetHost) {
      const host = document.createElement('div');
      host.className = 'rw-sheet-host';

      const scrim = document.createElement('button');
      scrim.type = 'button';
      scrim.className = 'rw__pick-scrim';
      scrim.setAttribute('data-rw-pick-close', '');
      scrim.tabIndex = -1;
      scrim.setAttribute('aria-hidden', 'true');
      host.appendChild(scrim);

      host.addEventListener('click', (e) => this.handleClick(e));
      host.addEventListener('change', (e) => {
        const t = e.target as HTMLElement | null;
        if (t?.matches('input[data-rw-option]') && this.activePicker) {
          this.engage();
          this.syncCardVariants(this.activePicker.card, true);
        }
      });
      host.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.activePicker) {
          const p = this.activePicker.plus;
          this.dockActivePicker();
          p.focus();
        }
      });

      document.body.appendChild(host);
      this.sheetHost = host;
    }

    // Copy computed tokens
    const cs = window.getComputedStyle(this);
    const props = [
      '--rw-panel',
      '--rw-text',
      '--rw-muted',
      '--rw-line',
      '--rw-accent',
      '--rw-on-accent',
      '--rw-btn-bg',
      '--rw-btn-fg',
      '--rw-btn-radius',
      '--rw-pill-radius',
      '--rw-bar-r',
      '--rw-thumb-radius',
      '--rw-pt-size',
      '--rw-price',
      '--rw-opt',
      '--rw-ease',
      '--rw-ease-sheet',
      '--rw-ease-spring',
    ];
    for (const p of props) {
      this.sheetHost.style.setProperty(p, cs.getPropertyValue(p));
    }
    this.sheetHost.style.fontFamily = cs.fontFamily;
    this.sheetHost.style.color = cs.color;

    const placeholder = document.createComment('rw-picker-slot');
    picker.parentNode?.insertBefore(placeholder, picker);
    this.sheetHost.appendChild(picker);

    picker.hidden = false;
    card.classList.add('is-picking');
    plus.setAttribute('aria-expanded', 'true');
    this.classList.add('rw--picking');

    this.activePicker = { card, picker, placeholder, plus };

    requestAnimationFrame(() => {
      this.sheetHost?.classList.add('is-open');
    });

    const checked = picker.querySelector<HTMLInputElement>('input[data-rw-option]:checked');
    checked?.focus({ preventScroll: true });
  }

  private dockActivePicker(): void {
    if (!this.activePicker) return;
    const { card, picker, placeholder, plus } = this.activePicker;
    picker.hidden = true;
    card.classList.remove('is-picking');
    plus.setAttribute('aria-expanded', 'false');
    placeholder.parentNode?.insertBefore(picker, placeholder);
    placeholder.remove();
    this.activePicker = null;
    this.classList.remove('rw--picking');
    this.sheetHost?.classList.remove('is-open');
  }

  private addSingleCard(card: HTMLElement): void {
    const variantId = Number(card.dataset.selected);
    const panel = card.closest<HTMLElement>('[data-rw-panel]');
    const msgEl = panel?.querySelector<HTMLElement>('[data-rw-msg]');
    if (msgEl) msgEl.textContent = '';

    if (!Number.isSafeInteger(variantId)) {
      if (msgEl) msgEl.textContent = this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
      return;
    }

    card.classList.add('is-loading');
    try {
      addToStylingBag([{ id: variantId, quantity: 1 }]);
      this.markCardAdded(card);
      if (this.isPhone && !this.reduceMotion && typeof navigator.vibrate === 'function') {
        navigator.vibrate(12);
      }
      if (panel) this.checkPanelComplete(panel);
    } catch {
      card.classList.remove('is-loading');
      if (msgEl) msgEl.textContent = this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
    }
  }

  private markCardAdded(card: HTMLElement): void {
    card.classList.remove('is-loading', 'is-picking');
    card.classList.add('is-added');
    if (this.activePicker?.card === card) {
      this.dockActivePicker();
    } else {
      const picker = card.querySelector<HTMLElement>('[data-rw-picker]');
      if (picker) picker.hidden = true;
    }
    const plus = card.querySelector<HTMLElement>('[data-rw-add]');
    if (plus) {
      const addedLabel = plus.getAttribute('data-added-label');
      if (addedLabel) plus.setAttribute('aria-label', addedLabel);
      plus.removeAttribute('aria-expanded');
    }
  }

  private checkPanelComplete(panel: HTMLElement): void {
    const cards = Array.from(panel.querySelectorAll<HTMLElement>('.rw__item[data-rw-card]'));
    if (cards.length >= 2 && cards.every((c) => c.classList.contains('is-added'))) {
      panel.classList.add('is-complete');
      const msgEl = panel.querySelector<HTMLElement>('[data-rw-msg]');
      if (msgEl) msgEl.textContent = '';
    }
  }

  private addFullLook(panel: HTMLElement): void {
    if (panel.classList.contains('is-complete')) return;
    const cta = panel.querySelector<HTMLButtonElement>('[data-rw-all]');
    if (!cta || cta.classList.contains('is-loading')) return;

    const msgEl = panel.querySelector<HTMLElement>('[data-rw-msg]');
    if (msgEl) msgEl.textContent = '';

    const cards = Array.from(panel.querySelectorAll<HTMLElement>('.rw__item[data-rw-card]')).filter(
      (c) => !c.classList.contains('is-added')
    );

    const ready: Array<{ card: HTMLElement; id: number }> = [];
    const pending: HTMLElement[] = [];

    for (const card of cards) {
      const id = Number(card.dataset.selected);
      if (card.dataset.touched === '1' && Number.isSafeInteger(id)) {
        ready.push({ card, id });
      } else {
        pending.push(card);
      }
    }

    if (ready.length > 0) {
      cta.classList.add('is-loading');
      ready.forEach((r) => r.card.classList.add('is-loading'));
      try {
        addToStylingBag(ready.map((r) => ({ id: r.id, quantity: 1 })));
        ready.forEach((r) => this.markCardAdded(r.card));
        this.checkPanelComplete(panel);
      } catch {
        ready.forEach((r) => r.card.classList.remove('is-loading'));
        if (msgEl) msgEl.textContent = this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
      } finally {
        cta.classList.remove('is-loading');
      }
    }

    if (pending.length > 0) {
      if (this.isPhone) {
        this.openSheetPicker(pending[0]);
      } else {
        pending.forEach((c) => this.openInlinePicker(c));
        this.revealCard(pending[0]);
      }
      if (msgEl) {
        const titles = pending.map((c) => c.dataset.title || '').filter(Boolean).join(', ');
        const tmpl = this.dataset.msgChoose || 'Pick a size for: [items]';
        msgEl.textContent = tmpl.replace('[items]', titles);
      }
    }
  }

  private openPopup(): void {
    if (this.zoomed || !this.lbEl || !this.lbStageEl) return;
    const hero = this.heroes[this.index];
    if (!hero) return;

    this.engage();
    this.clearHot();

    if (this.lbCloseTimer !== null) {
      clearTimeout(this.lbCloseTimer);
      this.lbCloseTimer = null;
    }

    const runwayFigure = hero.querySelector<HTMLElement>('.rw__figure');
    const a = runwayFigure?.getBoundingClientRect();
    this.activeRunwayFigure = runwayFigure;

    const wrapper = document.createElement('div');
    wrapper.className = 'rw__lb-model';

    const morph = hero.querySelector('.rw__morph');
    if (morph) {
      const shadow = morph.querySelector('.rw__shadow')?.cloneNode(true);
      const figure = morph.querySelector('.rw__figure')?.cloneNode(true) as HTMLElement | undefined;
      if (shadow) wrapper.appendChild(shadow);
      if (figure) {
        figure.querySelector('[data-rw-zoom]')?.remove();
        figure.querySelectorAll<HTMLElement>('[data-rw-pin]').forEach((p) => {
          p.tabIndex = 0;
        });
        figure.querySelectorAll<HTMLImageElement>('img[data-model-image]').forEach((img) => {
          img.loading = 'eager';
          img.classList.add('is-decoded');
        });
        wrapper.appendChild(figure);
      }
    }

    const foot = hero.style.getPropertyValue('--rw-foot');
    if (foot) wrapper.style.setProperty('--rw-foot', foot);

    const sRect = this.lbStageEl.getBoundingClientRect();
    const h = Math.max(160, Math.min(sRect.height, sRect.width / 0.5625));
    wrapper.style.setProperty('--rw-model-h', `${Math.round(h)}px`);
    const sizes = `${Math.round(h * 0.5625)}px`;
    wrapper.querySelectorAll('img[data-model-image]').forEach((img) => {
      img.setAttribute('sizes', sizes);
    });

    this.lbStageEl.replaceChildren(wrapper);
    this.lbModel = wrapper;

    const word = this.lbEl.dataset.word || 'Look';
    if (this.lbKickerEl) {
      this.lbKickerEl.textContent = `${word} ${String(this.index + 1).padStart(2, '0')}`;
    }
    if (this.lbNameEl) {
      this.lbNameEl.textContent = hero.dataset.name || '';
    }

    if (!this.reduceMotion && a) {
      const popFigure = wrapper.querySelector<HTMLElement>('.rw__figure');
      const b = popFigure?.getBoundingClientRect();
      if (b && b.height > 0) {
        wrapper.style.transition = 'none';
        wrapper.style.transformOrigin = '0 100%';
        wrapper.style.transform = `translate3d(${(a.left - b.left).toFixed(2)}px, ${(a.bottom - b.bottom).toFixed(2)}px, 0) scale(${(a.height / b.height).toFixed(5)})`;
        void wrapper.offsetWidth;
        wrapper.style.transition = '';
        wrapper.style.transform = '';
      }
    }

    this.zoomed = true;
    this.classList.add('rw--zoom');
    this.lbEl.setAttribute('aria-hidden', 'false');
    this.lbCloseBtn?.focus({ preventScroll: true });
  }

  private closePopup(): void {
    if (!this.zoomed || !this.lbEl) return;
    this.zoomed = false;

    if (!this.reduceMotion && this.lbModel && this.activeRunwayFigure) {
      const a = this.activeRunwayFigure.getBoundingClientRect();
      const popFigure = this.lbModel.querySelector<HTMLElement>('.rw__figure');
      const b = popFigure?.getBoundingClientRect();
      if (b && b.height > 0) {
        this.lbModel.style.transformOrigin = '0 100%';
        this.lbModel.style.transform = `translate3d(${(a.left - b.left).toFixed(2)}px, ${(a.bottom - b.bottom).toFixed(2)}px, 0) scale(${(a.height / b.height).toFixed(5)})`;
      }
    }

    this.classList.remove('rw--zoom');
    this.lbEl.setAttribute('aria-hidden', 'true');

    if (this.lbEl.contains(document.activeElement)) {
      this.stage?.focus({ preventScroll: true });
    }

    this.lbCloseTimer = window.setTimeout(() => {
      if (!this.zoomed) {
        this.lbStageEl?.replaceChildren();
        this.lbModel = null;
        this.activeRunwayFigure = null;
      }
      this.lbCloseTimer = null;
    }, 950);
  }
}

export function registerRunwayElement(): void {
  if (typeof window !== 'undefined' && !customElements.get('runway-section')) {
    customElements.define('runway-section', RunwaySectionElement);
  }
}
