'use strict';

/* ========================================================================== 
   НАСТРОЙКИ ПРОЕКТА — основные данные для замены перед публикацией
   ========================================================================== */
const BRAND_NAME = { ru: 'Грифель', en: 'Griefel' };
const TELEGRAM_URL = 'https://t.me/USERNAME'; // TODO: заменить USERNAME на реальный ник.

// Демонстрационные показатели, а не реальная статистика.
const MIN_DELIVERY_DAYS = 3;
const COMPLETED_WORKS = 120;
const FREE_REVISIONS = 2;

// Коэффициенты калькулятора править ТОЛЬКО здесь. Диапазон:
// страницы × цена страницы × тип материала × срочность. Фото дороже текста.
const CALCULATOR_CONFIG = {
  pricePerPage: 180,
  rangeMultiplier: 1.2,
  roundingStep: 100,
  volume: { min: 1, max: 100, initial: 10 },
  material: { text: 1, photos: 1.35 },
  deadline: { 7: 1, 3: 1.3, urgent: 1.65 }
};

const SUPPORTED_LANGUAGES = ['ru', 'en'];
const DEFAULT_LANGUAGE = 'ru';
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
const dictionaries = window.GRIEFEL_I18N;
let currentLanguage = DEFAULT_LANGUAGE;
let carouselController = null;
let revealObserver = null;

document.documentElement.classList.add('js');

/** Возвращает значение из словаря по ключу вида "hero.title". */
function getTranslation(key, language = currentLanguage) {
  return key.split('.').reduce((value, part) => value?.[part], dictionaries[language]);
}

/** Подставляет конфигурационные значения и переданные параметры в строку. */
function interpolate(text, parameters = {}) {
  if (typeof text !== 'string') return text;
  const values = {
    brand: BRAND_NAME[currentLanguage],
    days: MIN_DELIVERY_DAYS,
    works: new Intl.NumberFormat(currentLanguage === 'ru' ? 'ru-RU' : 'en-US').format(COMPLETED_WORKS),
    revisions: FREE_REVISIONS,
    year: new Date().getFullYear(),
    ...parameters
  };
  return text.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
}

function t(key, parameters) {
  const value = getTranslation(key);
  return typeof value === 'string' ? interpolate(value, parameters) : value;
}

function translatedList(key) {
  const value = getTranslation(key);
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (typeof item === 'string') return interpolate(item);
    return Object.fromEntries(Object.entries(item).map(([name, text]) => [name, interpolate(text)]));
  });
}

/** Создаёт SVG без внешних библиотек. Строки берутся только из локалей. */
function createSvg(markup, className = '') {
  const wrapper = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wrapper.setAttribute('viewBox', '0 0 24 24');
  wrapper.setAttribute('aria-hidden', 'true');
  wrapper.setAttribute('focusable', 'false');
  if (className) wrapper.setAttribute('class', className);
  wrapper.innerHTML = markup;
  return wrapper;
}

// TODO: заменить SVG-заглушку на реальные изображения маскота.
/**
 * Единый компонент маскота. Для замены на WebP достаточно изменить только
 * Mascot: вернуть <img width height src="assets/mascot-{variant}.webp">.
 */
function Mascot(variant = 'neutral', alt = '') {
  const allowedVariants = ['neutral', 'notebook', 'thinking', 'tired'];
  const pose = allowedVariants.includes(variant) ? variant : 'neutral';
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 320 400');
  svg.setAttribute('class', `mascot mascot-${pose}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', alt);
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('width', '320');
  svg.setAttribute('height', '400');

  const backArm = pose === 'thinking'
    ? '<path class="mascot-limb" d="M199 186c30 5 39 25 26 43-8 10-27 6-33-8"/><circle class="mascot-body mascot-outline" cx="190" cy="215" r="10"/>'
    : pose === 'tired'
      ? '<path class="mascot-limb" d="M199 190c27 13 31 47 24 69"/><circle class="mascot-body mascot-outline" cx="222" cy="267" r="10"/>'
      : '<path class="mascot-limb" d="M199 183c30 4 42 19 50 34"/><circle class="mascot-body mascot-outline" cx="253" cy="220" r="10"/>';

  const leftArm = pose === 'notebook'
    ? '<path class="mascot-limb" d="M110 187c-25 7-34 28-19 48l50 16"/><circle class="mascot-body mascot-outline" cx="145" cy="251" r="10"/>'
    : pose === 'thinking'
      ? '<path class="mascot-limb" d="M111 190c-23 5-33 26-27 48"/><circle class="mascot-body mascot-outline" cx="87" cy="244" r="10"/>'
      : pose === 'tired'
        ? '<path class="mascot-limb" d="M111 190c-23 16-26 45-25 71"/><circle class="mascot-body mascot-outline" cx="86" cy="269" r="10"/>'
        : '<path class="mascot-limb" d="M111 183c-27 4-43-6-51-31l-3-18"/><path class="mascot-body mascot-outline" d="M48 136c-7-2-10-9-7-14 2-4 6-3 9 0-1-8 7-10 10-3 5-5 11 0 8 7 7 3 4 11-3 14-7 3-13 2-17-4Z"/>';

  let accessory = '';
  if (pose === 'notebook') {
    accessory = '<g transform="rotate(-8 184 237)"><rect class="mascot-accessory mascot-outline" x="141" y="188" width="91" height="111" rx="5"/><path class="mascot-limb" d="M155 188v111M169 213h45M169 231h38M169 249h43M169 267h29"/><path class="mascot-limb" d="m217 183 10-23 8 5-11 23"/></g>';
  } else if (pose === 'thinking') {
    accessory = '<g fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"><path d="M243 88v26M230 101h26M266 65v14M259 72h14"/></g>';
  } else if (pose === 'tired') {
    accessory = '<path class="mascot-limb" d="m227 126 13 2-11 9 13 2M245 103l10 1-8 8 11 1"/>';
  }

  const eyes = pose === 'tired'
    ? '<path class="mascot-eye mascot-outline" d="M120 126c4-14 28-14 33 0-5 13-28 13-33 0ZM161 126c4-14 28-14 33 0-5 13-28 13-33 0Z"/><path class="mascot-limb" d="M122 124h29M163 124h29"/><circle cx="139" cy="129" r="4" fill="var(--ink)"/><circle cx="180" cy="129" r="4" fill="var(--ink)"/>'
    : '<circle class="mascot-eye mascot-outline" cx="137" cy="126" r="20"/><circle class="mascot-eye mascot-outline" cx="178" cy="126" r="20"/><circle cx="140" cy="129" r="6" fill="var(--ink)"/><circle cx="181" cy="129" r="6" fill="var(--ink)"/>';

  const mouth = pose === 'tired'
    ? '<path class="mascot-limb" d="M146 170h21"/>'
    : pose === 'thinking'
      ? '<circle class="mascot-limb" cx="158" cy="168" r="5"/>'
      : '<path class="mascot-limb" d="M145 163c6 11 20 11 26 0"/>';

  svg.innerHTML = `
    <g transform="rotate(${pose === 'tired' ? '5' : '-3'} 156 210)">
      ${backArm}
      ${leftArm}
      <path class="mascot-limb" d="M134 281c0 25-3 44-7 59l-20 10M177 281c1 25 5 44 9 58l22 9"/>
      <path class="mascot-body mascot-outline" d="M105 347c-10 0-18 5-18 12 0 5 8 7 20 6l22-3c7-1 9-8 4-13l-8-7ZM207 345c11-1 21 3 22 10 1 6-7 9-18 9l-23-1c-7 0-10-7-6-13l7-8Z"/>
      <path class="mascot-body mascot-outline" d="M109 83 119 48l19 22 17-36 18 31 17-18 11 36 2 186c0 10-8 17-18 17h-58c-11 0-19-8-19-18Z"/>
      <path d="m119 48 19 22 17-36 18 31 17-18 11 36H109Z" fill="var(--ink-10)"/>
      <path class="mascot-outline" d="M109 83 119 48l19 22 17-36 18 31 17-18 11 36" fill="none"/>
      ${eyes}
      ${mouth}
      <path d="M121 259h67" stroke="var(--ink-16)" stroke-width="3" stroke-linecap="round"/>
      ${accessory}
    </g>`;
  return svg;
}

function renderMascots() {
  document.querySelectorAll('[data-mascot]').forEach((container) => {
    const mascot = Mascot(container.dataset.mascot, t(container.dataset.mascotAlt));
    container.replaceChildren(mascot);
  });
}

function renderStaticText() {
  document.documentElement.lang = currentLanguage;
  document.title = t('meta.title');
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const key = element.dataset.i18n;
    // Бренд управляется константой, а не отдельными копиями в разметке.
    element.textContent = key === 'brand.name' ? BRAND_NAME[currentLanguage] : t(key);
  });
  document.querySelectorAll('[data-i18n-aria-label]').forEach((element) => {
    element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
  });
  document.querySelectorAll('[data-i18n-content]').forEach((element) => {
    element.setAttribute('content', t(element.dataset.i18nContent));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    element.setAttribute('placeholder', t(element.dataset.i18nPlaceholder));
  });
  document.querySelectorAll('[data-i18n-aria-roledescription]').forEach((element) => {
    element.setAttribute('aria-roledescription', t(element.dataset.i18nAriaRoledescription));
  });
  document.querySelectorAll('[data-brand]').forEach((element) => {
    element.textContent = BRAND_NAME[currentLanguage];
  });
  document.querySelectorAll('[data-language]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.language === currentLanguage));
  });
}

function renderExamples() {
  const track = document.getElementById('examples-track');
  const dots = document.querySelector('.carousel-dots');
  const previousScroll = track.scrollLeft;
  const previousIndex = carouselController?.getIndex() ?? 0;
  const items = translatedList('examples.items');
  track.replaceChildren();
  dots.replaceChildren();

  /* const diagrams = [
    '<circle cx="50" cy="45" r="25"/><path d="M50 20v50M25 45h50M35 30l30 30M35 60l30-30"/>',
    '<path d="M15 70 35 45l17 12 28-42M15 20v55h70M52 20h20v20"/>',
    '<path d="M15 50h70M25 40v20M45 40v20M65 40v20M75 40v20"/><circle cx="25" cy="50" r="4"/><circle cx="65" cy="50" r="4"/>',
    '<circle cx="35" cy="40" r="18"/><circle cx="65" cy="40" r="18"/><path d="M20 75c15-15 45-15 60 0M35 22v36M65 22v36"/>',
    '<path d="M20 25h60M25 25v45M50 25v45M75 25v45M15 70h70M30 35h10M60 35h10"/>',
    '<path d="M15 75V20M15 75h70M20 65l20-20 15 10 25-35"/><circle cx="40" cy="45" r="3"/><circle cx="55" cy="55" r="3"/>'
  ]; */

  items.forEach((item, index) => {
    const card = document.createElement('article');
    card.className = 'sample-card';
    card.tabIndex = 0;
    card.setAttribute('aria-label', `${item.subject}. ${item.type}. ${item.volume}`);

    const preview = document.createElement('div');
    preview.className = 'sample-preview';
    preview.setAttribute('role', 'img');
    preview.setAttribute('aria-label', item.alt);

    const art = document.createElement('div');
    const imagePath = item.sample;
    if (imagePath) {
      const image = document.createElement('img');
      image.className = 'sample-image';
      image.src = imagePath;
      image.alt = item.alt;
      image.width = 600;
      image.height = 800;
      image.loading = 'lazy';
      image.decoding = 'async';
      preview.removeAttribute('role');
      preview.removeAttribute('aria-label');
      art.append(image);
    } else {
      art.className = 'sample-placeholder';
      art.setAttribute('aria-hidden', 'true');
      art.innerHTML = `<div class="sample-placeholder-paper">
        <svg viewBox="0 0 48 48"><path d="m10 34 24-25 6 6-24 25-9 3Z M28 15l6 6M10 34l6 6M7 44h34"/></svg>
        <span>${t('examples.photoPlaceholder')}</span>
        <small>${t('examples.photoSoon')} · ${String(index + 1).padStart(2, '0')}</small>
      </div>`;
    }
    const label = document.createElement('span');
    label.className = 'sample-preview-label';
    label.setAttribute('aria-hidden', 'true');
    label.textContent = t('svg.sample');
    preview.append(art, label);

    const info = document.createElement('div');
    info.className = 'sample-info';
    const meta = document.createElement('div');
    meta.className = 'sample-meta';
    const subject = document.createElement('span');
    subject.textContent = item.subject;
    const volume = document.createElement('span');
    volume.textContent = item.volume;
    meta.append(subject, volume);
    const title = document.createElement('h3');
    title.textContent = item.type;
    const format = document.createElement('p');
    format.textContent = t('examples.cardFormat');
    info.append(meta, title, format);
    card.append(preview, info);
    track.append(card);

    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'carousel-dot';
    dot.setAttribute('aria-label', t('examples.dotAria', { number: index + 1 }));
    dot.setAttribute('aria-current', String(index === previousIndex));
    dot.addEventListener('click', () => carouselController?.goTo(index));
    dots.append(dot);
  });

  // Восстанавливаем прокрутку после смены языка, а не возвращаем карусель к началу.
  track.scrollLeft = previousScroll;
  carouselController?.refresh(previousIndex);
}

function renderOrder() {
  const list = document.getElementById('order-checklist');
  list.replaceChildren();
  translatedList('order.checklist').forEach((text) => {
    const item = document.createElement('li');
    item.append(createSvg('<path d="m5 12 4 4L19 6"/>'), document.createTextNode(text));
    list.append(item);
  });
}

function renderProcess() {
  const list = document.getElementById('process-list');
  list.replaceChildren();
  translatedList('process.steps').forEach((step, index) => {
    const item = document.createElement('li');
    item.className = 'process-step';
    const number = document.createElement('span');
    number.className = 'process-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = String(index + 1).padStart(2, '0');
    const title = document.createElement('h3');
    title.textContent = step.title;
    const description = document.createElement('p');
    description.textContent = step.description;
    item.append(number, title, description);
    if (index < 4) {
      const connector = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      connector.setAttribute('viewBox', '0 0 120 28');
      connector.setAttribute('class', 'process-connector');
      connector.setAttribute('aria-hidden', 'true');
      connector.innerHTML = '<path class="pencil-body" d="M8 7h89v14H8z"/><path class="pencil-wood" d="m97 7 17 7-17 7Z"/><path class="pencil-tip" d="m109 11 5 3-5 3Z"/><path class="pencil-eraser" d="M3 7h9v14H3a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z"/><path class="pencil-line" d="M21 10v8M26 10v8M92 7v14"/>';
      item.append(connector);
    }
    list.append(item);
  });
}

function formatPrice(value) {
  return new Intl.NumberFormat(currentLanguage === 'ru' ? 'ru-RU' : 'en-US', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0
  }).format(value);
}

function telegramUrl(message = '') {
  return message ? `${TELEGRAM_URL}?text=${encodeURIComponent(message)}` : TELEGRAM_URL;
}

function calculatePrice() {
  const data = new FormData(document.getElementById('price-calculator'));
  const volume = Number(data.get('volume'));
  const material = data.get('material');
  const deadline = data.get('deadline');
  const rawMinimum = volume
    * CALCULATOR_CONFIG.pricePerPage
    * CALCULATOR_CONFIG.material[material]
    * CALCULATOR_CONFIG.deadline[deadline];
  const round = (amount) => Math.round(amount / CALCULATOR_CONFIG.roundingStep) * CALCULATOR_CONFIG.roundingStep;
  return { minimum: round(rawMinimum), maximum: round(rawMinimum * CALCULATOR_CONFIG.rangeMultiplier) };
}

function updateCalculator() {
  const form = document.getElementById('price-calculator');
  const data = new FormData(form);
  const volume = Number(data.get('volume'));
  const material = data.get('material');
  const { minimum, maximum } = calculatePrice();
  const price = t('calc.range', { minimum: formatPrice(minimum), maximum: formatPrice(maximum) });
  const output = document.getElementById('calculator-output');
  output.value = price;
  output.textContent = price;

  const range = document.getElementById('volume-range');
  const volumeOutput = document.getElementById('volume-output');
  const volumeText = t('calc.pagesValue', { count: new Intl.NumberFormat(currentLanguage === 'ru' ? 'ru-RU' : 'en-US').format(volume) });
  volumeOutput.value = volumeText;
  volumeOutput.textContent = volumeText;
  range.setAttribute('aria-valuetext', volumeText);
  range.style.setProperty('--range-progress', `${(volume - CALCULATOR_CONFIG.volume.min) / (CALCULATOR_CONFIG.volume.max - CALCULATOR_CONFIG.volume.min) * 100}%`);
  document.querySelectorAll('[data-volume-preset]').forEach((button) => {
    button.setAttribute('aria-pressed', String(volume === Number(button.dataset.volumePreset)));
  });

  const materialText = t(material === 'photos' ? 'calc.materialPhotos' : 'calc.materialText');
  const deadlineKeys = { 7: 'calc.deadline7', 3: 'calc.deadline35', urgent: 'calc.deadlineUrgent' };
  const deadline = t(deadlineKeys[data.get('deadline')]);
  document.getElementById('calculator-telegram').href = telegramUrl(t('calc.message', { volume: volumeText, material: materialText, deadline, price }));
}

const guaranteeIcons = [
  '<circle cx="12" cy="13" r="8"/><path d="M9 3h6M12 9v5l3 2M18 5l2-2"/>',
  '<path d="m4 15 9-11 5 4-9 11-6 1Z M12 5l5 4M4 15l5 4M3 22h18"/>',
  '<path d="M7 3h10v18H7zM10 7h4M10 11h4M10 15h2"/><path d="m15 16 2 2 4-5"/>',
  '<path d="M12 3 20 6v6c0 5-3 8-8 10-5-2-8-5-8-10V6Z"/><path d="M4 17c-2 1-2 4 1 4h14c3 0 3-3 1-4M12 7v6M9 10h6"/>'
];

function renderGuarantees() {
  const grid = document.getElementById('guarantees-grid');
  grid.replaceChildren();
  translatedList('guarantees.items').forEach((guarantee, index) => {
    const card = document.createElement('article');
    card.className = 'guarantee-card';
    const icon = document.createElement('div');
    icon.className = 'guarantee-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.append(createSvg(guaranteeIcons[index]));
    const title = document.createElement('h3');
    title.textContent = guarantee.title;
    const description = document.createElement('p');
    description.textContent = guarantee.description;
    card.append(icon, title, description);
    grid.append(card);
  });
}

function setFaqState(button, panel, open, animate = true) {
  // Web Animations API надёжно завершает последний переход даже при быстрых кликах.
  panel.faqAnimation?.cancel();
  const startHeight = panel.getBoundingClientRect().height;
  button.setAttribute('aria-expanded', String(open));
  if (!animate || REDUCED_MOTION.matches || typeof panel.animate !== 'function') {
    panel.hidden = !open;
    return;
  }

  panel.hidden = false;
  const targetHeight = open ? panel.scrollHeight : 0;
  const animation = panel.animate(
    [{ height: `${startHeight}px` }, { height: `${targetHeight}px` }],
    { duration: 250, easing: 'ease' }
  );
  panel.faqAnimation = animation;
  animation.addEventListener('finish', () => {
    if (panel.faqAnimation !== animation) return;
    panel.hidden = !open;
    panel.faqAnimation = null;
  });
}

function renderFaq() {
  const list = document.getElementById('faq-list');
  const openStates = [...list.querySelectorAll('.faq-question')].map((button) => button.getAttribute('aria-expanded') === 'true');
  list.replaceChildren();
  translatedList('faq.items').forEach((item, index) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'faq-item';
    const title = document.createElement('h3');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'faq-question';
    button.id = `faq-button-${index}`;
    button.setAttribute('aria-controls', `faq-panel-${index}`);
    button.setAttribute('aria-expanded', String(index === 0 || openStates[index] === true));
    const question = document.createElement('span');
    question.textContent = item.question;
    const icon = document.createElement('span');
    icon.className = 'faq-toggle-icon';
    icon.setAttribute('aria-hidden', 'true');
    button.append(question, icon);
    title.append(button);
    const panel = document.createElement('div');
    panel.className = 'faq-answer';
    panel.id = `faq-panel-${index}`;
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', button.id);
    panel.hidden = !(index === 0 || openStates[index] === true);
    const answer = document.createElement('p');
    answer.textContent = item.answer;
    panel.append(answer);
    button.addEventListener('click', () => setFaqState(button, panel, button.getAttribute('aria-expanded') !== 'true'));
    wrapper.append(title, panel);
    list.append(wrapper);
  });
}

function renderPage() {
  renderStaticText();
  renderMascots();
  renderExamples();
  renderOrder();
  renderProcess();
  renderGuarantees();
  renderFaq();
  updateCalculator();
  document.querySelectorAll('.telegram-link').forEach((link) => { link.href = TELEGRAM_URL; });
}

function setLanguage(language, updateUrl = true) {
  if (!SUPPORTED_LANGUAGES.includes(language) || language === currentLanguage) return;
  const scrollY = window.scrollY;
  currentLanguage = language;
  try { localStorage.setItem('griefel-language', language); } catch { /* Приватный режим: язык всё равно переключается. */ }
  if (updateUrl) {
    const url = new URL(window.location.href);
    url.searchParams.set('lang', language);
    window.history.replaceState(null, '', url);
  }
  renderPage();
  window.scrollTo({ top: scrollY, behavior: 'instant' });
  requestAnimationFrame(() => window.scrollTo({ top: scrollY, behavior: 'instant' }));
}

function initialLanguage() {
  const urlLanguage = new URLSearchParams(window.location.search).get('lang');
  if (SUPPORTED_LANGUAGES.includes(urlLanguage)) return urlLanguage;
  try {
    const saved = localStorage.getItem('griefel-language');
    if (SUPPORTED_LANGUAGES.includes(saved)) return saved;
  } catch { /* localStorage может быть недоступен. */ }
  return DEFAULT_LANGUAGE;
}

function initLanguageSwitchers() {
  document.querySelectorAll('[data-language]').forEach((button) => {
    button.addEventListener('click', () => setLanguage(button.dataset.language));
  });
}

function initCarousel() {
  const viewport = document.querySelector('.carousel-viewport');
  const track = document.getElementById('examples-track');
  const previous = document.querySelector('[data-carousel-prev]');
  const next = document.querySelector('[data-carousel-next]');
  let activeIndex = 0;
  let scrollFrame = null;
  let dragging = false;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let moved = false;

  const cards = () => [...track.querySelectorAll('.sample-card')];
  const scrollBehavior = () => REDUCED_MOTION.matches ? 'instant' : 'smooth';
  const cardLeft = (card) => track.scrollLeft + card.getBoundingClientRect().left - track.getBoundingClientRect().left - 4;

  function updateControls() {
    const allCards = cards();
    if (!allCards.length) return;
    const currentLeft = track.scrollLeft;
    activeIndex = allCards.reduce((nearest, card, index) => (
      Math.abs(cardLeft(card) - currentLeft) < Math.abs(cardLeft(allCards[nearest]) - currentLeft) ? index : nearest
    ), 0);
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    previous.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= maxScroll - 2;
    document.querySelectorAll('.carousel-dot').forEach((dot, index) => {
      dot.setAttribute('aria-current', String(index === activeIndex));
    });
  }

  function goTo(index) {
    const allCards = cards();
    const targetIndex = Math.max(0, Math.min(index, allCards.length - 1));
    if (!allCards[targetIndex]) return;
    activeIndex = targetIndex;
    track.scrollTo({ left: cardLeft(allCards[targetIndex]), behavior: scrollBehavior() });
    requestAnimationFrame(updateControls);
  }

  // На десктопе управление стрелками и клавиатурой, на телефоне — нативный свайп.
  previous.addEventListener('click', () => goTo(activeIndex - 1));
  next.addEventListener('click', () => goTo(activeIndex + 1));
  viewport.addEventListener('keydown', (event) => {
    // Стрелки на кнопках и карточках управляют каруселью, но не мешают радиокнопкам.
    if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(activeIndex - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); goTo(activeIndex + 1); }
    if (event.key === 'Home') { event.preventDefault(); goTo(0); }
    if (event.key === 'End') { event.preventDefault(); goTo(cards().length - 1); }
  });
  track.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => { updateControls(); scrollFrame = null; });
  }, { passive: true });

  // На тачскринах прокрутка остаётся нативной, перетаскивание мышью отключено.
  viewport.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    if (event.button !== 0) return;
    dragging = true;
    moved = false;
    dragStartX = event.clientX;
    dragStartScroll = track.scrollLeft;
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const distance = event.clientX - dragStartX;
    if (Math.abs(distance) > 4) {
      moved = true;
      viewport.classList.add('is-dragging');
      track.scrollLeft = dragStartScroll - distance;
    }
  });
  const stopDragging = () => {
    if (!dragging) return;
    dragging = false;
    viewport.classList.remove('is-dragging');
    if (moved) goTo(activeIndex);
  };
  viewport.addEventListener('pointerup', stopDragging);
  viewport.addEventListener('pointercancel', stopDragging);
  window.addEventListener('resize', updateControls, { passive: true });

  carouselController = {
    goTo,
    getIndex: () => activeIndex,
    refresh: (index = activeIndex) => {
      activeIndex = Math.min(index, cards().length - 1);
      updateControls();
    }
  };
  updateControls();
}

function initFaqAndCalculator() {
  const form = document.getElementById('price-calculator');
  const range = document.getElementById('volume-range');
  form.addEventListener('change', updateCalculator);
  form.addEventListener('submit', (event) => event.preventDefault());
  range.addEventListener('input', updateCalculator);
  document.querySelectorAll('[data-volume-preset]').forEach((button) => {
    button.addEventListener('click', () => {
      range.value = button.dataset.volumePreset;
      updateCalculator();
    });
  });
  // Ползунок позволяет выбрать любое количество страниц между пресетами.
}

function initReveal() {
  const elements = document.querySelectorAll('[data-reveal]');
  if (REDUCED_MOTION.matches || !('IntersectionObserver' in window)) {
    elements.forEach((element) => element.classList.add('is-visible'));
    return;
  }
  revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  elements.forEach((element) => revealObserver.observe(element));
}

function initHeader() {
  const header = document.getElementById('site-header');
  const update = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', update, { passive: true });
  update();
}

function init() {
  currentLanguage = initialLanguage();
  renderPage();
  initLanguageSwitchers();
  initCarousel();
  initFaqAndCalculator();
  initReveal();
  initHeader();
}

init();
