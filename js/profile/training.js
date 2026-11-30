async function initTraining() {
    const container = document.getElementById("trainingList");

    if (!container) return;

    try {
        const response = await fetch("/data/profile/training.json");
        const data = await response.json();

        const lang = document.documentElement.lang === "ar" ? "ar" : "en";

        document.getElementById("trainingTitle").textContent =
            data.title[lang];

        const count = document.getElementById("trainingCount");

        if (count) {
            count.textContent = lang === "ar"
                ? `${data.items.length.toLocaleString("ar-SA")}+`
                : `${data.items.length}+`;
        }

        // ---------------------------------------------------------
        // December 2026: courses shown under group headings,
        // numbered from 1 in each group.
        // Each course in training.json has a "group" (research,
        // teaching, media or admin). The headings come from "groups".
        // Without groups, the simple numbered list is shown as before.
        // ---------------------------------------------------------
        const groups = Array.isArray(data.groups) ? data.groups : [];

        if (!groups.length) {
            container.innerHTML = data.items
                .map(item => `<li>${item[lang]}</li>`)
                .join("");
            return;
        }

        const formatNumber = n =>
            lang === "ar" ? n.toLocaleString("ar-SA") : String(n);

        let counted = 0;
        let html = "";

        groups.forEach(group => {
            const groupItems = data.items.filter(item => item.group === group.id);
            if (!groupItems.length) return;

            html += `
                <div class="training-group">
                    <h3 class="training-group-title">
                        ${group[lang]}
                        <span class="training-group-count">${formatNumber(groupItems.length)}</span>
                    </h3>
                    <ol class="training-list" style="counter-reset: training-counter 0;">
                        ${groupItems.map(item => `<li>${item[lang]}</li>`).join("")}
                    </ol>
                </div>
            `;
            counted += groupItems.length;
        });

        // Any course without a known group is listed at the end
        const known = new Set(groups.map(g => g.id));
        const other = data.items.filter(item => !known.has(item.group));
        if (other.length) {
            html += `
                <div class="training-group">
                    <ol class="training-list" style="counter-reset: training-counter 0;">
                        ${other.map(item => `<li>${item[lang]}</li>`).join("")}
                    </ol>
                </div>
            `;
        }

        const wrapper = document.createElement("div");
        wrapper.className = "training-groups";
        wrapper.id = "trainingList";
        wrapper.innerHTML = html;
        container.replaceWith(wrapper);

    } catch (error) {
        console.error("Error loading training data:", error);
    }
}

document.addEventListener("DOMContentLoaded", initTraining);
