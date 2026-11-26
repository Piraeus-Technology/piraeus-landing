(function () {
  const root = document.documentElement;
  const header = document.querySelector('.site-header');

  // Keep the fluid type scale proportional to the browser's default font size.
  function sizeType() {
    root.style.setProperty('--fluid-unit', (window.innerWidth / 1600) + 'rem');
  }

  function sizeHeader() {
    root.style.setProperty('--header-height', header.getBoundingClientRect().height + 'px');
  }

  window.addEventListener('resize', sizeType);
  new ResizeObserver(sizeHeader).observe(header, { box: 'border-box' });
  sizeType();
  sizeHeader();

  // Jump to a fresh deep link before page effects start. In-page clicks still
  // use the scroll behavior chosen in CSS.
  window.addEventListener('pageshow', function (event) {
    if (event.persisted || performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'instant' });
  });

  // The browser can keep an already-visible link in place when Tab moves focus.
  // Move it clear of the sticky header if that position would cover the link.
  document.addEventListener('focusin', function (event) {
    const target = event.target;
    if (target.matches('.skip-link, main') || header.contains(target)) return;
    if (getComputedStyle(header).position !== 'sticky') return;

    const edge = header.getBoundingClientRect().bottom + 6;
    const { top } = target.getBoundingClientRect();
    if (top < edge) window.scrollBy({ top: top - edge, behavior: 'instant' });
  });
})();
