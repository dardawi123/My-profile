// ======================================================
// Publications Database Loader & Filter
// ======================================================

async function initPublications() {

    const filterContainer =
        document.querySelector(".publication-filter");

    if (!filterContainer) {
        return;
    }

    const lang =
        document.documentElement.lang === "ar"
            ? "ar"
            : "en";

    const labels = {

        en: {
            all: "All Publications",
            "journal-article": "Journal Articles",
            "conference-proceeding": "Conference Proceedings",
            "online-publication": "Online Publications",
            "book-chapter": "Book Chapters",
            book: "Books",
            "phd-thesis": "PhD Theses",
            noResults: "No results found."
        },

        ar: {
            all: "جميع المنشورات",
            "journal-article": "المقالات العلمية",
            "conference-proceeding": "وقائع المؤتمرات",
            "online-publication": "المجلات الإلكترونية",
            "book-chapter": "فصول الكتب",
            book: "الكتب",
            "phd-thesis": "رسائل الدكتوراه",
            noResults: "لا توجد نتائج."
        }

    };

    const currentLabels =
        labels[lang];

    const tableBody =
        document.getElementById(
            "publicationTableBody"
        );

    const heading =
        document.getElementById(
            "publication-heading"
        );

    const noResults =
        document.getElementById(
            "publication-no-results"
        );

    const publicationTable =
        document.querySelector(
            ".publication-table"
        );

    // ==================================================
    // December 2026: search box (created here, so the HTML
    // pages do not need to change)
    // ==================================================

    const searchLabels = {
        en: { placeholder: "Search title, author, journal or year", short: "Search publications", label: "Search publications" },
        ar: { placeholder: "ابحث بالعنوان أو المؤلف أو السنة", short: "ابحث في المنشورات", label: "البحث في المنشورات" }
    };

    const searchWrap = document.createElement("div");
    searchWrap.className = "publication-search";
    searchWrap.innerHTML = `
        <svg class="publication-search__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M20 20l-4.2-4.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
        <input type="search" id="publicationSearch"
            placeholder="${searchLabels[lang].placeholder}"
            aria-label="${searchLabels[lang].label}"
            autocomplete="off">
    `;
    filterContainer.insertAdjacentElement("afterend", searchWrap);

    const searchInput = searchWrap.querySelector("input");

    // Small screens: a shorter hint, so it is never cut off
    // (the text stays 16 px, so iPhone does not zoom in when tapped)
    const smallScreen = window.matchMedia("(max-width: 419px)");
    const setHint = () => {
        searchInput.placeholder = smallScreen.matches
            ? searchLabels[lang].short
            : searchLabels[lang].placeholder;
    };
    setHint();
    if (smallScreen.addEventListener) {
        smallScreen.addEventListener("change", setHint);
    }
    let currentFilter = "all";

    try {

        const response =
            await fetch(
                "/data/profile/publication.json"
            );

        if (!response.ok) {
            throw new Error(
                `HTTP Error: ${response.status}`
            );
        }

        const publications =
            await response.json();

        // ==================================================
        // Sort by Year DESC then ID ASC
        // ==================================================

        publications.sort(
            (a, b) => {

                if (
                    b.year !== a.year
                ) {
                    return (
                        b.year - a.year
                    );
                }

                return a.id.localeCompare(
                    b.id
                );

            }
        );

        renderPublications(
            publications,
            "all"
        );

        const buttons =
            document.querySelectorAll(
                ".publication-filter button"
            );

        buttons.forEach(button => {

            button.addEventListener(
                "click",
                () => {

                    buttons.forEach(btn =>
                        btn.classList.remove(
                            "active"
                        )
                    );

                    button.classList.add(
                        "active"
                    );

                    currentFilter =
                        button.dataset.filter;

                    renderPublications(
                        publications,
                        currentFilter
                    );

                }
            );

        });

        searchInput.addEventListener(
            "input",
            () => renderPublications(
                publications,
                currentFilter
            )
        );

        // ==============================================
        // Render Publications
        // ==============================================

        function renderPublications(
            publicationsData,
            filter
        ) {

            const query =
                normaliseText(searchInput.value);

            const filteredPublications =
                (filter === "all"
                    ? publicationsData
                    : publicationsData.filter(
                        publication =>
                            publication.type ===
                            filter
                    ))
                    .filter(
                        publication =>
                            !query ||
                            normaliseText(
                                Object.values(publication).join(" ")
                            ).includes(query)
                    );

            tableBody.innerHTML = "";

            filteredPublications.forEach(
                publication => {

                    const row =
                        document.createElement(
                            "tr"
                        );

                    row.dataset.id =
                        publication.id;

                    row.dataset.type =
                        publication.type;

                    row.innerHTML = `

                        <td>${publication.year}</td>

                        <td>
                            ${formatCitationLinked(
                                publication,
                                lang
                            )}
                        </td>
                    `;

                    tableBody.appendChild(
                        row
                    );

                }
            );

            updateHeading(
                filter,
                filteredPublications.length
            );

            publicationTable.style.display =
                filteredPublications.length
                    ? "table"
                    : "none";

            noResults.style.display =
                filteredPublications.length
                    ? "none"
                    : "block";

        }

        // ==============================================
        // Update Heading
        // ==============================================

        function updateHeading(
            filter,
            count
        ) {

            const locale =
                lang === "ar"
                    ? "ar-SA"
                    : "en-US";

            const formattedCount =
                new Intl.NumberFormat(
                    locale
                ).format(count);

            heading.textContent =
                `${currentLabels[filter]} (${formattedCount})`;

        }

    } catch (error) {

        console.error(
            "Publications loading error:",
            error
        );

        if (publicationTable) {

            publicationTable.style.display =
                "none";

        }

        if (noResults) {

            noResults.textContent =
                currentLabels.noResults;

            noResults.style.display =
                "block";

        }

    }

}

// ======================================================
// December 2026 helpers: linked title, own name in bold,
// and text matching for the search box
// ======================================================

const OWN_NAME = "Alardawi, M.";

function formatCitationLinked(pub, lang) {

    let citation =
        formatCitation(pub);

    // Own name in bold
    citation =
        citation.replace(
            OWN_NAME,
            `<strong class="own-name">${OWN_NAME}</strong>`
        );

    // The title itself becomes the link (replaces "[Link]")
    if (pub.link && pub.title) {

        const at =
            citation.indexOf(pub.title);

        if (at !== -1) {

            const newTab =
                lang === "ar"
                    ? "(يُفتح في نافذة جديدة)"
                    : "(opens in a new tab)";

            citation =
                citation.slice(0, at) +
                `<a class="pub-link" href="${pub.link}" target="_blank" rel="noopener noreferrer">${pub.title}<span class="pub-link-icon" aria-hidden="true">↗</span><span class="sr-only"> ${newTab}</span></a>` +
                citation.slice(at + pub.title.length);

        }

    }

    return citation;

}

function normaliseText(text = "") {

    return String(text)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[‘’'"]/g, "")
        .trim();

}

// ======================================================
// Harvard Citation Formatter
// ======================================================

function formatCitation(pub) {

    switch (pub.type) {

        // ==================================================
        // Journal Article
        // ==================================================

        case "journal-article": {

            let citation = "";

            citation +=
                `${pub.authors} (${pub.year}) `;

            citation +=
                `‘${pub.title}’, `;

            citation +=
                `<em>${pub.journal}</em>`;

            const hasVolume =
                pub.volume &&
                pub.volume !== "0";

            const hasIssue =
                pub.issue &&
                pub.issue !== "0";

            if (hasVolume) {
                citation +=
                    `, ${pub.volume}`;
            }

            if (hasIssue) {
                citation +=
                    `(${pub.issue})`;
            }

            if (pub.pages) {
                citation +=
                    `, pp. ${pub.pages}`;
            }

            return citation + ".";

        }

        // ==================================================
        // Conference Proceeding
        // ==================================================

        case "conference-proceeding": {

            let citation = "";

            citation +=
                `${pub.authors} (${pub.year}) `;

            citation +=
                `‘${pub.title}’, `;

            if (pub.proceedings) {
                citation +=
                    `<em>${pub.proceedings}</em>. `;
            }

            if (pub.institution) {
                citation +=
                    `${pub.institution}, `;
            }

            if (pub.conference_location) {
                citation +=
                    `${pub.conference_location}, `;
            }

            if (pub.conference_dates) {
                citation +=
                    `${pub.conference_dates}. `;
            }

            if (pub.publisher_location) {
                citation +=
                    `${pub.publisher_location}: `;
            }

            if (pub.publisher) {
                citation +=
                    pub.publisher;
            }

            if (pub.pages) {
                citation +=
                    `, pp. ${pub.pages}`;
            }

            return citation + ".";

        }

        // ==================================================
        // Book
        // ==================================================

        case "book": {

            let citation = "";

            citation +=
                `${pub.authors} (${pub.year}) `;

            citation +=
                `<em>${pub.title}</em>. `;

            if (pub.publisher) {
                citation +=
                    pub.publisher;
            }

            return citation + ".";

        }

        // ==================================================
        // Book Chapter
        // ==================================================

        case "book-chapter": {

            let citation = "";

            citation +=
                `${pub.authors} (${pub.year}) `;

            citation +=
                `‘${pub.title}’. `;

            citation +=
                `In: `;

            if (pub.editors) {
                // "(ed.)" for one editor, "(eds.)" for more (December 2026)
                const several =
                    /,| and | & /.test(pub.editors);
                citation +=
                    `${pub.editors} (${several ? "eds." : "ed."}) `;
            }

            if (pub.book) {
                citation +=
                    `<em>${pub.book}</em>. `;
            }

            if (pub.publisher) {
                citation +=
                    pub.publisher;
            }

            if (pub.pages) {
                citation +=
                    `, pp. ${pub.pages}`;
            }

            return citation + ".";

        }

        // ==================================================
        // Online Publication
        // ==================================================

        case "online-publication": {

            let citation = "";

            citation +=
                `${pub.authors} (${pub.year}) `;

            citation +=
                `‘${pub.title}’. `;

            if (pub.website) {
                citation +=
                    `<em>${pub.website}</em>`;
            }

            if (pub.date) {
                citation +=
                    `, ${pub.date}`;
            }

            return citation + ".";

        }

        // ==================================================
        // PhD Thesis
        // ==================================================

        case "phd-thesis": {

            let citation = "";

            citation +=
                `${pub.authors} (${pub.year}) `;

            citation +=
                `<em>${pub.title}</em>. `;

            citation +=
                `${pub.status}. `;

            if (pub.university) {
                citation +=
                    pub.university;
            }

            return citation + ".";

        }

        // ==================================================
        // Fallback
        // ==================================================

        default:

            return `
                ${pub.authors || ""}
                (${pub.year || ""})
                ${pub.title || ""}
            `;

    }

}

// ======================================================
// Initialize
// ======================================================

document.addEventListener(
    "DOMContentLoaded",
    initPublications
);

