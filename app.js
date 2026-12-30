const list = document.querySelector('#nomination-list');
const index = document.querySelector('#programme-index');
const status = document.querySelector('#programme-status');
const previewPortrait = document.querySelector('#preview-portrait').content;
const finale = new Set(['queen', 'king']);
const textCategories = new Set(['event', 'moment', 'energy']);
const viewer = document.querySelector('#photo-viewer');
const viewerStage = viewer.querySelector('.viewer-stage');
const viewerImage = viewer.querySelector('#photo-full');
const viewerTitle = viewer.querySelector('#photo-title');
const viewerError = viewer.querySelector('#photo-error');
const viewerControls = viewer.querySelector('#photo-controls');
const viewerCount = viewer.querySelector('#photo-count');
const photoUrl = (photo) => `./photos/${encodeURIComponent(photo)}`;
let viewerPhotos = [];
let viewerPosition = 0;
let swipeStart;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function initials(name) {
  const initial = name.split(/\s+/, 2).map((word) => [...word][0]).join('');
  const placeholder = el('span', initial, 'nominee-art initials');
  placeholder.setAttribute('aria-hidden', 'true');
  return placeholder;
}

function showPhoto(position) {
  viewerPosition = position;
  const { name, photo } = viewerPhotos[position];
  viewerTitle.textContent = name;
  viewerCount.textContent = `${position + 1} / ${viewerPhotos.length}`;
  viewerError.hidden = true;
  viewerImage.hidden = false;
  viewerImage.src = photoUrl(photo);
}

function stepPhoto(direction) {
  const count = viewerPhotos.length;
  if (count > 1) showPhoto((viewerPosition + direction + count) % count);
}

function openPhoto(photos, position) {
  viewerPhotos = photos;
  viewerControls.hidden = photos.length < 2;
  showPhoto(position);
  viewer.showModal();
}

viewer.querySelector('#photo-close').addEventListener('click', () => viewer.close());
viewer.querySelector('#photo-prev').addEventListener('click', () => stepPhoto(-1));
viewer.querySelector('#photo-next').addEventListener('click', () => stepPhoto(1));
viewerImage.addEventListener('error', () => {
  viewerImage.hidden = true;
  viewerError.hidden = false;
});
viewer.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  stepPhoto(event.key === 'ArrowLeft' ? -1 : 1);
});
viewerStage.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !event.isPrimary || viewerPhotos.length < 2) return;
  swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  viewerStage.setPointerCapture(event.pointerId);
});
viewerStage.addEventListener('pointerup', (event) => {
  if (swipeStart?.id !== event.pointerId) return;
  const x = event.clientX - swipeStart.x;
  const y = event.clientY - swipeStart.y;
  swipeStart = undefined;
  if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y)) stepPhoto(x < 0 ? 1 : -1);
});
viewerStage.addEventListener('lostpointercapture', (event) => {
  if (swipeStart?.id === event.pointerId) swipeStart = undefined;
});

function nomineeCard({ name, photo }, photos, position) {
  const item = el('li', '', 'nominee');
  if (photo) {
    const trigger = el('button', '', 'photo-trigger');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', `Открыть фото: ${name}`);
    trigger.setAttribute('aria-haspopup', 'dialog');
    const img = el('img', '', 'nominee-art');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => trigger.replaceWith(initials(name)), { once: true });
    img.src = photoUrl(photo);
    trigger.addEventListener('click', () => openPhoto(photos, position));
    trigger.append(img);
    item.append(trigger);
  } else item.append(initials(name));
  item.append(el('p', name, 'nominee-name'));
  return item;
}

function nameCard(name, artwork) {
  const item = el('li', '', 'nominee');
  if (artwork) item.append(artwork);
  item.append(el('p', name, 'nominee-name'));
  return item;
}

function prepareReveals(galleries) {
  if (!('IntersectionObserver' in window) || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.remove('pending-reveal');
      observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -24px 0px' });
  for (const gallery of galleries) {
    gallery.classList.add('pending-reveal');
    observer.observe(gallery);
  }
}

function renderProgramme(programme) {
  status.textContent = programme.some(({ nominees }) => !nominees.length)
    ? 'Временные карточки показывают, как будет выглядеть список до объявления номинантов.'
    : '';
  index.firstElementChild.replaceChildren(...programme.map(({ id, title }) => {
    const item = el('li');
    const link = el('a', title);
    link.href = `#category-${id}`;
    item.append(link);
    return item;
  }));
  index.hidden = false;
  const galleries = [];
  let hasPhotos = false;
  list.replaceChildren(...programme.map(({ id, title, description, nominees }) => {
    const section = el('section', '', finale.has(id) ? 'category finale' : 'category');
    section.id = `category-${id}`;
    const heading = el('h3', title);
    heading.id = `title-${id}`;
    section.setAttribute('aria-labelledby', heading.id);
    const header = el('header', '', 'category-head');
    header.append(heading, el('p', description));
    const textOnly = textCategories.has(id);
    const gallery = el('ul', '', textOnly ? 'nominee-list text-nominees' : 'nominee-list');
    gallery.setAttribute('role', 'list');
    if (!nominees.length) {
      gallery.append(...Array.from({ length: 3 }, (_, i) =>
        nameCard(`Номинант ${i + 1}`, textOnly ? null : previewPortrait.cloneNode(true))));
    } else if (textOnly) {
      gallery.append(...nominees.map(({ name }) => nameCard(name)));
    } else {
      const photos = nominees.filter(({ photo }) => photo);
      hasPhotos ||= photos.length > 0;
      let position = 0;
      gallery.append(...nominees.map((nominee) => nomineeCard(nominee, photos, nominee.photo ? position++ : -1)));
    }
    const layout = el('div', '', 'category-layout');
    if (!textOnly) layout.style.setProperty('--nominee-count', gallery.childElementCount);
    layout.append(header, gallery);
    section.append(layout);
    galleries.push(gallery);
    return section;
  }));
  document.querySelector('#photo-hint').hidden = !hasPhotos;
  prepareReveals(galleries);

  // Deep links can arrive before the asynchronous catalogue creates the target.
  const target = document.getElementById(location.hash.slice(1));
  if (target?.classList.contains('category')) target.scrollIntoView();
}

try {
  const response = await fetch('./programme.json');
  if (!response.ok) throw new Error('Programme unavailable');
  const { programme } = await response.json();
  renderProgramme(programme);
} catch {
  status.textContent = 'Не удалось загрузить программу. Обнови страницу.';
}
