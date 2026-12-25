const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Zavřít ×' : 'Menu';
  nav.classList.toggle('open', open);
}
menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (event.target !== menu) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

const dialog = document.querySelector('dialog');
const video = document.querySelector('video');
const origin = video.parentElement;
document.querySelector('#play').onclick = event => {
  if (!dialog.showModal) return;
  event.preventDefault();
  dialog.append(video);
  dialog.showModal();
  video.play().catch(() => video.focus());
};
dialog.onclose = () => {
  video.pause();
  origin.prepend(video);
};

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.querySelector('header');
stage.addEventListener('pointermove', ({clientX, clientY, pointerType}) => {
  if (reduced.matches || pointerType !== 'mouse') return;
  const x = clientX / innerWidth;
  const y = (clientY - stage.getBoundingClientRect().top) / stage.offsetHeight;
  stage.style.setProperty('--tilt', (x - .5) * 16 + 'deg');
  stage.style.setProperty('--x', 55 + x * 22 + '%');
  stage.style.setProperty('--y', 20 + y * 35 + '%');
});

const cast = document.querySelector('.cast');
const portrait = document.querySelector('#portrait');
const roles = [
  ['portret', 'Pavel Režný'],
  ['solo/smrt', 'Smrt · Elisabeth'],
  ['solo/favell', 'Jack Favell · Rebecca'],
  ['solo/gillis', 'Joe Gillis · Sunset Boulevard']
];
let position = 0;
cast.hidden = false;
cast.querySelectorAll('button').forEach((button, index) => {
  button.onclick = () => {
    position = (position + (index ? 1 : -1) + roles.length) % roles.length;
    const [image, name] = roles[position];
    portrait.src = 'data/redesign/img/' + image + '.webp';
    portrait.alt = name;
    cast.querySelector('span').textContent = '0' + (position + 1) + ' / 04　' + name;
    if (!reduced.matches) portrait.animate([
      {clipPath:'inset(0 100% 0 0)', filter:'brightness(2)'},
      {clipPath:'inset(0)'}
    ], {duration:430, easing:'ease-out'});
  };
});

const notice = document.querySelector('#notice');
let clearNotice;
async function shareLink(title, url) {
  try {
    if (navigator.share) return await navigator.share({title, text:title, url});
    await navigator.clipboard.writeText(url);
    notice.textContent = 'Odkaz zkopírován';
    clearTimeout(clearNotice);
    clearNotice = setTimeout(() => notice.textContent = '', 2500);
  } catch (error) {
    if (error.name !== 'AbortError') prompt('Zkopírujte odkaz', url);
  }
}
const share = document.querySelector('#share');
share.hidden = false;
share.onclick = () => shareLink(document.title, location.href.split('#')[0]);
const now = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/Prague', dateStyle:'short', timeStyle:'medium'
}).format(new Date()).replace(' ', 'T');
const rows = [...document.querySelectorAll('#program article')];
for (const row of rows) {
  const button = share.cloneNode(true);
  button.removeAttribute('id');
  button.className = 'copy';
  const label = row.querySelector('strong').textContent + ' · ' + row.querySelector('time').textContent;
  button.setAttribute('aria-label', 'Sdílet termín ' + label);
  button.title = 'Sdílet termín';
  button.onclick = () => shareLink('Pavel Režný — ' + label, location.href.split('#')[0] + '#' + row.id);
  row.append(button);
}
function showDate() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target?.matches('#program article')) return;
  target.parentElement.open = true;
  target.scrollIntoView({block:'center', behavior:'instant'});
}
const next = rows.find(row => row.querySelector('time').dateTime >= now);
for (const month of document.querySelectorAll('#program details')) {
  month.open = month === next?.parentElement;
}
showDate();
addEventListener('hashchange', showDate);
if (!reduced.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.classList.add('arrived');
      observer.unobserve(target);
    }
  });
  document.querySelectorAll('h2,.grid article,#media article').forEach(item => observer.observe(item));
}

const available = rows.find(row => row.querySelector('time').dateTime >= now && row.querySelector('a'));
if (available) {
  const spotlight = document.createElement('div');
  spotlight.className = 'upcoming';
  const info = document.createElement('div');
  const label = document.createElement('small');
  label.textContent = 'Nejbližší termín s odkazem na vstupenky';
  const date = document.createElement('span');
  date.textContent = new Intl.DateTimeFormat('cs-CZ', {
    dateStyle: 'full', timeStyle: 'short', timeZone:'UTC'
  }).format(new Date(available.querySelector('time').dateTime + 'Z'));
  info.append(label, available.querySelector('strong').cloneNode(true), date);
  spotlight.append(info, available.querySelector('a').cloneNode(true));
  document.querySelector('#program h2').after(spotlight);
  if (location.hash.startsWith('#termin-')) showDate();
}
