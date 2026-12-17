(() => {
  const menu = document.querySelector('#menu');
  const nav = document.querySelector('#links');
  const toggle = open => {
    if (open && !nav.childElementCount) {
      for (const heading of document.querySelectorAll('main h2')) {
        const link = document.createElement('a');
        link.href = '#' + heading.id;
        const img = heading.closest('section.project, article').querySelector('img').cloneNode();
        link.append(img, heading.textContent);
        nav.append(link);
      }
    }
    nav.hidden = !open;
    menu.setAttribute('aria-expanded', String(open));
  };
  menu.hidden = false;
  menu.addEventListener('click', () => toggle(nav.hidden));
  document.addEventListener('click', e => {
    if (!nav.hidden && !menu.contains(e.target)) toggle(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !nav.hidden) {toggle(false);menu.focus();}
  });
  document.addEventListener('focusin', e => {
    if (!nav.hidden && !nav.contains(e.target) && e.target !== menu) toggle(false);
  });

})();
