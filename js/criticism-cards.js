/* =====================================================================
   AUDIOVISUAL CRITICISM CARDS — full-card viewer (December 2026)
   Used by criticism-cards-en.html and criticism-cards-ar.html only.
   - Every card link points to its full WebP image, so without this
     script (or in a browser without <dialog>) the link opens the image.
   - With the script, the card opens in a <dialog> on the same page.
     The full image loads only when the card is opened.
   - Keys: Esc closes, ← / → move between cards (reversed on Arabic pages).
   - When the viewer closes, focus returns to the card that opened it.
   No libraries. Safari 15.4+ (dialog), so fine for the Safari 17.6 minimum.
   ===================================================================== */
((fn) => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn())(() => {
  const dialog = document.getElementById('cardViewer');
  const links = Array.prototype.slice.call(document.querySelectorAll('.js-card-open'));
  if (!dialog || !links.length || typeof dialog.showModal !== 'function') return;

  const img = document.getElementById('cardViewerImg');
  const titleEl = document.getElementById('cardViewerTitle');
  const countEl = document.getElementById('cardViewerCount');
  const fullLink = document.getElementById('cardViewerFull');
  const isArabic = document.documentElement.lang === 'ar';
  const isRtl = document.documentElement.dir === 'rtl';
  const totalCards = links.length - 1; // the first link is the series cover

  const arabicDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  const countText = (i) => {
    if (i === 0) return isArabic ? 'غلاف السلسلة' : 'Series cover';
    return isArabic
      ? 'البطاقة ' + arabicDigits(i) + ' من ' + arabicDigits(totalCards)
      : 'Card ' + i + ' of ' + totalCards;
  };

  let current = 0;
  let opener = null;

  function show(index) {
    current = (index + links.length) % links.length; // wraps around at both ends
    const link = links[current];
    const src = link.getAttribute('href');
    img.removeAttribute('src');        // clear the previous card at once
    img.alt = link.dataset.alt || '';
    img.src = src;
    titleEl.textContent = link.dataset.title || '';
    countEl.textContent = countText(current);
    fullLink.href = src;
  }

  function open(index, link) {
    opener = link;
    show(index);
    document.documentElement.classList.add('viewer-open');
    dialog.showModal();
  }

  links.forEach((link, index) => {
    link.addEventListener('click', (e) => {
      // Let Cmd/Ctrl/Shift-click open the image in a new tab as usual
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      open(index, link);
    });
  });

  document.getElementById('cardViewerPrev').addEventListener('click', () => show(current - 1));
  document.getElementById('cardViewerNext').addEventListener('click', () => show(current + 1));
  document.getElementById('cardViewerClose').addEventListener('click', () => dialog.close());

  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); show(isRtl ? current - 1 : current + 1); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); show(isRtl ? current + 1 : current - 1); }
  });

  // A click on the dark area around the card closes the viewer
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('viewer-open');
    if (opener) opener.focus();
  });
});
