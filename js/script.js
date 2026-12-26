// ======================================================
// Theme & Dark Mode Initialization
// ======================================================
function initTheme() {
    const savedTheme = localStorage.getItem("themeColor") || "theme-1";
    const isDark = localStorage.getItem("darkMode") === "true";

    document.body.classList.remove(
        "theme-1",
        "theme-2",
        "theme-3",
        "theme-4",
        "theme-5",
        "theme-6"

    );
    document.body.classList.add(savedTheme);
    document.body.classList.toggle("dark", isDark);
    updateDayNightIcon();
}

// ======================================================
// Theme Color Switcher
// ======================================================
function setActiveStyle(theme) {
    document.body.classList.remove(
        "theme-1",
        "theme-2",
        "theme-3",
        "theme-4",
        "theme-5",
        "theme-6"
    );

    document.body.classList.add(theme);
    localStorage.setItem("themeColor", theme);
    const styleSwitcher = document.querySelector(".style-switcher");

    if (styleSwitcher) {
        styleSwitcher.classList.remove("open");
    }
}

// ======================================================
// Dark Mode
// ======================================================
function toggleDarkMode() {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    localStorage.setItem("darkMode", isDark);

    updateDayNightIcon();
}

// ======================================================
// Day / Night Icon
// ======================================================
function updateDayNightIcon() {

    const dayNight = document.querySelector(".day-night");
    if (!dayNight) return;

    const icon = dayNight.querySelector("span");
    if (!icon) return;

    icon.classList.remove("fa-sun", "fa-moon");

    if (document.body.classList.contains("dark")) {
        icon.classList.add("fa-sun");
    } else {
        icon.classList.add("fa-moon");
    }
}

// ======================================================
// Theme & Navigation
// ======================================================
function initThemeAndNavigation() {

    // Always initialize theme
    initTheme();

    const pageNeedsIt =
        document.querySelector(".style-switcher") ||
        document.querySelector(".nav-links");

    if (!pageNeedsIt) {
        console.log("Theme & Navigation skipped");
        return;
    }

    const styleSwitcher = document.querySelector(".style-switcher");
    const styleSwitcherToggle = document.querySelector(".style-switcher-toggler");

    if (styleSwitcher && styleSwitcherToggle) {

        styleSwitcherToggle.addEventListener("click", () => {
            styleSwitcher.classList.toggle("open");
        });

        window.addEventListener("scroll", () => {
            styleSwitcher.classList.remove("open");
        });
    }

    const darkToggle = document.querySelector(".dark-mode-toggle");

    if (darkToggle) {
        darkToggle.addEventListener(
            "click",
            toggleDarkMode
        );
    }

    const dayNight = document.querySelector(".day-night");

    if (dayNight) {dayNight.addEventListener(
            "click",
            toggleDarkMode
        );
    }

    const normalizePath = (p) => p.toLowerCase().replace(/index\.html$/, "");
    const currentPath = normalizePath(window.location.pathname);
    const navLinks = document.querySelectorAll(".nav-links a");

    navLinks.forEach(link => {

        const href = link.getAttribute("href");
        if (!href || href.startsWith("#")) return;

        const linkPath = normalizePath(new URL(href, window.location.href).pathname);

        if (linkPath === currentPath) {
            link.classList.add("active");
        }

    });
}

// ======================================================
// Menu
// ======================================================
function initMenu() {
    const pageNeedsIt = document.getElementById("menuToggle") !== null;

    if (!pageNeedsIt) {
        console.log("Menu skipped");
        return;
    }

    // CHANGED: menuClose lookup removed — element no longer exists in HTML
    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");
    const menuOverlay = document.getElementById("menuOverlay");
    const body = document.body;

    if (
        !menuToggle ||
        !navLinks ||
        !menuOverlay
    ) {
        return;
    }

    // CHANGED: added aria-expanded/aria-label sync + deferred no-scroll
    function openMenu() {
        navLinks.classList.add("show");
        menuOverlay.classList.add("show");
        menuToggle.setAttribute("aria-expanded", "true");
        menuToggle.setAttribute("aria-label", "Close menu");

        requestAnimationFrame(() => {
            // Only if the menu is still open (it may have been closed meanwhile)
            if (navLinks.classList.contains("show")) {
                body.classList.add("no-scroll");
            }
        });
    }

    function closeMenu() {
        navLinks.classList.remove("show");
        menuOverlay.classList.remove("show");
        body.classList.remove("no-scroll");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Toggle menu");
    }

    // NEW: hamburger now toggles instead of only opening
    function toggleMenu() {
        const isOpen = navLinks.classList.contains("show");
        if (isOpen) {
            closeMenu();
        } else {
            openMenu();
        }
    }

    // CHANGED: click -> toggleMenu (was openMenu); menuClose listener removed
    menuToggle.addEventListener("click", toggleMenu);
    // NEW: clicking the dimmed overlay now also closes the menu
    menuOverlay.addEventListener("click", closeMenu);

    // NEW: keyboard activation (Enter/Space) for the custom role="button" toggle
    function handleButtonKeydown(handler) {
        return (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handler();
            }
        };
    }

    menuToggle.addEventListener("keydown", handleButtonKeydown(toggleMenu));

    // NEW (December 2026): close the menu at once, without the slide/fade
    // animation. Safari on iPhone pauses a page as soon as another tab opens,
    // and could leave the closing animation half-finished on screen (grey
    // overlay, half-changed menu icon, menu not responding) when you came back.
    function closeMenuInstantly() {
        const parts = [navLinks, menuOverlay, menuToggle]
            .concat(Array.from(menuToggle.querySelectorAll("*")));

        parts.forEach(el => { el.style.transition = "none"; });
        closeMenu();
        void navLinks.offsetWidth; // apply the closed state right now

        setTimeout(() => {
            parts.forEach(el => { el.style.transition = ""; });
        }, 50);
    }

    navLinks.querySelectorAll("a").forEach(link => {
        // Links that open a new tab (Screenplay Editor) close the menu at once
        const opensNewTab = link.getAttribute("target") === "_blank";
        link.addEventListener("click", opensNewTab ? closeMenuInstantly : closeMenu);
    });

    // NEW (December 2026): whenever you leave the page or come back to it
    // (switching tabs, the Back button), the menu is reset to fully closed.
    document.addEventListener("visibilitychange", closeMenuInstantly);
    window.addEventListener("pageshow", (e) => {
        if (e.persisted) closeMenuInstantly();
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeMenu();
        }
    });
}

// ======================================================
// Teaching dropdown in the navbar (December 2026)
// Desktop (876 px and wider): the panel opens when the mouse rests on
// "Teaching" or when the small arrow button is clicked; it closes when the
// mouse leaves, with Esc, or with a click outside. Arrow keys move between
// the links. On phones the links are always visible (CSS), so this does
// nothing there.
// ======================================================
function initNavDropdown() {
    const dropdowns = document.querySelectorAll(".nav-dropdown");
    if (!dropdowns.length) return;

    const desktop = window.matchMedia("(min-width: 876px)");
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");

    dropdowns.forEach(dropdown => {
        const toggle = dropdown.querySelector(".nav-dropdown__toggle");
        const menu = dropdown.querySelector(".nav-dropdown__menu");
        if (!toggle || !menu) return;

        const links = Array.from(menu.querySelectorAll("a"));
        let openTimer = null;
        let closeTimer = null;
        let openedByHover = false;

        const isOpen = () => dropdown.classList.contains("is-open");

        function open() {
            clearTimeout(closeTimer);
            dropdown.classList.add("is-open");
            toggle.setAttribute("aria-expanded", "true");
        }

        function close() {
            clearTimeout(openTimer);
            clearTimeout(closeTimer);
            openedByHover = false;
            dropdown.classList.remove("is-open");
            toggle.setAttribute("aria-expanded", "false");
        }

        // Arrow button: open or close (a panel opened by hover stays open)
        toggle.addEventListener("click", () => {
            if (isOpen() && openedByHover) {
                openedByHover = false;
                return;
            }
            isOpen() ? close() : open();
        });

        // Mouse: short pause before opening, a little longer before closing
        dropdown.addEventListener("mouseenter", () => {
            if (!desktop.matches || !mouse.matches) return;
            clearTimeout(closeTimer);
            if (isOpen()) return;
            openTimer = setTimeout(() => {
                openedByHover = true;
                open();
            }, 150);
        });

        dropdown.addEventListener("mouseleave", () => {
            if (!desktop.matches || !mouse.matches) return;
            clearTimeout(openTimer);
            closeTimer = setTimeout(close, 300);
        });

        // Keyboard
        dropdown.addEventListener("keydown", (e) => {
            if (!desktop.matches) return;
            const i = links.indexOf(document.activeElement);

            if (e.key === "Escape" && isOpen()) {
                close();
                toggle.focus();
            } else if (e.key === "ArrowDown") {
                if (document.activeElement === toggle || i > -1) {
                    e.preventDefault();
                    open();
                    links[i < links.length - 1 ? i + 1 : 0].focus();
                }
            } else if (e.key === "ArrowUp" && i > -1) {
                e.preventDefault();
                links[i > 0 ? i - 1 : links.length - 1].focus();
            }
        });

        // Close when focus or a click moves outside the dropdown
        dropdown.addEventListener("focusout", (e) => {
            if (!dropdown.contains(e.relatedTarget)) close();
        });

        document.addEventListener("click", (e) => {
            if (!dropdown.contains(e.target)) close();
        });

        // Switching between phone and desktop layout resets the panel
        desktop.addEventListener("change", close);

        // NEW (December 2026): leaving the page (for example opening the
        // Screenplay Editor in a new tab) closes the panel, so it is not
        // left open when you come back
        document.addEventListener("visibilitychange", () => {
            if (document.hidden) close();
        });
    });
}

// ======================================================
// Language Switch
// ======================================================
function getLanguageSwitchTarget(path) {
    path = path.toLowerCase();

    const isHome =
        path === "/" ||
        path === "/index.html" ||
        path === "/index";

    const isArabicHome =
        path === "/ar/" ||
        path === "/ar/index.html" ||
        path === "/ar/index";

    if (isHome) {
        return "/ar/";
    }

    if (isArabicHome) {
        return "/";
    }

    if (path.includes("/profile-en/")) {
        return path
            .replace("/profile-en/", "/profile-ar/")
            .replace("-en.html", "-ar.html");
    }

    if (path.includes("/profile-ar/")) {
        return path
            .replace("/profile-ar/", "/profile-en/")
            .replace("-ar.html", "-en.html");
    }

    if (path.includes("/ar/")) {
        return path
            .replace("/ar/", "/")
            .replace("-ar.html", ".html");
    }

    return path.replace(".html", "-ar.html");
}

function initLanguageSwitch() {
    const langSwitch = document.getElementById("langSwitch");

    if (!langSwitch) {
        console.log("Language switch skipped");
        return;
    }

    const target = getLanguageSwitchTarget(window.location.pathname);

    langSwitch.setAttribute("href", target);

    let isNavigating = false;

    langSwitch.addEventListener("click", function (e) {

        if (isNavigating) {
            e.preventDefault();
            return;
        }

        isNavigating = true;
        e.preventDefault();

        document.body.classList.add("fade-out");

        requestAnimationFrame(() => {
            setTimeout(() => {
                window.location.href = target;
            }, 200);
        });

    });
}

// ======================================================
// Scroll To Top
// ======================================================
function initScrollToTop() {
    const scrollToTopButton =
        document.querySelector(
            ".footer-iconTop a"
        );

    const pageNeedsIt =
        scrollToTopButton !== null;

    if (!pageNeedsIt) {
        console.log("Scroll To Top skipped");
        return;
    }

    scrollToTopButton.addEventListener(
        "click",
        (e) => {

            e.preventDefault();

            const start = window.scrollY;
            const distance = start;
            const duration = 500;

            let startTime = null;

            function smoothScroll(timestamp) {

                if (!startTime) {
                    startTime = timestamp;
                }

                const progress = timestamp - startTime;
                const scrollAmount =
                    Math.min(
                        progress / duration,
                        1
                    );

                window.scrollTo(
                    0,
                    start - distance * scrollAmount
                );

                if (scrollAmount < 1) {
                    requestAnimationFrame(
                        smoothScroll
                    );
                }
            }

            requestAnimationFrame(
                smoothScroll
            );
        }
    );
}

// ======================================================
// Popup Modal
// ======================================================
function initPopupModal() {
    const pageNeedsIt =
        document.querySelector("[data-tab]") !== null ||
        document.querySelector(".popup_wrap") !== null;

    if (!pageNeedsIt) {
     // console.log("Popup modal skipped");
        return;
    }

    // Keyboard and screen-reader support (December 2026):
    // focus moves into the pop-up, Tab stays inside it, Esc closes it,
    // and focus returns to the "View Details" link that opened it.
    let lastTrigger = null;

    function openModal(modal, trigger) {
        lastTrigger = trigger || null;
        modal.classList.add("show");
        document.body.classList.add("no-scroll");

        const box = modal.querySelector(".popup_box");
        if (box) {
            box.focus({ preventScroll: true });
        }
    }

    function closeModal(modal) {
        modal.classList.remove("show");
        document.body.classList.remove("no-scroll");

        if (lastTrigger) {
            lastTrigger.focus({ preventScroll: true });
            lastTrigger = null;
        }
    }

    document.addEventListener("click", (e) => {

        // OPEN POPUP
        const link = e.target.closest("a[data-tab]");

        if (link) {

            e.preventDefault();

            const modal =
                document.getElementById(
                    link.dataset.tab
                );

            if (modal) {
                openModal(modal, link);
            }
        }

        // CLOSE BUTTON
        const closeBtn =
            e.target.closest(".close_btn");

        if (closeBtn) {

            const modal = closeBtn.closest(".popup_wrap");

            if (modal) {
                closeModal(modal);
            }
        }

        // CLICK OUTSIDE
        if (e.target.classList.contains("popup_wrap")) {
            closeModal(e.target);
        }

    });

    document.addEventListener("keydown", (e) => {

        const modal = document.querySelector(".popup_wrap.show");
        if (!modal) return;

        // ESC closes the pop-up
        if (e.key === "Escape") {
            e.preventDefault();
            closeModal(modal);
            return;
        }

        // TAB stays inside the pop-up
        if (e.key === "Tab") {
            const box = modal.querySelector(".popup_box");
            const items = Array.from(
                modal.querySelectorAll(
                    '.popup_box a[href], .popup_box button, .popup_box [tabindex]:not([tabindex="-1"])'
                )
            );

            if (items.length === 0) {
                e.preventDefault();
                return;
            }

            const first = items[0];
            const last = items[items.length - 1];
            const active = document.activeElement;

            if (e.shiftKey && (active === first || active === box)) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && active === last) {
                e.preventDefault();
                first.focus();
            } else if (!box.contains(active)) {
                e.preventDefault();
                first.focus();
            }
        }
    });
}

// ======================================================
// Sticky Header
// ======================================================
const sticky =
    document.querySelector(
        ".header-sticky"
    );

const header =
    document.querySelector(
        "header"
    );

function updateStickyHeight() {

    if (!sticky || !header) return;

    document.documentElement.style.setProperty(
        "--sticky-height",
        `${sticky.offsetHeight}px`
    );

    document.documentElement.style.setProperty(
        "--navbar-height",
        `${header.offsetHeight}px`
    );
}

// ======================================================
// Publications Filter
// ======================================================
function initPublicationsFilter() {
    const pageNeedsIt = document.querySelector(".publication-filter") !== null;

    if (!pageNeedsIt) {
     // console.log("Publications filter skipped");
        return;
    }

    const pubButtons =
        document.querySelectorAll(
            ".publication-filter button"
        );

    const pubRows =
        document.querySelectorAll(
            ".publication-table tr[data-type]"
        );

    const pubHeading =
        document.getElementById(
            "publication-heading"
        );

    const pubNoResults =
        document.getElementById(
            "publication-no-results"
        );

    const pubTable =
        document.querySelector(
            ".publication-table"
        );

    const lang =
        document.documentElement.lang || "en";

    const pubLabels = {

        en: {
            all: "All Publications",
            "journal-article": "Journal Articles",
            "conference-proceeding": "Conference Proceedings",
            "online-publication": "Online Publications",
            book: "Books",
            "book-chapter": "Book Chapters",
            "phd-thesis": "PhD Theses"
        },

        ar: {
            all: "جميع المنشورات",
            "journal-article": "المقالات العلمية",
            "conference-proceeding": "وقائع المؤتمرات",
            "online-publication": "المجلات الإلكترونية",
            book: "الكتب",
            "book-chapter": "فصول الكتب",
            "phd-thesis": "رسائل الدكتوراه"
        }

    };

    const currentLabels = pubLabels[lang] || pubLabels.en;

    function filterPublications(filter) {

        let count = 0;

        pubRows.forEach(row => {

            const type = row.dataset.type;

            const show =
                filter === "all" ||
                type === filter;

            row.style.display =
                show ? "table-row" : "none";

            if (show) {
                count++;
            }

        });

        if (pubHeading) {

            const locale =
                document.documentElement.lang === "ar"
                    ? "ar-EG"
                    : "en";

            const formattedCount =
                new Intl.NumberFormat(locale)
                    .format(count);

            pubHeading.textContent =
                `${currentLabels[filter]} (${formattedCount})`;
        }

        if (pubTable) {
            pubTable.style.display =
                count === 0
                    ? "none"
                    : "table";
        }

        if (pubNoResults) {
            pubNoResults.style.display =
                count === 0
                    ? "block"
                    : "none";
        }
    }

    pubButtons.forEach(btn => {

        btn.addEventListener("click", () => {

            pubButtons.forEach(b =>
                b.classList.remove("active")
            );

            btn.classList.add("active");

            filterPublications(
                btn.dataset.filter
            );

        });

    });

    filterPublications("all");

// ======================================================
// Adjusts the Height of a Sticky Header 
// ======================================================
    updateStickyHeight();

        window.addEventListener(
            "resize",
            updateStickyHeight
        );

        const sticky =
            document.querySelector(
                ".header-sticky"
            );

        if (sticky) {

            new ResizeObserver(
                updateStickyHeight
            ).observe(sticky);

        }

}

// ======================================================
// Activities Filter
// ======================================================
function initActivitiesFilter() {
    const pageNeedsIt = document.querySelector(".activities-filter") !== null;

    if (!pageNeedsIt) {
     // console.log("Activities filter skipped");
        return;
    }

    const lang = document.documentElement.lang || "en";
    const labels = {

        en: {
            all: "All Activities",
            conference: "Conferences",
            seminar: "Seminars",
            workshop: "Workshops",
            forum: "Forums",
            program: "Programmes",
            festival: "Festivals",
        },

        ar: {
            all: "جميع الأنشطة",
            conference: "المؤتمرات",
            seminar: "السيمنارات",
            workshop: "ورش العمل",
            forum: "الملتقيات",
            program: "البرامج",
            festival: "المهرجانات",
        }

    };

    const currentLabels = labels[lang] || labels.en;
    
    const buttons =
        document.querySelectorAll(
            ".activities-filter button"
        );

    const rows =
        document.querySelectorAll(
            ".activity-table tr[data-type]"
        );

    const heading =
        document.getElementById(
            "activity-heading"
        );

    const noResults =
        document.getElementById(
            "activity-no-results"
        );

    const activityTable =
        document.querySelector(
            ".activity-table"
        );

    function filterActivities(filter) {

        let count = 0;

        rows.forEach(row => {

            const show =
                filter === "all" ||
                row.dataset.type === filter;

            row.style.display =
                show ? "table-row" : "none";

            if (show) {
                count++;
            }

        });

        if (heading) {

            const locale =
                document.documentElement.lang === "ar"
                    ? "ar-EG"
                    : "en";

            const formattedCount =
                new Intl.NumberFormat(locale)
                    .format(count);

            heading.textContent =
                `${currentLabels[filter]} (${formattedCount})`;
        }

        if (activityTable) {
            activityTable.style.display =
                count === 0
                    ? "none"
                    : "table";
        }

        if (noResults) {
            noResults.style.display =
                count === 0
                    ? "block"
                    : "none";
        }
    }

    buttons.forEach(btn => {

        btn.addEventListener("click", () => {

            buttons.forEach(b =>
                b.classList.remove("active")
            );

            btn.classList.add("active");

            filterActivities(
                btn.dataset.filter
            );

        });

    });

    filterActivities("all");

// ======================================================
// Adjusts the Height of a Sticky Header 
// ======================================================
    updateStickyHeight();

        window.addEventListener(
            "resize",
            updateStickyHeight
        );

        const sticky =
            document.querySelector(
                ".header-sticky"
            );

        if (sticky) {

            new ResizeObserver(
                updateStickyHeight
            ).observe(sticky);

        }

}

// ======================================================
// Team Member Filter
// ======================================================
function initTeamMemberFilter() {
    const pageNeedsIt = document.querySelector(".team_member") !== null;

    if (!pageNeedsIt) {
     // console.log("Team member filter skipped");
        return;
    }

    document.addEventListener("click", (e) => {

        const btn = e.target.closest("[data-filter]");

        if (!btn) return;

        const filter = btn.dataset.filter;

        document
            .querySelectorAll("[data-filter]")
            .forEach(b =>
                b.classList.remove("active")
            );

        btn.classList.add("active");

        const cards =
            document.querySelectorAll(
                ".team_member"
            );

        cards.forEach(card => {

            if (filter === "all") {
                card.style.display = "block";
                return;
            }

            card.style.display =
                card.classList.contains(filter)
                    ? "block"
                    : "none";

        });

    });
}

// ======================================================
// ScrollReveal
// ======================================================
function initScrollReveal() {
    const featureExists = typeof ScrollReveal !== "undefined";
    const pageNeedsIt = document.querySelector(".heading, .project") !== null;

    if (!(featureExists && pageNeedsIt)) {
     // console.log("ScrollReveal skipped");
        return;
    }

    const sr = ScrollReveal({
        distance: "30px",
        duration: 600,
        delay: 0,
        viewFactor: 0.2
    });

    sr.reveal(".heading, .project", {
        origin: "bottom"
    });
}

// ======================================================
// Typed.js
// ======================================================
function initTypedText() {
    const featureExists = typeof Typed !== "undefined";
    const pageNeedsIt = document.querySelector(".multiple-text") !== null;

    if (!(featureExists && pageNeedsIt)) {
     // console.log("Typed.js skipped");
        return;
    }

    const lang = sessionStorage.getItem("lang") ||
        (
            window.location.pathname.startsWith("/ar/")
                ? "ar"
                : "en"
        );

    let strings;

    if (lang === "ar") {

        strings = [
            "باحثة أكاديمية",
            "متخصصة في الدراسات الدرامية والسينمائية",
            "ناقدة درامية وسينمائية"
        ];

    } else {

        strings = [
            "Academic Researcher",
            "Drama and Film Studies Scholar",
            "Drama and Film Critic"
        ];

    }

    new Typed(".multiple-text", {
        strings: strings,
        typeSpeed: 45,
        backSpeed: 25,
        backDelay: 1400,
        startDelay: 200,
        loop: true,
        smartBackspace: true,
        showCursor: false
    });
}

// ======================================================
// Swiper
// ======================================================
function initSwiperNew() {
    const featureExists = typeof Swiper !== "undefined";
    const pageNeedsIt = document.querySelector(".new-swiper") !== null;

    if (!(featureExists && pageNeedsIt)) {
     // console.log("Swiper skipped");
        return;
    }

    window.swiperNew = new Swiper(".new-swiper", {

        loop: true,
        grabCursor: true,
        centeredSlides: true,
        slidesPerView: 1,
        spaceBetween: 20,

        autoplay: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? false
        : { delay: 3000, disableOnInteraction: false, pauseOnMouseEnter: true },

        pagination: {
            el: ".swiper-pagination",
            clickable: true,
            dynamicBullets: true,
            dynamicMainBullets: 5
        },

        breakpoints: {

            320: {
                slidesPerView: 1,
                centeredSlides: true,
                spaceBetween: 10
            },

            375: {
                slidesPerView: 1,
                centeredSlides: true,
                spaceBetween: 15
            },

            414: {
                slidesPerView: 1.4,
                centeredSlides: true,
                spaceBetween: 10
            },

            480: {
                slidesPerView: 1.75,
                centeredSlides: true,
                spaceBetween: 20
            },

            600: {
                slidesPerView: 2,
                centeredSlides: false,
                spaceBetween: 20
            },

            768: {
                slidesPerView: 2.5,
                centeredSlides: true,
                spaceBetween: 30
            },

            1024: {
                slidesPerView: 3,
                centeredSlides: true,
                spaceBetween: 30
            },

            1300: {
                slidesPerView: 5,
                centeredSlides: true,
                spaceBetween: 50
            }

        }

    });
}

// ======================================================
// Visitor Counter (Footer)
// ======================================================
function initVisitorCounter() {
    const valueEl = document.getElementById("visitorCount");
    const liveEl = document.getElementById("visitorCountLive");

    if (!valueEl) return;

    // KEY should be unique to your website.
    // OFFSET carries over the starting value from the previous HitWebCounter.
    // CountAPI endpoint:
    // https://countapi.mileshilliard.com/api/v1/hit/alardawi-com-homepage-total-visitors
    const API_BASE = "https://countapi.mileshilliard.com/api/v1";
    const KEY = "alardawi-com-homepage-total-visitors";
    const OFFSET = 0;
    const FETCH_TIMEOUT_MS = 6000;
    const COUNT_UP_DURATION_MS = 900;
    const SESSION_FLAG = "visitorCounter:countedThisSession";
    const COUNT_WINDOW_MS = 24 * 60 * 60 * 1000; // count each visitor once per 24 hours

    function wasCountedRecently() {
        try {
            const t = parseInt(localStorage.getItem(SESSION_FLAG), 10);
            return !Number.isNaN(t) && (Date.now() - t) < COUNT_WINDOW_MS;
        } catch (e) { return false; }
    }

    function markCounted() {
        try { localStorage.setItem(SESSION_FLAG, String(Date.now())); } catch (e) {}
    }

    // Fetch with timeout protection
    function fetchWithTimeout(url, timeoutMs) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        return fetch(url, { signal: controller.signal })
            .finally(() => clearTimeout(timer));
    }

    // Animate counter
    function animateCountTo(el, targetValue) {
        const prefersReducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;
        if (prefersReducedMotion) {
            el.textContent = targetValue.toLocaleString();
            return;
        }
        const startTime = performance.now();
        const startValue = Math.max(targetValue - 100, 0);

        function easeOutCubic(t) {
            return 1 - Math.pow(1 - t, 3);
        }
        function tick(now) {
            const elapsed = now - startTime;
            const progress = Math.min(
                elapsed / COUNT_UP_DURATION_MS,
                1
            );
            const eased = easeOutCubic(progress);
            const currentValue = Math.round(
                startValue +
                (targetValue - startValue) * eased
            );
            el.textContent = currentValue.toLocaleString();
            if (progress < 1) {
                requestAnimationFrame(tick);
            } else {
                el.textContent = targetValue.toLocaleString();
            }
        }
        requestAnimationFrame(tick);
    }

    // Update displayed count
    function showCount(value) {
        animateCountTo(valueEl, value);

        if (liveEl) {
            const isAr = document.documentElement.lang === "ar";
            const n = value.toLocaleString();
            liveEl.textContent = isAr ? `إجمالي الزوار: ${n}` : `Total visitors: ${n}`;
        }
    }

    // Count visitor (only reads the total when testing on your computer)
    const isLocal =
        location.hostname === "localhost" ||
        location.hostname === "127.0.0.1";

    // Do not count test tools and search-engine robots
    // (PageSpeed / Lighthouse, headless browsers, Googlebot and other crawlers).
    const isRobot =
        navigator.webdriver === true ||
        /lighthouse|headless|bot|crawl|spider|slurp|preview|pingdom|gtmetrix/i.test(navigator.userAgent || "");

    // Owner switch: open any page once with ?nocount to stop counting your own
    // visits in this browser (open with ?count to switch counting back on).
    const OWNER_FLAG = "visitorCounter:owner";
    try {
        const params = new URLSearchParams(location.search);
        if (params.has("nocount")) localStorage.setItem(OWNER_FLAG, "1");
        if (params.has("count")) localStorage.removeItem(OWNER_FLAG);
    } catch (e) {}
    let isOwner = false;
    try { isOwner = localStorage.getItem(OWNER_FLAG) === "1"; } catch (e) {}

    const alreadyCounted = wasCountedRecently();
    const canCount = !(isLocal || isRobot || isOwner || alreadyCounted);

    function request(action) {
        return fetchWithTimeout(`${API_BASE}/${action}/${KEY}`, FETCH_TIMEOUT_MS)
            .then((response) => {
                if (!response.ok) {
                    throw new Error(`Counter API responded with ${response.status}`);
                }
                return response.json();
            })
            .then((data) => {
                const count = Number(data.value);
                if (Number.isNaN(count)) {
                    throw new Error("Counter API returned an unexpected payload");
                }
                return count;
            });
    }

    // 1) Show the current total (reading only, never adds).
    request("get")
        .then((count) => showCount(count + OFFSET))
        .catch((error) => {
            console.warn("Visitor counter: service unavailable.", error);
            valueEl.textContent = "\u2014";
        });

    // 2) Count a visitor only after a real human action on the page
    //    (tap, click, scroll by touch/wheel, or key press).
    //    Test tools such as PageSpeed and search-engine robots never do this.
    if (canCount) {
        const EVENTS = ["pointerdown", "touchstart", "wheel", "keydown"];
        let done = false;
        const countOnce = () => {
            if (done) return;
            done = true;
            EVENTS.forEach((ev) => window.removeEventListener(ev, countOnce, true));
            markCounted();
            request("hit")
                .then((count) => showCount(count + OFFSET))
                .catch((error) => console.warn("Visitor counter: could not count.", error));
        };
        EVENTS.forEach((ev) =>
            window.addEventListener(ev, countOnce, { capture: true, passive: true })
        );
    }
}

// ======================================================
// YouTube video (loads only when clicked)
// ======================================================
document.addEventListener("click", (e) => {
  const facade = e.target.closest(".youtube-facade");
  if (!facade) return;
  const id = facade.dataset.id;
  const iframe = document.createElement("iframe");
  iframe.src = `https://www.youtube.com/embed/${id}?autoplay=1&rel=0&controls=1&modestbranding=1&playsinline=1`;
  iframe.setAttribute("allow", "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture");
  iframe.setAttribute("allowfullscreen", "");
  iframe.style.width = "100%";
  iframe.style.height = "100%";
  iframe.style.background = "#000";
  facade.replaceWith(iframe);
});

// ======================================================
// Current Year
// ======================================================
function initCurrentYear() {
    const yearEl = document.getElementById("currentYear");

    if (yearEl) {
        yearEl.textContent = new Date().getFullYear();
    }
}

// ======================================================
// Digital Learning Resources — "View all" toggle
// Progressive enhancement: without JS, every card is shown.
// ======================================================
function initDigitalResources() {
    const grid = document.getElementById("resourceGrid");
    const wrap = document.getElementById("resourcesMore");
    const toggle = document.getElementById("resourcesToggle");

    if (!grid || !wrap || !toggle) {
     // console.log("Digital resources skipped");
        return;
    }

    const limit = parseInt(grid.dataset.visible, 10) || 6;
    const cards = Array.from(grid.querySelectorAll(":scope > .resource-card"));

    // Nothing to collapse — keep the button hidden
    if (cards.length <= limit) return;

    const extra = cards.slice(limit);
    const label = toggle.querySelector(".resources__toggle-label");
    const moreText = toggle.dataset.labelMore || "View all resources";
    const lessText = toggle.dataset.labelLess || "Show fewer";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function setExpanded(expanded) {
        extra.forEach(card => { card.hidden = !expanded; });
        toggle.setAttribute("aria-expanded", String(expanded));
        if (label) {
            label.textContent = expanded ? lessText : `${moreText} (${cards.length})`;
        }
    }

    toggle.addEventListener("click", () => {
        const expanded = toggle.getAttribute("aria-expanded") !== "true";
        setExpanded(expanded);

        if (expanded) {
            // Move keyboard focus to the first newly revealed resource
            const firstLink = extra[0].querySelector("a");
            if (firstLink) firstLink.focus();
        } else {
            toggle.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
        }
    });

    wrap.hidden = false;
    setExpanded(false);
}

// ======================================================
// Main Initializer
// ======================================================
((fn) => document.readyState === 'complete' ? fn() : document.addEventListener('DOMContentLoaded', fn))(() => {

    requestAnimationFrame(() => {
        document.body.classList.add("page-loaded");
    });

    // ==================================================
    // Core Utilities
    // ==================================================
    initCurrentYear();

    // ==================================================
    // Theme & Navigation
    // ==================================================
    initThemeAndNavigation();
    initMenu();
    initNavDropdown();
    initLanguageSwitch();
    initScrollToTop();

    // ==================================================
    // Footer & Engagement
    // ==================================================
    if (typeof initVisitorCounter === "function") {
        initVisitorCounter();
    }

    // ==================================================
    // Filters
    // ==================================================
    initPublicationsFilter();
    initActivitiesFilter();

    // ==================================================
    // Teaching Page
    // ==================================================
    initDigitalResources();

    // ==================================================
    // Dynamic Content
    // ==================================================
    if (typeof initHighlights === "function") {
        initHighlights();
    }

    if (typeof initBiography === "function") {
        initBiography();
    }

    // ==================================================
    // Research Components
    // ==================================================
    if (typeof initPopupModal === "function") {
        initPopupModal();
    }

    if (typeof initTeamMemberFilter === "function") {
        initTeamMemberFilter();
    }

    // ==================================================
    // Visual Effects
    // ==================================================
    if (typeof initScrollReveal === "function") {
        initScrollReveal();
    }

    if (typeof initTypedText === "function") {
        initTypedText();
    }

    if (typeof initSwiperNew === "function") {
        initSwiperNew();
    }

});
// ======================================================
// Table header stays with the last row (December 2026)
// ======================================================
function initTableHeadCopy() {
    const bar = document.querySelector(".header-sticky");
    const table = document.querySelector(".publication-table, .activity-table");
    if (!bar || !table || !("ResizeObserver" in window)) return;

    const target = table.closest(".table-body-wrapper") || table;
    if (target.parentElement !== bar.parentElement) return;
    const thead = table.querySelector("thead");
    const body = table.querySelector("tbody");

    // same look as the real header row; hidden from screen readers
    const copy = document.createElement("table");
    copy.className = "table-head-copy";
    copy.setAttribute("aria-hidden", "true");
    copy.appendChild(thead.cloneNode(true));

    let queued = false;
    function update() {
        queued = false;
        const rows = Array.from(body.rows).filter(r => r.offsetHeight > 0);
        const on = table.offsetHeight > 0 && rows.length > 0;
        if (!on) {
            bar.classList.remove("has-head-copy");
            copy.remove();
            return;
        }
        const gap = parseFloat(getComputedStyle(bar.parentElement).rowGap) || 0;
        const set = (k, v) => {
            const px = `${v}px`;
            if (bar.parentElement.style.getPropertyValue(k) !== px) bar.parentElement.style.setProperty(k, px);
        };
        set("--head-gap", gap);
        set("--head-height", thead.getBoundingClientRect().height);
        set("--last-row", rows[rows.length - 1].getBoundingClientRect().height);
        if (!copy.isConnected) bar.appendChild(copy);
        target.classList.add("head-copy-target");
        bar.classList.add("has-head-copy");
    }
    function queue() {
        if (!queued) { queued = true; requestAnimationFrame(update); }
    }
    new ResizeObserver(queue).observe(table);
    new MutationObserver(queue).observe(table, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
    window.addEventListener("resize", queue);
    queue();
}
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTableHeadCopy);
} else {
    initTableHeadCopy();
}
