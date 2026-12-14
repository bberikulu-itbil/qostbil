// BIL Qostanay — shared page behaviour
document.addEventListener('DOMContentLoaded', () => {
  // Mark current page in the menu
  const page = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav a').forEach(a => {
    if (a.getAttribute('href') === page) a.setAttribute('aria-current', 'page');
  });

  // Mobile menu
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.nav-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const open = header.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open);
    });
    document.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', () => header.classList.remove('nav-open')));
  }

  // 3D panel toggle on phones
  const panelBtn = document.querySelector('.panel-toggle');
  if (panelBtn) {
    panelBtn.addEventListener('click', () => {
      const open = document.querySelector('.campus-panel').classList.toggle('is-open');
      panelBtn.setAttribute('aria-expanded', open);
    });
  }

  // Gallery lightbox
  const box = document.getElementById('lightbox');
  if (box) {
    const img = box.querySelector('img'), cap = box.querySelector('p');
    document.querySelectorAll('.gallery button').forEach(b => b.addEventListener('click', () => {
      const i = b.querySelector('img');
      img.src = i.src; img.alt = i.alt; cap.textContent = b.closest('figure').querySelector('figcaption').textContent;
      box.showModal();
    }));
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('.close')) box.close(); });
  }

  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
});
