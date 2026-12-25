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

