/* Visitor counter for the Screenplay Editor footer.
   Copied from alardawi.com js/script.js (initVisitorCounter, December 2026) so the
   editor shows and adds to the SAME site-wide total. Same rules as the site:
   counts a visitor once per 24 hours (shared with the rest of alardawi.com),
   never counts robots / PageSpeed, never counts on 127.0.0.1 or localhost,
   and never counts the owner's browser after opening any page once with ?nocount.
   If you change the counter in js/script.js, copy the change here too. */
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

initVisitorCounter();
