async function loadResearch() {

  const lang =
    window.location.pathname.startsWith('/ar/')
      ? 'ar'
      : 'en';

  const res =
    await fetch('/data/research.json');

  const data =
    await res.json();

  const container =
    document.getElementById('researchContainer');

  data.forEach(item => {

    const reference =
      item.reference
        .map(ref => `<li>${ref}</li>`)
        .join('');

    const themes =
      item.themes[lang]
        .map(theme => `<li>${theme}</li>`)
        .join('');

    const paragraphs =
      item.paragraphs[lang]
        .map(p => `<p>${p}</p>`)
        .join('');

    const title =
      item.title[lang];

    const focus =
      item.focus[lang];

    const lens =
      item.lens[lang];

    const labels = {
      en: {
        viewDetails: 'View Details',
        close: 'Close',
        overview: 'Overview:',
        focus: 'Research Focus:',
        themes: 'Key Themes:',
        lens: 'Analytical Lens:',
        references: 'References:'
      },
      ar: {
        viewDetails: 'عرض التفاصيل',
        close: 'إغلاق',
        overview: 'نبذة:',
        focus: 'محور البحث:',
        themes: 'الموضوعات الرئيسة:',
        lens: 'المنظور التحليلي:',
        references: 'المراجع:'
      }
    };

    const t = labels[lang];

    const card = `
      <li class="team_member ${item.categories.join(' ')}">

        <div class="image">

          <img data-src="${item.image}" alt="${title}" class="lazy-img" decoding="async">

          <div class="text">
            <h2>
              <i class="fa-solid ${item.icon}"></i>
              ${title}
            </h2>
          </div>

          <div class="btn2">
            <a href="#" data-tab="${item.id}" aria-haspopup="dialog">
              ${t.viewDetails}<span class="sr-only">: ${title}</span>
            </a>
          </div>

        </div>

        <div class="popup_wrap" id="${item.id}">
          <div class="overlay"></div>

          <div class="popup_box" role="dialog" aria-modal="true" aria-labelledby="${item.id}-title" tabindex="-1">

            <div class="model_header">
              <h2 id="${item.id}-title">
                <i class="fa-solid ${item.icon}" aria-hidden="true"></i>
                ${title}
              </h2>
              <button type="button" class="close_btn" aria-label="${t.close}"></button>
            </div>

            <div class="model_body">

              <h3>${t.overview}</h3>
              ${paragraphs}

              <h3>${t.focus}</h3>
              <p>${focus}</p>

              <h3>${t.themes}</h3>
              <ul>
                ${themes}
              </ul>

              <h3>${t.lens}</h3>
              <p>${lens}</p>

              <h4>${t.references}</h4>
              <ul class="reference-list">
                ${reference}
              </ul>

            </div>

          </div>
        </div>

      </li>
    `;

    container.insertAdjacentHTML(
      'beforeend',
      card
    );
  });

  // Lazy-load images only when they scroll into view
  const lazyImages = container.querySelectorAll("img.lazy-img");
  const imgObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const img = entry.target;
        img.src = img.dataset.src;
        img.removeAttribute("data-src");
        obs.unobserve(img);
      }
    });
  }, { rootMargin: "200px" });
  lazyImages.forEach(img => imgObserver.observe(img));

  initPopupModal();
  initTeamMemberFilter();
}

loadResearch();