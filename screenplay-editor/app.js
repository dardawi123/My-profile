/* Screenplay Editor — behaviour (used by index.html)
   v1.46: "AI assistant" menu (Ask / Rewrite / Paste suggestion), tested first as a separate test copy.
   v1.47: Structure view (timeline + beat board), tested first as a separate test copy.
   v1.48: Planning view (logline + synopsis), tested first as a separate test copy; Arabic counts follow number agreement.
   v1.49: small "Back to Teaching" link beside the logo in the top bar (follows the page language, same tab);
          new scripts start with Courier New as the Arabic font.
   v1.50: student user guide (guide/ folder, EN + AR pages and PDFs) linked from the top of Help;
          Help also closes with a click outside it.
   v1.50.3: footer matches alardawi.com (Contact and Profiles, Criticism Theories link, "opens in a new tab" for screen readers).
   v1.50.4: academic title is now Associate Professor / أستاذ مشارك (footer); English footer title stays on one line at 901-1100px.
   v1.50.5: Home link added at the top of the footer's Explore list (EN and AR home pages).
   v1.50.6: short English title (Assoc. Prof. ...) in the footer at 368px and narrower, as on alardawi.com. */
(function () {
'use strict';

/* ===================== CONFIG ===================== */
const PX_PER_IN = 96;
const PAGE = { height: 1123, gap: 24, top: PX_PER_IN, bottom: PX_PER_IN };   // A4 (297mm); changed by applyPaper()
PAGE.body = PAGE.height - PAGE.top - PAGE.bottom;          // usable text height on one page
// Paper sizes. Screen in px (96 per inch); Word in twips (1440 per inch). The outer margin keeps a 6in text line.
// safari: printed page height for Safari, which keeps its own margins and scales the print (see styles.css).
// Measured from Safari 17.6 PDFs (about 0.80pt per px): US Letter has room for about 913px, so 900px is used;
// 960px spilled onto extra sheets. A4 has room for about 980px, so 960px is used.
const PAPER = {
  a4:     { w: 794, h: 1123, outer: 74, printW: '210mm', printH: '297mm', safari: 960, css: 'A4',
            twW: 11906, twH: 16838, twOuter: 1109 },
  letter: { w: 816, h: 1056, outer: 96, printW: '8.5in', printH: '11in', safari: 900, css: 'letter',
            twW: 12240, twH: 15840, twOuter: 1440 }
};

// Element order also sets the Alt+1 … Alt+6 shortcuts.
const TYPES = ['scene', 'action', 'character', 'paren', 'dialogue', 'transition'];

// What Enter creates after each element (like Final Draft).
const ENTER_NEXT = { scene: 'action', action: 'action', character: 'dialogue',
                     paren: 'dialogue', dialogue: 'action', transition: 'scene' };
// What Tab turns the current line into. Shift+Tab goes the other way.
const TAB_NEXT   = { action: 'character', character: 'transition', transition: 'scene',
                     scene: 'action', dialogue: 'paren', paren: 'dialogue' };
const SHIFT_TAB  = { action: 'scene', scene: 'transition', transition: 'character',
                     character: 'action', dialogue: 'character', paren: 'dialogue' };
const NO_SPACE_BEFORE = { paren: true, dialogue: true };   // these sit directly under the line above

const SCENE_RE = /^(INT|EXT|EST|INT\.?\/EXT|EXT\.?\/INT|I\/E)[.\s]|^(داخلي|خارجي|داخلي\/خارجي|خارجي\/داخلي)([.\s:\-–]|$)/i;
const TRANS_RE = /^[A-Z][A-Z .']*TO:$|^FADE (IN|OUT)[:.]?$|^(قطع|مزج|انتقال|تلاشي|اختفاء)[^\n]*:$/i;

// Arabic font menu. css: the font for Arabic text; inline: Arabic words inside English lines; word: name in Word files.
// Noto Naskh Arabic and Amiri are stored in the fonts folder; Courier New is a system font (falls back to Noto Naskh Arabic).
const AR_FONTS = {
  naskh:      { css: '"Noto Naskh Arabic", serif', inline: '"SE Arabic Naskh"', word: 'Noto Naskh Arabic' },
  amiri:      { css: '"Amiri", "Noto Naskh Arabic", serif', inline: '"SE Arabic Amiri"', word: 'Amiri' },
  couriernew: { css: '"Courier New", "Noto Naskh Arabic", serif', inline: '"Courier New"', word: 'Courier New' }
};
const AR_SIZES = [12, 13, 14, 15, 16];             // Arabic text size in points (12pt to start)
/** CSS settings for an Arabic font and size: 1pt = 4/3 px; line spacing is 1.5 times the size. */
function arVars(font, size) {
  const f = AR_FONTS[font] || AR_FONTS.naskh, px = (AR_SIZES.includes(size) ? size : 12) * 4 / 3;
  return { '--ar-font': f.css, '--ar-inline': f.inline, '--ar-size': px + 'px', '--ar-lh': Math.round(px * 1.5) + 'px' };
}
function setVars(el, vars) { Object.keys(vars).forEach(k => el.style.setProperty(k, vars[k])); }

// Page colors: one color per page (v1.44: White, Pink, Sky, Yellow, Green). Older saved colors not in this list show as white.
// Soft tints so the black text stays easy to read. They show on screen and in the PDF / printout.
// The ids 'red' and 'blue' are kept (now shown as Pink and Sky) so scripts saved before v1.44 still open with their colors.
const PAGE_COLORS = {
  white: '#ffffff', red: '#fadcdc', blue: '#dceef7', yellow: '#fbf5cc', green: '#dcf1d8'
};
const PAGE_COLOR_IDS = Object.keys(PAGE_COLORS);
const pageColorOf = n => PAGE_COLORS[state.pageColors[n]] || '#ffffff';

/* ===================== LANGUAGE ===================== */
/** v1.48: Arabic number agreement (Dr. Alardawi's rule, 12 Dec 2026). The number always comes first, in the digits 0–9,
    so in Arabic it stands on the right of the word: 1 كلمة، 2 كلمتان، 3–10 كلمات، 11 كلمة فأكثر.
    f = [singular, dual, plural (3–10), singular for 11–99, singular for 100+]. shown = the number as displayed (default n). */
function arCount(n, f, shown) {
  const s = shown === undefined ? String(n) : shown, r = n % 100;
  if (n === 1) return s + ' ' + f[0];
  if (n === 2) return s + ' ' + f[1];
  if (r >= 3 && r <= 10) return s + ' ' + f[2];
  if (r >= 11 && r <= 99) return s + ' ' + f[3];
  return s + ' ' + f[4];
}
const AR_N = {
  word: ['كلمة', 'كلمتان', 'كلمات', 'كلمة', 'كلمة'],
  sentence: ['جملة', 'جملتان', 'جمل', 'جملة', 'جملة'],
  minute: ['دقيقة', 'دقيقتان', 'دقائق', 'دقيقة', 'دقيقة'],
  page: ['صفحة', 'صفحتان', 'صفحات', 'صفحة', 'صفحة'],
  line: ['سطر', 'سطران', 'أسطر', 'سطراً', 'سطر'],
  speech: ['حوار', 'حواران', 'حوارات', 'حواراً', 'حوار'],
  char: ['حرف', 'حرفان', 'أحرف', 'حرفاً', 'حرف']
};
const T = {
  en: {
    appName: 'Screenplay Editor', owner: 'Dr. Merfat Alardawi', element: 'Element', new: 'New', help: 'Help', titlePh: 'Script title',
    types: { scene: 'Scene Heading', action: 'Action', character: 'Character',
             paren: 'Parenthetical', dialogue: 'Dialogue', transition: 'Transition' },
    page: (p, n) => `Page ${p} of ${n}`, minutes: n => `≈ ${n} min`,
    saved: 'Saved in this browser', saving: 'Saving…',
    confirmNew: 'Start a new, empty script? The current script will be replaced.',
    hintEnter: 'Enter', hintTab: 'Tab', newLine: 'new',
    close: 'Close',
    open: 'Open…', save: 'Save', pdf: 'Save as PDF', export: 'Export', word: 'Word', arFontCourier: 'Courier New (typewriter)',
    fmtTxt: 'Plain text', fmtTxtNote: 'Simple reading copy', fmtFountainNote: 'For other screenwriting apps', fmtMdNote: 'For notes and development documents',
    tipWord: 'Save a Microsoft Word copy (.docx)',
    pdfTitle: 'Save as PDF', pdfGo: 'Continue', pdfHide: 'Don’t show these steps again',
    pdfSteps: `<ol>
      <li>Click <b>Continue</b>. The print window opens.</li>
      <li>Where it says <b>Destination</b> or <b>Printer</b>, choose <b>Save as PDF</b>.<br>
          <small>On a Mac (Safari): click the <b>PDF</b> button at the bottom, then <b>Save as PDF</b>.</small></li>
      <li>Click <b>Save</b> and choose where to keep the file.</li>
    </ol>`,
    tipOpen: 'Open a script file (.screenplay, .fountain or .txt) from your computer',
    tipSave: 'Save this script as a file on your computer (.screenplay)',
    tipPdf: 'Export a PDF: in the print window choose “Save as PDF”',
    tipEnFont: 'English scripts use the standard screenplay font: Courier 12 pt', tipArFont: 'Font for Arabic text (also Arabic lines in English scripts)', tipArSize: 'Size of Arabic text (12 pt to start)',
    tipExport: 'Export as plain text, Fountain or Markdown',
    confirmOpen: 'Open this file? The script on screen will be replaced. (Click Cancel and Save first if you want to keep it.)',
    badFile: 'Sorry, this file could not be opened.',
    previewWarn: '⚠ You are viewing the editor inside a preview window, which blocks Save, PDF and Text. Download this file to your computer and double-click it to open it in your web browser.',
    copy: y => `© ${y} Dr. Merfat Alardawi. All Rights Reserved.`,
    siteHome: 'https://www.alardawi.com/',
    backArrow: '←', backTeaching: 'Teaching', backTitle: 'Back to Teaching', backPath: '/pages/profile-en/teaching-en.html',
    guideLink: 'Full user guide', guideTip: 'Opens the illustrated student guide in a new tab', guidePdf: 'Download PDF', guidePdfTip: 'Opens the student guide as a PDF in a new tab (to save or print it)',
    ownerTitle: 'Associate Professor of Drama and Film Studies', ownerTitleShort: 'Assoc. Prof. of Drama and Film Studies', ownerFaculty: 'Faculty of Communication and Media',
    ownerUni: 'King Abdulaziz University, Jeddah', visitors: 'Site Visitors', explore: 'Explore', profiles: 'Contact and Profiles', newTab: '(opens in a new tab)',
    siteLinks: [['Home', '/'], ['Biography', '/pages/profile-en/profile-en.html'],
                ['Publications', '/pages/profile-en/publication-en.html'], ['Academic Activities', '/pages/profile-en/conferences-en.html'],
                ['Teaching', '/pages/profile-en/teaching-en.html'], ['Research Tools', '/pages/profile-en/research-tools-en.html'],
                ['Criticism Theories', '/pages/profile-en/criticism-cards-en.html'],
                ['Training', '/pages/profile-en/training-en.html'], ['Download CV (PDF)', '/assets/cv/Dr-Merfat-Alardawi-CV-en.pdf']],
    pageColor: 'Page color', tipPageColor: 'Color of the page you are typing on (also in the PDF)',
    pageColors: { white: 'White', red: 'Pink', blue: 'Sky', yellow: 'Yellow', green: 'Green' },
    pageColorLabel: (n, c) => `Page ${n}: ${c}`,
    cancel: 'Cancel',
    panel: 'Scenes', tipPanel: 'Show or hide the side panel: scenes, characters and search (Ctrl+F / Cmd+F)',
    scenesHd: 'Scenes', charsHd: 'Characters', findPh: 'Search the script', prev: 'Previous', next: 'Next',
    findCount: (i, n) => n ? `${i} of ${n}` : 'none', noScenes: 'No scene headings yet.', noChars: 'No characters yet.',
    drafts: n => n ? `Drafts (${n})` : 'Drafts', tipDrafts: 'Save a named draft of this script, and view, compare or restore earlier drafts',
    draftsTitle: 'Drafts',
    draftsIntro: 'A draft is a saved copy of the script as it is now. The page always shows your current version. Drafts are kept inside the .screenplay file (click Save) and in this browser. They are never printed or exported.',
    draftNameLbl: 'Draft name', draftSave: 'Save draft', draftToTitle: 'Also put this name and today’s date in the title page’s draft box',
    draftsListHd: 'Saved drafts', noDrafts: 'No drafts yet. Name the first one above and click Save draft.',
    view: 'View', restore: 'Restore', compare: 'Compare', del: 'Delete', current: 'Current version',
    compareLbl: 'Compare', compareGo: 'Show differences',
    needName: 'Please type a name for the draft.',
    confirmRestore: n => `Replace the current version with the draft “${n}”?\n\nYour current version will first be saved as a draft, so nothing is lost.`,
    beforeRestore: n => `Before restoring “${n}”`,
    confirmDelete: n => `Delete the draft “${n}”? This cannot be undone.`,
    viewSub: (d, lines) => `Saved ${d} · ${lines} lines · read only`,
    cmpSub: (a, d) => `<span class="vw-legend"><span class="add">${a} added</span><span class="del">${d} deleted</span></span>`,
    cmpSame: 'No differences: the two versions are the same.',
    cmpTitle: (a, b) => `${a} → ${b}`,
    storageFull: 'Not saved in this browser (storage full). Use Save.',
    paperA4: 'A4', paperLetter: 'US Letter', tipPaper: 'Paper size (screen, PDF and Word)',
    sceneNums: 'Scene numbers', tipSceneNums: 'Number the scenes in both margins (for production drafts). Off for spec scripts.',
    contd: "CONT'D", tipContd: "Add (CONT'D) when the same character speaks again in a scene after an action line",
    hintEsc: 'toolbar',
    pdfPaper: p => `<p><small>Paper: <b>${p}</b>. In Safari, check that <b>Paper Size</b> in the print window is also ${p}.</small></p>`,
    safariPaper: p => `<p class="pdf-warn"><b>${p} in Safari:</b> Safari always uses the paper set in its print window
      (it remembers the last one), not the one chosen here, so check it each time:</p>
      <ol>
      <li>Click <b>Continue</b>. The print window opens.</li>
      <li>If you see a <b>Show Details</b> button at the bottom, click it.</li>
      <li>Next to <b>Paper Size</b>, choose <b>${p}</b>. The preview should now show the full page.</li>
      <li>Click the <b>PDF</b> button at the bottom, then <b>Save as PDF</b>.</li>
    </ol>`,
    titlePage: 'Title page', tipTitlePage: 'Show or hide the title page (it is printed and exported only when shown)',
    tpCaption: 'Title page: not numbered and not counted in the page total. Empty boxes are left out.',
    creditDefault: 'Written by', tpTitlePh: 'Script title', tpCreditPh: 'Written by', tpAuthorPh: 'Writer’s name',
    tpBasedPh: 'Based on… (optional)', tpContactPh: 'Contact details (optional): name, email, phone',
    tpDraftPh: 'Draft and date (optional)',
    untitled: '(empty scene heading)', pageShort: p => `p. ${p}`, speeches: n => n === 1 ? '1 line' : `${n} lines`
  },
  ar: {
    appName: 'محرر السيناريو', owner: 'د. مرفت العرضاوي', element: 'العنصر', new: 'جديد', help: 'مساعدة', titlePh: 'عنوان النص',
    types: { scene: 'عنوان المشهد', action: 'وصف الحدث', character: 'الشخصية',
             paren: 'ملاحظة أداء', dialogue: 'الحوار', transition: 'الانتقال' },
    page: (p, n) => `صفحة ${p} من ${n}`, minutes: n => `≈ ${arCount(n, AR_N.minute)}`,
    saved: 'محفوظ في هذا المتصفح', saving: 'جارٍ الحفظ…',
    confirmNew: 'هل تريد بدء نص جديد فارغ؟ سيُستبدل النص الحالي.',
    hintEnter: 'Enter', hintTab: 'Tab', newLine: 'سطر جديد:',
    close: 'إغلاق',
    open: 'فتح…', save: 'حفظ', pdf: 'حفظ PDF', export: 'تصدير', word: 'Word', arFontCourier: 'Courier New (آلة كاتبة)',
    fmtTxt: 'نص عادي', fmtTxtNote: 'للقراءة والطباعة البسيطة', fmtFountainNote: 'لبرامج كتابة السيناريو الأخرى', fmtMdNote: 'للملاحظات ووثائق التطوير',
    tipWord: 'حفظ نسخة Microsoft Word (.docx)',
    pdfTitle: 'حفظ PDF', pdfGo: 'متابعة', pdfHide: 'لا تعرض هذه الخطوات مرة أخرى',
    pdfSteps: `<ol>
      <li>اضغط <b>متابعة</b>، فتُفتح نافذة الطباعة.</li>
      <li>عند <b>الوجهة</b> أو <b>الطابعة</b> اختر <b>حفظ بتنسيق PDF</b>&rlm; (<bdi>Save as PDF</bdi>)&rlm;.<br>
          <small>على الماك (سفاري): اضغط زر <b>PDF</b> في الأسفل، ثم <b>حفظ بتنسيق PDF</b>.</small></li>
      <li>اضغط <b>حفظ</b> واختر مكان الملف.</li>
    </ol>`,
    tipOpen: 'فتح ملف نص (.screenplay أو .fountain أو .txt) من جهازك',
    tipSave: 'حفظ النص كملف على جهازك (.screenplay)',
    tipPdf: 'تصدير PDF: في نافذة الطباعة اختر «حفظ بتنسيق PDF»',
    tipEnFont: 'النصوص الإنجليزية تستخدم خط السيناريو المعتمد: Courier بحجم 12 نقطة', tipArFont: 'خط النص العربي (وكذلك الأسطر العربية في النصوص الإنجليزية)', tipArSize: 'حجم النص العربي (12 نقطة للبداية)',
    tipExport: 'تصدير كنص عادي أو Fountain أو Markdown',
    confirmOpen: 'فتح هذا الملف؟ سيُستبدل النص المعروض. (اضغط إلغاء ثم حفظ إن أردت الاحتفاظ به.)',
    badFile: 'عذراً، تعذّر فتح هذا الملف.',
    previewWarn: '⚠ المحرر مفتوح داخل نافذة معاينة تمنع الحفظ وتصدير PDF والنص. نزّل هذا الملف إلى جهازك ثم انقر عليه مرتين ليفتح في المتصفح.',
    copy: y => `© ${y} د. مرفت العرضاوي. جميع الحقوق محفوظة.`,
    siteHome: 'https://www.alardawi.com/ar/',
    backArrow: '→', backTeaching: 'الخبرة التدريسية', backTitle: 'العودة إلى الخبرة التدريسية', backPath: '/pages/profile-ar/teaching-ar.html',
    guideLink: 'دليل المستخدم كاملاً', guideTip: 'يفتح دليل الطلاب المصوّر في تبويب جديد', guidePdf: 'تحميل PDF', guidePdfTip: 'يفتح دليل الطلاب بصيغة PDF في تبويب جديد (للحفظ أو الطباعة)',
    ownerTitle: 'أستاذ مشارك في الدراما ودراسات الأفلام', ownerTitleShort: '', ownerFaculty: 'كلية الاتصال والإعلام',
    ownerUni: 'جامعة الملك عبدالعزيز، جدة', visitors: 'زوار الموقع', explore: 'تصفّح الموقع', profiles: 'التواصل والحسابات', newTab: '(يُفتح في نافذة جديدة)',
    siteLinks: [['الرئيسية', '/ar/'], ['السيرة الذاتية', '/pages/profile-ar/profile-ar.html'],
                ['النشر العلمي', '/pages/profile-ar/publication-ar.html'], ['الأنشطة الأكاديمية', '/pages/profile-ar/conferences-ar.html'],
                ['الخبرة التدريسية', '/pages/profile-ar/teaching-ar.html'], ['أدوات البحث العلمي', '/pages/profile-ar/research-tools-ar.html'],
                ['نظريات النقد', '/pages/profile-ar/criticism-cards-ar.html'],
                ['التدريب', '/pages/profile-ar/training-ar.html'], ['تحميل السيرة الذاتية (PDF)', '/assets/cv/Dr-Merfat-Alardawi-CV-ar.pdf']],
    pageColor: 'لون الصفحة', tipPageColor: 'لون الصفحة التي تكتب فيها (يظهر أيضاً في PDF)',
    pageColors: { white: 'أبيض', red: 'وردي', blue: 'سماوي', yellow: 'أصفر', green: 'أخضر' },
    pageColorLabel: (n, c) => `صفحة ${n}: ${c}`,
    cancel: 'إلغاء',
    panel: 'المشاهد', tipPanel: 'إظهار أو إخفاء اللوحة الجانبية: المشاهد والشخصيات والبحث (Ctrl+F / Cmd+F)',
    scenesHd: 'المشاهد', charsHd: 'الشخصيات', findPh: 'ابحث في النص', prev: 'السابق', next: 'التالي',
    findCount: (i, n) => n ? `${i} من ${n}` : 'لا نتائج', noScenes: 'لا توجد عناوين مشاهد بعد.', noChars: 'لا توجد شخصيات بعد.',
    drafts: n => n ? `المسودات (${n})` : 'المسودات', tipDrafts: 'حفظ مسودة باسم لهذا النص، وعرض المسودات السابقة أو مقارنتها أو استعادتها',
    draftsTitle: 'المسودات',
    draftsIntro: 'المسودة نسخة محفوظة من النص كما هو الآن. الصفحة تعرض دائماً نسختك الحالية. تُحفظ المسودات داخل ملف .screenplay (اضغط حفظ) وفي هذا المتصفح، ولا تُطبع ولا تُصدَّر أبداً.',
    draftNameLbl: 'اسم المسودة', draftSave: 'حفظ المسودة', draftToTitle: 'ضع هذا الاسم وتاريخ اليوم أيضاً في خانة المسودة في صفحة العنوان',
    draftsListHd: 'المسودات المحفوظة', noDrafts: 'لا توجد مسودات بعد. اكتب اسم المسودة الأولى في الأعلى واضغط حفظ المسودة.',
    view: 'عرض', restore: 'استعادة', compare: 'مقارنة', del: 'حذف', current: 'النسخة الحالية',
    compareLbl: 'قارن', compareGo: 'إظهار الفروق',
    needName: 'اكتب اسماً للمسودة من فضلك.',
    confirmRestore: n => `هل تريد استبدال النسخة الحالية بالمسودة «${n}»؟\n\nستُحفظ نسختك الحالية أولاً كمسودة، فلا يضيع شيء.`,
    beforeRestore: n => `قبل استعادة «${n}»`,
    confirmDelete: n => `حذف المسودة «${n}»؟ لا يمكن التراجع عن ذلك.`,
    viewSub: (d, lines) => `حُفظت ${d} · ${arCount(lines, AR_N.line)} · للقراءة فقط`,
    cmpSub: (a, d) => `<span class="vw-legend"><span class="add">أُضيف ${a}</span><span class="del">حُذف ${d}</span></span>`,
    cmpSame: 'لا توجد فروق: النسختان متطابقتان.',
    cmpTitle: (a, b) => `${a} ← ${b}`,
    storageFull: 'لم يُحفظ في المتصفح (المساحة ممتلئة). استخدم حفظ.',
    paperA4: 'A4', paperLetter: 'Letter أمريكي', tipPaper: 'حجم الورق (الشاشة وPDF وWord)',
    sceneNums: 'أرقام المشاهد', tipSceneNums: 'ترقيم المشاهد في الهامشين (لنسخ الإنتاج). يُلغى في نسخ العرض.',
    contd: 'متابعة', tipContd: 'إضافة (متابعة) حين تعود الشخصية نفسها للكلام في المشهد بعد سطر وصف',
    hintEsc: 'شريط الأدوات',
    pdfPaper: p => `<p><small>الورق: <b>${p}</b>. في سفاري تأكد أن <b>حجم الورق</b> في نافذة الطباعة هو ${p} أيضاً.</small></p>`,
    safariPaper: p => `<p class="pdf-warn"><b>ورق ${p} في سفاري:</b> يستخدم سفاري دائماً حجم الورق المحدد في نافذة الطباعة
      (ويتذكر آخر اختيار)، لا المختار هنا، لذا تحقق منه في كل مرة:</p>
      <ol>
      <li>اضغط <b>متابعة</b>، فتُفتح نافذة الطباعة.</li>
      <li>إن ظهر زر <b>إظهار التفاصيل</b>&rlm; (<bdi>Show Details</bdi>) في الأسفل فاضغطه.</li>
      <li>بجانب <b>حجم الورق</b>&rlm; (<bdi>Paper Size</bdi>) اختر <b><bdi>${p}</bdi></b>. يجب أن تظهر الصفحة كاملة في المعاينة.</li>
      <li>اضغط زر <b>PDF</b> في الأسفل، ثم <b>حفظ بتنسيق PDF</b>.</li>
    </ol>`,
    titlePage: 'صفحة العنوان', tipTitlePage: 'إظهار أو إخفاء صفحة العنوان (تُطبع وتُصدَّر فقط عند إظهارها)',
    tpCaption: 'صفحة العنوان: لا تُرقَّم ولا تُحسب ضمن عدد الصفحات. الخانات الفارغة لا تظهر.',
    creditDefault: 'تأليف', tpTitlePh: 'عنوان النص', tpCreditPh: 'تأليف', tpAuthorPh: 'اسم الكاتب',
    tpBasedPh: 'مقتبس عن… (اختياري)', tpContactPh: 'معلومات التواصل (اختياري): الاسم، البريد، الهاتف',
    tpDraftPh: 'المسودة والتاريخ (اختياري)',
    untitled: '(عنوان مشهد فارغ)', pageShort: p => `ص ${p}`, speeches: n => arCount(n, AR_N.speech)
  }
};

const HELP = {
  en: `<h2>How to use the editor</h2>
  <p>Just type. The editor formats each line for you. The bar at the bottom always shows which element you are in and what the keys will do next.</p>
  <table>
   <tr><td><kbd>Enter</kbd></td><td>Starts the next line with the usual next element: Scene Heading → Action, Character → Dialogue, Dialogue → Action, Transition → Scene Heading.</td></tr>
   <tr><td><kbd>Tab</kbd></td><td>Changes the current line: Action → Character → Transition → Scene Heading → Action. In Dialogue, Tab switches to Parenthetical. At the end of a Character or Dialogue line, Tab adds a Parenthetical below.</td></tr>
   <tr><td><kbd>Shift</kbd>+<kbd>Tab</kbd></td><td>Changes the line in the other direction.</td></tr>
   <tr><td><kbd>Alt</kbd>+<kbd>1</kbd>…<kbd>6</kbd></td><td>Scene Heading, Action, Character, Parenthetical, Dialogue, Transition. You can also use the Element menu.</td></tr>
   <tr><td><kbd>Ctrl</kbd>+<kbd>Z</kbd></td><td>Undo (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> to redo). On a Mac use <kbd>Cmd</kbd>.</td></tr>
   <tr><td><kbd>Esc</kbd> or <kbd>Alt</kbd>+<kbd>0</kbd></td><td>(On a Mac, <kbd>Option</kbd>+<kbd>0</kbd>; use it in full screen, where Esc leaves full screen.) Leaves the script (or the title page) and moves to the toolbar's Element menu; then <kbd>Tab</kbd> and <kbd>Shift</kbd>+<kbd>Tab</kbd> move through the buttons. <kbd>Esc</kbd> (or <kbd>Alt</kbd>+<kbd>0</kbd>) in the toolbar takes you back to where you were writing. In Safari, <kbd>Tab</kbd> reaches only menus and text boxes unless you hold <kbd>Option</kbd> (<kbd>Option</kbd>+<kbd>Tab</kbd>) or turn on Safari › Settings › Advanced › “Press Tab to highlight each item on a webpage”.</td></tr>
  </table>
  <p>Shortcuts: an Action line that starts with INT. or EXT. becomes a Scene Heading when you press Enter, and one that ends with “TO:” becomes a Transition. Typing “(” on an empty Dialogue line makes a Parenthetical.</p>
  <h2>Saving and exporting</h2>
  <table>
   <tr><td><b>Save</b></td><td>Downloads your script as a <i>.screenplay</i> file (usually into Downloads). Keep it, email it, or move it to another computer.</td></tr>
   <tr><td><b>Open…</b></td><td>Opens a <i>.screenplay</i> file you saved before. It can also open a <i>.fountain</i> script from another screenwriting app, or a plain <i>.txt</i> script and guess each element.</td></tr>
   <tr><td><b>Save as PDF</b></td><td>Shows the steps, then opens the print window. Choose <b>Save as PDF</b> as the printer (or a real printer to print on paper). Page colors are kept.</td></tr>
   <tr><td><b>Word</b></td><td>Downloads a Microsoft Word file (.docx) with the screenplay layout, ready to open in Word. Page colors are not included in Word.</td></tr>
   <tr><td><b>Export</b></td><td><b>Plain text</b> (.txt): a copy laid out with spaces.<br><b>Fountain</b> (.fountain): plain-text screenplay format that other screenwriting apps (such as Highland, Fade In or WriterSolo) can open. Arabic scene headings, names and transitions carry Fountain’s marks (. @ &gt;) so other apps read them correctly; most of those apps lay pages out left to right.<br><b>Markdown</b> (.md): a readable copy for notes and development documents; not a paginated script.</td></tr>
  </table>
  <p>Between saves, your work is also kept automatically in this browser on this computer.</p>
  <h2>Fonts</h2>
  <p>English script text uses Courier at 12 pt (or Courier New; the app carries Courier Prime for computers that have neither). For Arabic, choose <b>Noto Naskh Arabic</b>, <b>Amiri</b> or <b>Courier New (typewriter)</b> and a size from 12 to 16 pt in the toolbar; the choice is saved with the script and used in the PDF and Word files. Courier New gives every Arabic letter the same width, like a typewriter, so the letters look spaced out; choose Noto Naskh Arabic or Amiri for normal Arabic spacing. All fonts are stored with the app, so it works without internet. A Word file cannot carry fonts: on another computer, install the fonts from the app’s <i>fonts</i> folder for the same look.</p>
  <h2>Drafts</h2>
  <p>Click <b>Drafts</b> to save a named copy of the script as it is now (for example First Draft, Second Draft, Polish, Final Draft, then the production colours: Blue, Pink, Yellow and Green Revisions). The next usual name is suggested, but you can type any name. The page always shows your current version. In the Drafts window you can <b>View</b> an old draft without changing your work, <b>Compare</b> it with the current version or with another draft (added lines in green, deleted lines in red), <b>Restore</b> it (your current version is saved as a draft first) or <b>Delete</b> it. Drafts are kept inside the .screenplay file when you click Save, and in this browser; they are never printed or exported.</p>
  <h2>Paper, scene numbers and CONT'D</h2>
  <p>Use the <b>A4 / US Letter</b> menu in the toolbar to choose the paper. The pages on screen, the page count, the PDF and the Word file all follow it. In Safari, also choose the same <b>Paper Size</b> in the print window. Click <b>Scene numbers</b> to number every scene heading in both margins, as in production drafts; leave it off for spec scripts. Numbers update by themselves when you add, delete or move scenes. Click <b>CONT'D</b> to turn on or off the automatic <b>(CONT'D)</b> after a character's name when the same character speaks again in a scene after an action line (an Arabic name gets <b>(متابعة)</b>). It is on for new scripts and appears in the PDF and all exports. These settings are saved with the script.</p>
  <h2>Title page</h2>
  <p>The title page sits above page 1. Click on it and type the title, the writer’s name and, if you like, “Based on…”, contact details (bottom left) and the draft and date (bottom right). The title is the same as the title box in the toolbar. The title page is not numbered and does not count in the page total. It is included in the PDF, Word and Text exports; click <b>Title page</b> in the toolbar to hide it and leave it out.</p>
  <h2>Scenes panel</h2>
  <p>Click <b>Scenes</b> in the toolbar (or press <kbd>Ctrl</kbd>+<kbd>F</kbd>, on a Mac <kbd>Cmd</kbd>+<kbd>F</kbd>) to open the side panel. It lists every scene heading with its page, and every character with how many lines they speak. Click a scene to jump to it. Click a character to jump to their next line; click again for the one after. Type in the search box to find words: <kbd>Enter</kbd> goes to the next match, <kbd>Shift</kbd>+<kbd>Enter</kbd> to the previous one, and <kbd>Esc</kbd> takes you back to the script. The panel never changes your script and is not printed.</p>
  <h2>Page colors</h2>
  <p>Click anywhere on a page, then pick a color from the <b>Page</b> menu in the toolbar. Only that page changes color. The colors are pink, sky, yellow and green (soft tints, shown as small squares in the menu), and they also appear in the PDF. Choose White to remove a color. Note: the color belongs to the page number, so if text moves to another page the color stays with the page.</p>`,
  ar: `<h2>طريقة الاستخدام</h2>
  <p>اكتب فقط، والمحرر ينسّق كل سطر. يوضح الشريط السفلي العنصر الحالي وما ستفعله المفاتيح.</p>
  <table>
   <tr><td><kbd>Enter</kbd></td><td>يبدأ السطر التالي بالعنصر المعتاد: عنوان المشهد ← وصف الحدث، الشخصية ← الحوار، الحوار ← وصف الحدث، الانتقال ← عنوان المشهد.</td></tr>
   <tr><td><kbd>Tab</kbd></td><td>يغيّر نوع السطر الحالي: وصف الحدث ← الشخصية ← الانتقال ← عنوان المشهد ← وصف الحدث. في الحوار ينقل إلى ملاحظة الأداء. وفي نهاية سطر الشخصية أو الحوار يضيف ملاحظة أداء تحته.</td></tr>
   <tr><td><kbd>Shift</kbd>+<kbd>Tab</kbd></td><td>يغيّر السطر في الاتجاه المعاكس.</td></tr>
   <tr><td><kbd>Alt</kbd>+<kbd>1</kbd>…<kbd>6</kbd></td><td>عنوان المشهد، وصف الحدث، الشخصية، ملاحظة أداء، الحوار، الانتقال. ويمكن أيضاً استخدام قائمة العنصر.</td></tr>
   <tr><td><kbd>Ctrl</kbd>+<kbd>Z</kbd></td><td>تراجع (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> للإعادة). على الماك استخدم <kbd>Cmd</kbd>.</td></tr>
   <tr><td><kbd>Esc</kbd> أو <kbd>Alt</kbd>+<kbd>0</kbd></td><td>(على الماك <kbd>Option</kbd>+<kbd>0</kbd>، واستخدمه في وضع ملء الشاشة حيث يُخرج Esc من ملء الشاشة.) يخرج من النص (أو صفحة العنوان) إلى قائمة العنصر في شريط الأدوات، ثم تنقلك <kbd>Tab</kbd> و<kbd>Shift</kbd>+<kbd>Tab</kbd> بين الأزرار. و<kbd>Esc</kbd> (أو <kbd>Alt</kbd>+<kbd>0</kbd>) في شريط الأدوات يعيدك إلى مكان الكتابة. في سفاري تصل <kbd>Tab</kbd> إلى القوائم ومربعات النص فقط، إلا إذا ضغطت <kbd>Option</kbd>+<kbd>Tab</kbd> أو فعّلت من سفاري › الإعدادات › متقدم خيار «اضغط Tab لتمييز كل عنصر في صفحة الويب».</td></tr>
  </table>
  <p>اختصارات: سطر وصف يبدأ بـ «داخلي» أو «خارجي» يتحول إلى عنوان مشهد عند الضغط على Enter، وسطر ينتهي بنقطتين مثل «قطع إلى:» يتحول إلى انتقال. كتابة «(» في سطر حوار فارغ تجعله ملاحظة أداء.</p>
  <h2>الحفظ والتصدير</h2>
  <table>
   <tr><td><b>حفظ</b></td><td>ينزّل النص كملف <i>.screenplay</i> (عادة في مجلد التنزيلات). يمكنك الاحتفاظ به أو إرساله أو نقله إلى جهاز آخر.</td></tr>
   <tr><td><b>فتح…</b></td><td>يفتح ملف <i>.screenplay</i> حفظته سابقاً، ويمكنه أيضاً فتح نص <i>.fountain</i> من برنامج سيناريو آخر، أو نص عادي <i>.txt</i> وتخمين العناصر.</td></tr>
   <tr><td><b>حفظ PDF</b></td><td>يعرض الخطوات ثم يفتح نافذة الطباعة. اختر <b>حفظ بتنسيق PDF</b> بدلاً من الطابعة (أو طابعة حقيقية للطباعة على الورق). تبقى ألوان الصفحات.</td></tr>
   <tr><td><b>Word</b></td><td>ينزّل ملف Microsoft Word ‏(.docx) بتنسيق السيناريو، جاهزاً للفتح في Word. ألوان الصفحات لا تُنقل إلى Word.</td></tr>
   <tr><td><b>تصدير</b></td><td><b>نص عادي</b> ‏(.txt): نسخة منسّقة بالمسافات.<br><b>Fountain</b> ‏(.fountain): صيغة نصية للسيناريو تفتحها برامج كتابة السيناريو الأخرى (مثل Highland وFade In وWriterSolo). تحمل عناوين المشاهد والأسماء والانتقالات العربية علامات Fountain ‏(. @ &gt;) لتقرأها البرامج الأخرى بشكل صحيح، ومعظم هذه البرامج يعرض الصفحات من اليسار إلى اليمين.<br><b>Markdown</b> ‏(.md): نسخة مقروءة للملاحظات ووثائق التطوير، وليست نصاً مقسّماً إلى صفحات.</td></tr>
  </table>
  <p>بين مرات الحفظ، يُحفظ عملك تلقائياً أيضاً في هذا المتصفح على هذا الجهاز.</p>
  <h2>الخطوط</h2>
  <p>النص الإنجليزي بخط Courier بحجم 12 نقطة (أو Courier New، ويحمل التطبيق خط Courier Prime للأجهزة التي لا تملك أياً منهما). للنص العربي اختر من شريط الأدوات <b>Noto Naskh Arabic</b> أو <b>Amiri</b> أو <b>Courier New (آلة كاتبة)</b> وحجماً من 12 إلى 16 نقطة؛ يُحفظ الاختيار مع النص ويُستخدم في ملفات PDF وWord. خط Courier New يعطي كل حرف عربي العرض نفسه مثل الآلة الكاتبة، فتبدو الحروف متباعدة؛ اختر Noto Naskh Arabic أو Amiri لتباعد عربي طبيعي. كل الخطوط محفوظة مع التطبيق، فيعمل دون إنترنت. ملف Word لا يحمل الخطوط معه: على جهاز آخر ثبّت الخطوط من مجلد <i>fonts</i> في التطبيق للحصول على الشكل نفسه.</p>
  <h2>المسودات</h2>
  <p>اضغط <b>المسودات</b> لحفظ نسخة باسم من النص كما هو الآن (مثل المسودة الأولى، المسودة الثانية، تنقيح، المسودة النهائية، ثم ألوان الإنتاج: تعديلات زرقاء ووردية وصفراء وخضراء). يُقترح الاسم المعتاد التالي، ويمكنك كتابة أي اسم. الصفحة تعرض دائماً نسختك الحالية. في نافذة المسودات يمكنك <b>عرض</b> مسودة قديمة دون تغيير عملك، أو <b>مقارنتها</b> بالنسخة الحالية أو بمسودة أخرى (الأسطر المضافة بالأخضر والمحذوفة بالأحمر)، أو <b>استعادتها</b> (تُحفظ نسختك الحالية كمسودة أولاً)، أو <b>حذفها</b>. تُحفظ المسودات داخل ملف .screenplay عند الضغط على حفظ، وفي هذا المتصفح، ولا تُطبع ولا تُصدَّر.</p>
  <h2>الورق وأرقام المشاهد والمتابعة</h2>
  <p>اختر حجم الورق من قائمة <b>A4 / Letter</b> في شريط الأدوات، وتتبعه الصفحات على الشاشة وعددها وملف PDF وملف Word. في سفاري اختر أيضاً <b>حجم الورق</b> نفسه في نافذة الطباعة. اضغط <b>أرقام المشاهد</b> لترقيم كل عنوان مشهد في الهامشين كما في نسخ الإنتاج، واتركه مُلغى في نسخ العرض. تتحدث الأرقام تلقائياً عند إضافة المشاهد أو حذفها أو نقلها. اضغط <b>متابعة</b> لتشغيل أو إيقاف الإضافة التلقائية لـ <b>(متابعة)</b> بعد اسم الشخصية حين تعود للكلام في المشهد نفسه بعد سطر وصف (والاسم الإنجليزي يأخذ <b>(CONT'D)</b>). تكون مفعّلة في النصوص الجديدة وتظهر في PDF وكل ملفات التصدير. تُحفظ هذه الإعدادات مع النص.</p>
  <h2>صفحة العنوان</h2>
  <p>صفحة العنوان فوق الصفحة الأولى. انقر عليها واكتب العنوان واسم الكاتب، وإن أردت «مقتبس عن…» ومعلومات التواصل (أسفل اليمين) والمسودة والتاريخ (أسفل اليسار). العنوان هو نفسه الموجود في خانة العنوان في شريط الأدوات. صفحة العنوان لا تُرقَّم ولا تُحسب ضمن عدد الصفحات، وتُضاف إلى ملفات PDF وWord والنص. اضغط <b>صفحة العنوان</b> في شريط الأدوات لإخفائها وعدم تصديرها.</p>
  <h2>لوحة المشاهد</h2>
  <p>اضغط <b>المشاهد</b> في شريط الأدوات (أو <kbd>Ctrl</kbd>+<kbd>F</kbd>، وعلى الماك <kbd>Cmd</kbd>+<kbd>F</kbd>) لفتح اللوحة الجانبية. تعرض كل عناوين المشاهد مع رقم الصفحة، وكل الشخصيات مع عدد حواراتها. انقر على مشهد للانتقال إليه، وانقر على شخصية للانتقال إلى حوارها التالي، وانقر مرة أخرى للحوار الذي بعده. اكتب في مربع البحث للعثور على كلمة: <kbd>Enter</kbd> للنتيجة التالية، و<kbd>Shift</kbd>+<kbd>Enter</kbd> للسابقة، و<kbd>Esc</kbd> للعودة إلى النص. اللوحة لا تغيّر النص ولا تُطبع.</p>
  <h2>ألوان الصفحات</h2>
  <p>انقر في أي مكان داخل الصفحة، ثم اختر لوناً من قائمة <b>الصفحة</b> في شريط الأدوات. يتغير لون تلك الصفحة فقط. الألوان هي: وردي، سماوي، أصفر، أخضر (درجات فاتحة تظهر كمربعات صغيرة في القائمة)، وتظهر أيضاً في ملف PDF. اختر «أبيض» لإزالة اللون. ملاحظة: اللون مرتبط برقم الصفحة، فإذا انتقل النص إلى صفحة أخرى يبقى اللون مع الصفحة.</p>`
};

const SAMPLE = {
  en: [
    ['scene', 'INT. UNIVERSITY STUDIO – NIGHT'],
    ['action', 'Empty seats. A single projector hums.\nSARA (20s) sits alone, notebook open.'],
    ['character', 'SARA'],
    ['paren', '(to herself)'],
    ['dialogue', 'One more scene. Just one.'],
    ['action', 'The projector flickers and dies.'],
    ['transition', 'CUT TO:']
  ],
  ar: [
    ['scene', 'داخلي. استوديو الجامعة – ليل'],
    ['action', 'مقاعد فارغة. جهاز عرض وحيد يطنّ.'],
    ['character', 'سارة'],
    ['paren', '(لنفسها)'],
    ['dialogue', 'مشهد واحد بس. واحد وبس.'],
    ['transition', 'قطع إلى:']
  ]
};

/* ===================== DOCUMENT ===================== */
const ed = document.getElementById('editor');
const paper = document.getElementById('paper');
const state = { lang: 'en', arFont: 'couriernew', arSize: 12, title: '', pageColors: {}, titlePage: null, paper: 'a4', sceneNumbers: false, contd: true, drafts: [],
                structure: null,     // v1.47: Structure view data (beat assignments), see STRUCTURE VIEW
                planning: null };    // v1.48: logline and synopsis, see PLANNING VIEW
const tx = () => T[state.lang];

function blocks() { return Array.from(ed.children); }
function typeOf(el) { return (el && el.dataset.type) || 'action'; }
function getText(el) {
  // innerText would add line breaks for <br>; we only keep real typed text
  return el.textContent.replace(/\u200b/g, '');
}
function setText(el, text) {
  el.textContent = text;
  if (!text) el.appendChild(document.createElement('br'));   // keeps an empty line clickable
  applyDir(el, text);
}
function setType(el, type) {
  if (type === 'scene' && !el.dataset.sid) el.dataset.sid = newSid();   // v1.47: every scene heading has a hidden, lasting id
  el.className = 'b ' + type;
  el.dataset.type = type;
  el.dataset.ph = tx().types[type];
  applyDir(el, getText(el));
}
/** Direction of a line from its first letter: 'rtl' for Arabic, 'ltr' for Latin, '' when it has no letters yet. */
const RTL_CHAR = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const STRONG_CHAR = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
function textDir(text) {
  const m = STRONG_CHAR.exec(text || '');
  return m ? (RTL_CHAR.test(m[0]) ? 'rtl' : 'ltr') : '';
}
/** An Arabic line in an English script (or the other way round) gets its own font and direction.
    Works for script lines, title page boxes and printed copies (lang = the script's language). */
function applyDir(el, text, lang) {
  const scriptDir = (lang || state.lang) === 'ar' ? 'rtl' : 'ltr';
  const d = textDir(text);
  const other = d && d !== scriptDir;
  el.classList.toggle('ar-line', !!other && d === 'rtl');
  el.classList.toggle('en-line', !!other && d === 'ltr');
  if (other) el.dir = d; else el.removeAttribute('dir');
}
/** v1.47: a new hidden scene id (never shown or printed; used by the Structure view to remember beat assignments). */
function newSid() { return 's' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 7); }
const okSid = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id) ? id : '';
function makeBlock(type, text, sid) {
  const d = document.createElement('div');
  if (okSid(sid)) d.dataset.sid = sid;
  setType(d, type);
  setText(d, text || '');
  return d;
}

/** The whole script as plain data. Future features (save to file, export, navigator) build on this. */
function getDoc() {
  return {
    format: 'screenplay-editor', version: 1,
    lang: state.lang, arFont: state.arFont, arSize: state.arSize, title: state.title, pageColors: state.pageColors,
    titlePage: Object.assign({}, state.titlePage),
    paper: state.paper, sceneNumbers: state.sceneNumbers, contd: state.contd,
    drafts: state.drafts,          // saved drafts travel with the script (never exported)
    structure: svDocData(),        // v1.47: beat assignments for the Structure view (never exported)
    planning: pvDocData(),         // v1.48: logline, synopsis and their ticks for the Planning view (never exported)
    blocks: docBlocks()
  };
}
/** The script lines as data. Scene headings also carry their hidden id (v1.47), so Undo, drafts and files keep it. */
function docBlocks() {
  return blocks().map(b => {
    const o = { type: typeOf(b), text: getText(b) };
    if (o.type === 'scene' && b.dataset.sid) o.id = b.dataset.sid;
    return o;
  });
}
/** Replace the editor contents with a script object from getDoc(). */
function loadDoc(doc) {
  state.lang = doc.lang === 'ar' ? 'ar' : 'en';
  state.arFont = AR_FONTS[doc.arFont] ? doc.arFont : 'naskh';
  state.arSize = AR_SIZES.includes(+doc.arSize) ? +doc.arSize : 12;
  state.title = doc.title || '';
  state.titlePage = readTitlePage(doc.titlePage, state.lang);
  state.paper = PAPER[doc.paper] ? doc.paper : 'a4';
  state.sceneNumbers = doc.sceneNumbers === true;
  state.contd = doc.contd !== false;
  state.drafts = readDrafts(doc.drafts);
  applyPaper();
  state.pageColors = {};
  Object.entries(doc.pageColors || {}).forEach(([n, c]) => { if (PAGE_COLORS[c] && c !== 'white') state.pageColors[n] = c; });
  ed.innerHTML = '';
  const list = (doc.blocks && doc.blocks.length) ? doc.blocks : [{ type: 'scene', text: '' }];
  list.forEach(b => ed.appendChild(makeBlock(TYPES.includes(b.type) ? b.type : 'action', b.text, b.id)));
  state.structure = readStructure(doc.structure);
  svReset();
  state.planning = readPlanning(doc.planning);   // v1.48: older files open with an empty planning part
  applyLanguage();
  undoReset();
  refresh();
}

/** Repair the editor after the browser edits it (e.g. deleting across lines). */
function normalize() {
  let dirty = false;
  const pos = getCaretPos();
  Array.from(ed.childNodes).forEach(n => {
    if (n.nodeType === 3) {                       // loose text → its own Action line
      if (n.textContent.trim()) ed.replaceChild(makeBlock('action', n.textContent), n); else n.remove();
      dirty = true; return;
    }
    if (n.nodeType !== 1) { n.remove(); dirty = true; return; }
    if (n.tagName !== 'DIV' || !n.dataset.type) {
      const guess = TYPES.find(t => n.classList && n.classList.contains(t)) || 'action';
      ed.replaceChild(makeBlock(guess, n.textContent), n); dirty = true; return;
    }
    const kids = Array.from(n.childNodes);
    const onlyText = kids.every(k => k.nodeType === 3);
    const text = getText(n);
    if (!onlyText && !(kids.length === 1 && kids[0].nodeName === 'BR' && !text)) {
      setText(n, text); dirty = true;            // strip stray formatting the browser added
    } else if (!kids.length) {
      setText(n, ''); dirty = true;
    }
    if (n.getAttribute('style')) { n.removeAttribute('style'); }
  });
  if (!ed.children.length) { ed.appendChild(makeBlock('scene', '')); dirty = true; }
  if (dirty && pos) setCaretPos(pos);
}

/* ===================== CARET ===================== */
function currentBlock() {
  const s = getSelection();
  if (!s.rangeCount) return null;
  let n = s.anchorNode;
  if (n === ed) return ed.children[Math.min(s.anchorOffset, ed.children.length - 1)] || null;
  while (n && n.parentNode !== ed) n = n.parentNode;
  return n && n.parentNode === ed ? n : null;
}
function caretOffset(el) {
  const s = getSelection();
  if (!s.rangeCount) return 0;
  const r = s.getRangeAt(0);
  const pre = document.createRange();
  pre.selectNodeContents(el);
  try { pre.setEnd(r.startContainer, r.startOffset); } catch { return 0; }
  return pre.toString().length;
}
function setCaret(el, off) {
  const s = getSelection();
  const r = document.createRange();
  let rem = off;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    if (rem <= n.length) { r.setStart(n, rem); r.collapse(true); s.removeAllRanges(); s.addRange(r); return; }
    rem -= n.length;
  }
  r.setStart(el, 0);
  if (getText(el)) { r.selectNodeContents(el); r.collapse(false); }
  else r.collapse(true);
  s.removeAllRanges(); s.addRange(r);
}
function isCollapsed() { const s = getSelection(); return !s.rangeCount || s.isCollapsed; }
function getCaretPos() {
  const b = currentBlock();
  if (!b) return null;
  return { i: blocks().indexOf(b), o: caretOffset(b) };
}
function setCaretPos(p) {
  const bs = blocks();
  const b = bs[Math.max(0, Math.min(p.i, bs.length - 1))];
  if (b) setCaret(b, Math.min(p.o, getText(b).length));
}
function reveal(el) {
  const r = el.getBoundingClientRect();
  if (r.top < 70 || r.bottom > innerHeight - 50) el.scrollIntoView({ block: 'nearest' });
}

/* ===================== EDITING ===================== */
function detectType(text) {
  const t = text.trim();
  if (SCENE_RE.test(t)) return 'scene';
  if (TRANS_RE.test(t)) return 'transition';
  return null;
}

function changeType(type, b) {
  b = b || currentBlock();
  if (!b) return;
  snapshotNow();
  let text = getText(b);
  let off = caretOffset(b);
  if (typeOf(b) === 'paren' && type !== 'paren' && text.trim() === '()') { text = ''; off = 0; }
  setType(b, type);
  if (type === 'paren' && !text.trim()) { text = '()'; off = 1; }
  setText(b, text);
  setCaret(b, Math.min(off, text.length));
  changed(true);
}

function handleEnter() {
  snapshotNow();
  if (!isCollapsed()) { const m = svSelSpan(); document.execCommand('delete'); svAfterDelete(m); normalize(); }
  const b = currentBlock();
  if (!b) return;
  let t = typeOf(b);
  const text = getText(b);
  let off = caretOffset(b);

  if (t === 'action') {                                  // INT./EXT. → Scene Heading, "CUT TO:" → Transition
    const d = detectType(text);
    if (d) { setType(b, d); t = d; }
  }
  if (t === 'paren' && text.slice(off).trim() === ')') off = text.length;

  if (!text.trim() && t !== 'action') {                  // Enter on an empty element → turn it into Action
    setType(b, 'action'); setText(b, ''); setCaret(b, 0); changed(true); return;
  }
  if (off === 0 && text.length) {                        // Enter at the start → push the line down
    b.before(makeBlock(t, ''));
    setCaret(b, 0); reveal(b); changed(true); return;
  }
  const before = text.slice(0, off), after = text.slice(off);
  setText(b, before);
  const nb = makeBlock(ENTER_NEXT[t], after);
  b.after(nb);
  setCaret(nb, 0);
  reveal(nb);
  changed(true);
}

function handleTab(shift) {
  const b = currentBlock();
  if (!b) return;
  const t = typeOf(b), text = getText(b), off = caretOffset(b);
  if (!shift && text.trim() && off >= text.length && (t === 'character' || t === 'dialogue')) {
    snapshotNow();                                        // add a Parenthetical under the line
    const nb = makeBlock('paren', '()');
    b.after(nb); setCaret(nb, 1); reveal(nb); changed(true); return;
  }
  changeType(shift ? SHIFT_TAB[t] : TAB_NEXT[t], b);
}

function handleBackspace() {
  if (!isCollapsed()) return false;
  const b = currentBlock();
  if (!b) return false;
  const off = caretOffset(b), text = getText(b), prev = b.previousElementSibling;
  if (typeOf(b) === 'paren' && text === '()' && off === 1) {   // empty parenthetical → back to dialogue
    changeType('dialogue', b); return true;
  }
  if (off !== 0) return false;
  snapshotNow();
  if (!prev) {
    if (typeOf(b) !== 'action' && !text) { changeType('action', b); return true; }
    return true;
  }
  const pt = getText(prev);
  setText(prev, pt + text);
  b.remove();
  setCaret(prev, pt.length);
  changed(true);
  return true;
}

function handleDelete() {
  if (!isCollapsed()) return false;
  const b = currentBlock();
  if (!b) return false;
  const text = getText(b), next = b.nextElementSibling;
  if (caretOffset(b) < text.length || !next) return false;
  snapshotNow();
  setText(b, text + getText(next));
  next.remove();
  setCaret(b, text.length);
  changed(true);
  return true;
}

ed.addEventListener('keydown', e => {
  if (e.isComposing) return;
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (mod && !e.altKey && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && !e.altKey && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && !e.altKey && ['b', 'i', 'u'].includes(k)) { e.preventDefault(); return; }  // plain text only for now
  if (e.altKey && !mod && /^Digit[1-6]$/.test(e.code)) {
    e.preventDefault(); changeType(TYPES[+e.code.slice(5) - 1]); return;
  }
  if (isToolbarKey(e)) { e.preventDefault(); toToolbar(); return; }
  if (e.key === 'Enter') { e.preventDefault(); handleEnter(); return; }
  if (e.key === 'Tab') { e.preventDefault(); handleTab(e.shiftKey); return; }
  if (e.key === 'Backspace') { if (handleBackspace()) e.preventDefault(); return; }
  if (e.key === 'Delete') { if (handleDelete()) e.preventDefault(); }
});

ed.addEventListener('beforeinput', e => {
  if (e.inputType === 'historyUndo') { e.preventDefault(); undo(); }
  else if (e.inputType === 'historyRedo') { e.preventDefault(); redo(); }
  else if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); handleEnter(); }
  else if (e.inputType.startsWith('format')) e.preventDefault();
});

ed.addEventListener('input', () => {
  normalize();
  const b = currentBlock();
  if (b) applyDir(b, getText(b));
  if (b && typeOf(b) === 'dialogue' && getText(b) === '(') {   // "(" on an empty dialogue line → Parenthetical
    setType(b, 'paren'); setText(b, '()'); setCaret(b, 1);
  }
  changed(false);
});

/* ===================== PASTE ===================== */
function isCaps(t) { return t === t.toUpperCase() && /[A-Z]/.test(t); }

/** Guess the element of each pasted line, the way a screenplay is usually laid out. */
function classifyLines(lines) {
  const out = [];
  let prev = null;          // element of the previous line, null after a blank line
  let parenOpen = false;    // inside a parenthetical that wraps onto several lines
  lines.forEach((raw, i) => {
    const t = raw.trim();
    if (!t) { prev = null; parenOpen = false; return; }
    const lead = raw.length - raw.trimStart().length;    // spaces before the text (from a .txt export)
    const nextBlank = !(lines[i + 1] || '').trim();
    let type = detectType(t);
    if (!type && parenOpen) type = 'paren';
    if (!type) {
      if (/^\(/.test(t) && prev && ['character', 'dialogue', 'paren'].includes(prev)) type = 'paren';
      else if (prev && ['character', 'paren', 'dialogue'].includes(prev)) type = 'dialogue';
      else if (!prev && lead >= 35 && /:$/.test(t)) type = 'transition';
      else if (!prev && !nextBlank && ((lead >= 18 && lead < 35) || (isCaps(t) && t.length < 40))) type = 'character';
      else type = 'action';
    }
    parenOpen = type === 'paren' && !/\)$/.test(t);
    const last = out[out.length - 1];
    if (type === prev && last && (type === 'action' || type === 'dialogue' || (type === 'paren' && !/\)$/.test(last.text)))) {
      last.text += ' ' + t;                                 // a wrapped line continues the same element
    } else out.push({ type, text: t });
    prev = type;
  });
  return out;
}

ed.addEventListener('paste', e => {
  e.preventDefault();
  const text = (e.clipboardData.getData('text/plain') || '').replace(/\r\n?/g, '\n');
  if (!text) return;
  snapshotNow();
  if (!isCollapsed()) { const m = svSelSpan(); document.execCommand('delete'); svAfterDelete(m); normalize(); }
  const b = currentBlock();
  if (!b) return;
  const cur = getText(b), off = caretOffset(b);
  const head = cur.slice(0, off), tail = cur.slice(off);
  if (!text.includes('\n')) {
    setText(b, head + text + tail); setCaret(b, head.length + text.length); changed(true); return;
  }
  const items = classifyLines(text.split('\n'));
  if (!items.length) return;
  const first = items.shift();
  if (!head.trim()) setType(b, first.type);
  setText(b, head + first.text);
  let last = b;
  items.forEach(it => { const nb = makeBlock(it.type, it.text); last.after(nb); last = nb; });
  const endLen = getText(last).length;
  setText(last, getText(last) + tail);
  setCaret(last, endLen);
  reveal(last);
  changed(true);
});

/* ===================== UNDO ===================== */
const hist = { stack: [], idx: -1, timer: null };
function snapshotNow() {
  clearTimeout(hist.timer); hist.timer = null;
  const json = JSON.stringify(docBlocks());
  const caret = getCaretPos();
  const top = hist.stack[hist.idx];
  if (top && top.json === json) { top.caret = caret; return; }
  hist.stack.splice(hist.idx + 1);
  hist.stack.push({ json, caret });
  if (hist.stack.length > 300) hist.stack.shift();
  hist.idx = hist.stack.length - 1;
}
function snapshotSoon() { clearTimeout(hist.timer); hist.timer = setTimeout(snapshotNow, 500); }
function undoReset() { hist.stack = []; hist.idx = -1; snapshotNow(); }
function restore(entry) {
  ed.innerHTML = '';
  JSON.parse(entry.json).forEach(b => ed.appendChild(makeBlock(b.type, b.text, b.id)));
  if (entry.caret) setCaretPos(entry.caret);
  changed(false, true);
}
function undo() { if (hist.timer) snapshotNow(); if (hist.idx > 0) restore(hist.stack[--hist.idx]); }
function redo() { if (hist.idx < hist.stack.length - 1) restore(hist.stack[++hist.idx]); }

/* ===================== PAGINATION ===================== */
let pageOfBlock = [];
let pageCount = 1;
// v1.47: where each line starts, in pages from the top of page 1 (e.g. 2.5 = halfway down page 3), and the script's length
let posOfBlock = [], scriptLen = 0;

/** Work out where each page ends and push lines onto the next page. */
function paginate() {
  const lh = parseFloat(getComputedStyle(ed).lineHeight) || 16;
  const bs = blocks();
  const hs = bs.map(b => b.offsetHeight);
  const ts = bs.map(typeOf);
  const space = t => NO_SPACE_BEFORE[t] ? 0 : lh;
  const breaks = new Array(bs.length).fill(0);
  pageOfBlock = new Array(bs.length);
  posOfBlock = new Array(bs.length);
  let y = 0, page = 1;
  for (let i = 0; i < bs.length; i++) {
    const sp = y === 0 ? 0 : space(ts[i]);
    let need = sp + hs[i];
    // keep a Scene Heading, Character or Parenthetical together with what follows it
    if ((ts[i] === 'scene' || ts[i] === 'character' || ts[i] === 'paren') && i + 1 < bs.length) {
      need += space(ts[i + 1]) + Math.min(hs[i + 1], 2 * lh);
    }
    if (y > 0 && y + need > PAGE.body) {
      breaks[i] = (PAGE.body - y) + PAGE.bottom + PAGE.gap + PAGE.top;
      page++; y = hs[i];
      posOfBlock[i] = page - 1;
    } else {
      posOfBlock[i] = page - 1 + (y + sp) / PAGE.body;
      y += sp + hs[i];
    }
    while (y > PAGE.body) { y -= PAGE.body; page++; }   // a single very long paragraph
    pageOfBlock[i] = page;
  }
  bs.forEach((b, i) => {
    const want = breaks[i] ? breaks[i] + 'px' : '';
    if (b.style.marginTop !== want) b.style.marginTop = want;
  });
  pageCount = page;
  scriptLen = Math.max(page - 1 + y / PAGE.body, 0);
  drawSheets(page);
}

function drawSheets(n) {
  const holder = document.getElementById('sheets');
  while (holder.children.length < n) {
    const s = document.createElement('div');
    s.className = 'sheet';
    s.innerHTML = '<span class="pnum"></span>';
    holder.appendChild(s);
  }
  while (holder.children.length > n) holder.lastChild.remove();
  Array.from(holder.children).forEach((s, i) => {
    s.style.top = (i * (PAGE.height + PAGE.gap)) + 'px';
    s.firstChild.textContent = i === 0 ? '' : (i + 1) + '.';    // page 1 carries no number
    s.style.backgroundColor = pageColorOf(i + 1);
  });
  ed.style.minHeight = (n * (PAGE.height + PAGE.gap) - PAGE.gap) + 'px';
}

/* ===================== STORAGE ===================== */
const STORE_KEY = 'screenplay-editor.current';
let saveTimer = null;
function saveSoon() {
  document.getElementById('savedInfo').textContent = tx().saving;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 700);
}
function saveNow() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(getDoc()));
    document.getElementById('savedInfo').textContent = tx().saved;
  } catch {
    document.getElementById('savedInfo').textContent = tx().storageFull;
  }
}
function loadSaved() {
  try { const s = localStorage.getItem(STORE_KEY); return s ? JSON.parse(s) : null; }
  catch { return null; }
}

/* ===================== INTERFACE ===================== */
const elSelect = document.getElementById('elSelect');
const titleInput = document.getElementById('title');
// v1.44: the Page color menu is a small custom menu (like Export) so each color shows as a square in its exact tint, Safari included
const pageColorBtn = document.getElementById('pageColor'), pageColorMenu = document.getElementById('pageColorMenu');
function currentPage() {
  const b = currentBlock() || (lastPos && blocks()[lastPos.i]);
  const i = b ? blocks().indexOf(b) : 0;
  return pageOfBlock[i] || 1;
}
let pageColorKey = '';
function fillPageColors() {
  if (!pageColorMenu.hidden) return;         // menu open: leave it alone while the person picks
  const L = tx(), n = currentPage(), cur = state.pageColors[n] || 'white';
  const key = state.lang + n + cur;
  if (key === pageColorKey) return;          // nothing changed: don't rebuild the menu
  pageColorKey = key;
  const sw = id => `<span class="swatch" style="background:${PAGE_COLORS[id]}" aria-hidden="true"></span>`;
  pageColorBtn.innerHTML = `${sw(cur)}<span>${L.pageColorLabel(n, L.pageColors[cur])}</span> ▾`;
  pageColorMenu.innerHTML = PAGE_COLOR_IDS.map(id =>
    `<button type="button" role="menuitemradio" aria-checked="${id === cur}" data-color="${id}">${sw(id)}<span>${L.pageColors[id]}</span></button>`).join('');
}
let layoutQueued = false;

/** Call after every edit. structural=true records an undo step right away. */
function changed(structural, fromHistory) {
  if (!fromHistory) structural ? snapshotNow() : snapshotSoon();
  refresh();
  saveSoon();
}
function refresh() {
  if (layoutQueued) return;
  layoutQueued = true;
  requestAnimationFrame(() => { layoutQueued = false; markEmpty(); numberScenes(); markContd(); paginate(); updateCurrent(); updatePanel(); svSync(); });
}
function markEmpty() {
  blocks().forEach(b => b.classList.toggle('is-empty', !getText(b)));
}
function updateCurrent() {
  const b = currentBlock();
  blocks().forEach(x => x.classList.toggle('is-current', x === b));
  const t = typeOf(b || ed.lastElementChild);
  elSelect.value = t;
  const L = tx();
  const i = b ? blocks().indexOf(b) : 0;
  document.getElementById('pageInfo').textContent =
    L.page(pageOfBlock[i] || 1, pageCount) + ' · ' + L.minutes(pageCount);
  fillPageColors();
  markCurrentScene();
  const text = b ? getText(b) : '';
  const tabTarget = (text.trim() && (t === 'character' || t === 'dialogue') && b && caretOffset(b) >= text.length)
    ? (state.lang === 'ar' ? '+ ' : 'add ') + L.types.paren
    : L.types[TAB_NEXT[t]];
  const enterTarget = (!text.trim() && t !== 'action') ? L.types.action : L.types[ENTER_NEXT[t]];
  document.getElementById('hint').innerHTML =
    `<b>${L.types[t]}</b> &nbsp; <kbd>Enter</kbd> → ${enterTarget} &nbsp; <kbd>Tab</kbd> → ${tabTarget} &nbsp; <kbd>Esc</kbd>/<kbd>Alt+0</kbd> → ${L.hintEsc}`;
}

function applyLanguage() {
  const L = tx(), ar = state.lang === 'ar';
  document.documentElement.lang = state.lang;
  document.documentElement.dir = ar ? 'rtl' : 'ltr';
  paper.lang = state.lang;
  paper.dir = ar ? 'rtl' : 'ltr';
  setVars(document.documentElement, arVars(state.arFont, state.arSize));
  document.getElementById('langEn').classList.toggle('on', !ar);
  document.getElementById('langAr').classList.toggle('on', ar);
  // Font and size: Arabic scripts choose them with the two menus; English scripts always use the
  // standard Courier 12 pt, so the toolbar shows fixed labels instead of the menus.
  const arFont = document.getElementById('arFont'), arSize = document.getElementById('arSize');
  const enFont = document.getElementById('enFont'), enSize = document.getElementById('enSize');
  arFont.querySelector('option[value=couriernew]').textContent = L.arFontCourier;
  arFont.value = state.arFont; arFont.title = L.tipArFont;
  arSize.value = String(state.arSize); arSize.title = L.tipArSize;
  arFont.hidden = arSize.hidden = !ar;
  enFont.hidden = enSize.hidden = ar;
  enFont.title = enSize.title = L.tipEnFont;
  document.querySelectorAll('[data-ui]').forEach(el => { el.textContent = L[el.dataset.ui]; });
  elSelect.innerHTML = TYPES.map((t, i) => `<option value="${t}">${L.types[t]} (Alt+${i + 1})</option>`).join('');
  titleInput.placeholder = L.titlePh; titleInput.setAttribute('aria-label', L.titlePh);
  [['btnOpen', 'tipOpen'], ['btnSave', 'tipSave'], ['btnPdf', 'tipPdf'], ['btnExport', 'tipExport'], ['btnWord', 'tipWord']]
    .forEach(([id, k]) => { document.getElementById(id).title = L[k]; });
  titleInput.value = state.title;
  titlePageLabels();
  document.title = state.title ? state.title + ' — ' + L.appName : L.appName;
  // header logo/name and footer links point to the English or Arabic website
  document.getElementById('brandLink').href = L.siteHome;
  // v1.49: small "Back to Teaching" link beside the logo (same tab, follows the page language)
  const backLink = document.getElementById('backLink');
  backLink.href = 'https://www.alardawi.com' + L.backPath;
  backLink.title = L.backTitle;
  document.getElementById('copyText').textContent = L.copy(new Date().getFullYear());
  document.getElementById('siteLinks').innerHTML = L.siteLinks.map(([name, path]) =>
    `<li><a href="https://www.alardawi.com${path}" target="_blank" rel="noopener">${name}<span class="sr-only"> ${L.newTab}</span></a></li>`).join('');
  // footer icons: the name stays as written in index.html; screen readers also hear that the link opens a new tab
  document.querySelectorAll('.sf-icons a[target="_blank"]').forEach(a => {
    a.dataset.name = a.dataset.name || a.getAttribute('aria-label');
    a.setAttribute('aria-label', `${a.dataset.name} ${L.newTab}`);
  });
  blocks().forEach(b => { b.dataset.ph = L.types[typeOf(b)]; applyDir(b, getText(b)); });
  // v1.50: one line at the top of Help opens the student user guide (guide/guide-en.html or guide-ar.html) in a new tab,
  // with a second link that opens the same guide as a PDF in a new tab (guide/guide-en.pdf or guide-ar.pdf);
  // the Help text itself is unchanged
  document.getElementById('helpBody').innerHTML =
    `<p class="help-guide"><a href="guide/guide-${state.lang}.html" target="_blank" rel="noopener" title="${L.guideTip}">${L.guideLink} <span aria-hidden="true">${state.lang === 'ar' ? '←' : '→'}</span></a> <a class="help-pdf" href="guide/guide-${state.lang}.pdf" target="_blank" rel="noopener" title="${L.guidePdfTip}">${L.guidePdf}</a></p>` + HELP[state.lang];
  document.getElementById('helpClose').textContent = L.close;
  pageColorBtn.title = L.tipPageColor;
  pageColorMenu.setAttribute('aria-label', L.pageColor);
  document.getElementById('pdfTitle').textContent = L.pdfTitle;
  document.getElementById('pdfGo').textContent = L.pdfGo;
  document.getElementById('pdfCancel').textContent = L.cancel;
  document.getElementById('pdfHideLbl').textContent = L.pdfHide;
  pageColorKey = '';
  panelLabels();
  pageSetupLabels();
  draftLabels();
  aiLabels();
  svLabels();
  pvLabels();
  if (inPreview()) showPreviewWarn();
}

function setLanguage(lang) {
  if (state.lang === lang) return;
  state.lang = lang;
  // "Written by" follows the language while it is still the default wording
  if (state.titlePage && state.titlePage.credit === T[lang === 'ar' ? 'en' : 'ar'].creditDefault) state.titlePage.credit = T[lang].creditDefault;
  applyLanguage();
  // if the page still holds only the untouched example, swap it for the example in the new language
  const cur = JSON.stringify(getDoc().blocks.map(b => [b.type, b.text]));
  const other = lang === 'ar' ? 'en' : 'ar';
  if (cur === JSON.stringify(SAMPLE[other])) {
    ed.innerHTML = '';
    SAMPLE[lang].forEach(([t, x]) => ed.appendChild(makeBlock(t, x)));
    undoReset();
  }
  refresh(); saveSoon();
  document.fonts && document.fonts.ready.then(refresh);
}

elSelect.addEventListener('change', () => {
  const target = (lastPos && blocks()[lastPos.i]) || ed.lastElementChild;
  ed.focus();
  if (lastPos) setCaretPos(lastPos);
  changeType(elSelect.value, currentBlock() || target);
});
document.getElementById('langEn').onclick = () => setLanguage('en');
document.getElementById('langAr').onclick = () => setLanguage('ar');
document.getElementById('arFont').onchange = e => { state.arFont = e.target.value; applyLanguage(); refresh(); saveSoon(); };
document.getElementById('arSize').onchange = e => { state.arSize = +e.target.value; applyLanguage(); refresh(); saveSoon(); };
titleInput.addEventListener('input', () => {
  state.title = titleInput.value;
  document.getElementById('tpTitle').value = state.title;
  applyDir(document.getElementById('tpTitle'), state.title);
  document.title = state.title ? state.title + ' — ' + tx().appName : tx().appName;
  saveSoon();
});
// Page color menu: click or Enter opens it; arrow keys move, Enter picks, Esc closes (same as the Export menu)
let pageColorFor = 1;                       // the page the menu was opened for
function setPageColorMenu(open, focusCur) {
  if (open) { pageColorKey = ''; fillPageColors(); pageColorFor = currentPage(); }
  pageColorMenu.hidden = !open;
  pageColorBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open && focusCur) (pageColorMenu.querySelector('[aria-checked=true]') || pageColorMenu.querySelector('button')).focus();
}
pageColorBtn.onmousedown = e => e.preventDefault();   // keep the cursor in the script, so we know which page it is on
pageColorBtn.onclick = () => setPageColorMenu(pageColorMenu.hidden, true);
pageColorMenu.addEventListener('mousedown', e => e.preventDefault());
pageColorMenu.addEventListener('click', e => {
  const item = e.target.closest('[data-color]');
  if (!item) return;
  const n = pageColorFor, c = item.dataset.color;
  if (c === 'white') delete state.pageColors[n]; else state.pageColors[n] = c;
  setPageColorMenu(false);
  drawSheets(pageCount); pageColorKey = ''; fillPageColors(); saveSoon();
  ed.focus(); if (lastPos) setCaretPos(lastPos);
});
pageColorMenu.addEventListener('keydown', e => {
  const items = [...pageColorMenu.querySelectorAll('button')], k = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(k + 1) % items.length].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); items[(k - 1 + items.length) % items.length].focus(); }
  else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
  else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setPageColorMenu(false); pageColorBtn.focus(); }
  else if (e.key === 'Tab') setPageColorMenu(false);
});
document.addEventListener('mousedown', e => { if (!pageColorMenu.hidden && !e.target.closest('#pageColorWrap')) setPageColorMenu(false); });

document.getElementById('btnNew').onclick = () => {
  if (!confirm(tx().confirmNew)) return;
  loadDoc({ lang: state.lang, arFont: state.arFont, arSize: state.arSize, title: '', blocks: [{ type: 'scene', text: '' }] });
  ed.focus(); setCaret(ed.firstElementChild, 0); saveNow();
};
/* Back to top: same animation as alardawi.com (js/script.js initScrollToTop: 500 ms steps,
   with the site's "scroll-behavior: smooth" on <html>). The smooth setting is switched on only
   while this button scrolls, so jumps inside the script (scenes, search) stay instant. */
document.getElementById('toTop').onclick = e => {
  e.preventDefault();
  const root = document.documentElement;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) root.style.scrollBehavior = 'smooth';
  const start = window.scrollY, duration = 500;
  let startTime = null;
  const step = ts => {
    if (!startTime) startTime = ts;
    const p = Math.min((ts - startTime) / duration, 1);
    window.scrollTo(0, start - start * p);
    if (p < 1) requestAnimationFrame(step);
    else setTimeout(() => { root.style.scrollBehavior = ''; }, 800);   // let the last smooth step finish
  };
  requestAnimationFrame(step);
};
const helpDlg = document.getElementById('helpDlg');
// Help always opens at the beginning. showModal() puts the keyboard focus on the first button,
// which is the Close button at the very bottom, so the browser would scroll down to it. Instead the
// focus goes to the window itself without scrolling, and the scroll position is set back to the top
// (again one frame later, because Safari sometimes scrolls after opening).
helpDlg.tabIndex = -1;
document.getElementById('btnHelp').onclick = () => {
  helpDlg.showModal();
  helpDlg.focus({ preventScroll: true });
  helpDlg.scrollTop = 0;
  requestAnimationFrame(() => { helpDlg.scrollTop = 0; });
};
document.getElementById('helpClose').onclick = () => helpDlg.close();
// v1.50: a click anywhere outside the Help window (on the dark backdrop) also closes it
helpDlg.addEventListener('click', e => {
  if (e.target !== helpDlg) return;
  const r = helpDlg.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) helpDlg.close();
});

let lastPos = null;
document.addEventListener('selectionchange', () => {
  if (!ed.contains(getSelection().anchorNode)) return;
  lastPos = getCaretPos();
  updateCurrent();
});
window.addEventListener('beforeunload', () => { if (saveTimer) saveNow(); });



/* ===================== PAGE SETUP ===================== */
// Paper size (A4 or US Letter) and scene numbers on/off. Both are saved with the script.
const paperSel = document.getElementById('paperSel');
const btnSceneNums = document.getElementById('btnSceneNums');
const btnContd = document.getElementById('btnContd');
const pageSizeStyle = document.createElement('style');      // @page size for printing (A4 or letter)
document.head.appendChild(pageSizeStyle);

/** Apply the paper size to the pages on screen, the page breaks and the print layout. */
function applyPaper() {
  const P = PAPER[state.paper], root = document.documentElement.style;
  root.setProperty('--page-w', P.w + 'px');
  root.setProperty('--page-h', P.h + 'px');
  root.setProperty('--outer', P.outer + 'px');
  root.setProperty('--print-w', P.printW);
  root.setProperty('--print-h', P.printH);
  root.setProperty('--safari-h', P.safari + 'px');
  PAGE.height = P.h;
  PAGE.body = PAGE.height - PAGE.top - PAGE.bottom;
  pageSizeStyle.textContent = `@media print { @page { size: ${P.css}; margin: 0; } }`;
  paperSel.value = state.paper;
}
/** Number the scene headings 1, 2, 3… (empty headings are skipped), or remove the numbers. */
function numberScenes() {
  let n = 0;
  blocks().forEach(b => {
    if (typeOf(b) === 'scene' && state.sceneNumbers && getText(b).trim()) {
      const num = String(++n);
      if (b.dataset.num !== num) b.dataset.num = num;
    } else if (b.dataset.num) delete b.dataset.num;
  });
}
function pageSetupLabels() {
  const L = tx();
  paperSel.innerHTML = `<option value="a4">${L.paperA4}</option><option value="letter">${L.paperLetter}</option>`;
  paperSel.value = state.paper;
  paperSel.title = L.tipPaper;
  btnSceneNums.textContent = L.sceneNums;
  btnSceneNums.title = L.tipSceneNums;
  btnSceneNums.classList.toggle('on', state.sceneNumbers);
  btnSceneNums.setAttribute('aria-pressed', state.sceneNumbers ? 'true' : 'false');
  btnContd.textContent = L.contd;
  btnContd.title = L.tipContd;
  btnContd.classList.toggle('on', state.contd);
  btnContd.setAttribute('aria-pressed', state.contd ? 'true' : 'false');
}
paperSel.onchange = () => {
  state.paper = PAPER[paperSel.value] ? paperSel.value : 'a4';
  applyPaper(); refresh(); saveSoon();
};
btnSceneNums.onclick = () => {
  state.sceneNumbers = !state.sceneNumbers;
  pageSetupLabels(); refresh(); saveSoon();
};
btnContd.onclick = () => {
  state.contd = !state.contd;
  pageSetupLabels(); refresh(); saveSoon();
};

/* CONT'D: when the same character speaks again in the same scene with only action in between,
   "(CONT'D)" — or "(متابعة)" for an Arabic name — follows the name. It is added automatically
   (data-contd + CSS on screen and in the PDF; added to the text in Word, Text, Fountain, Markdown),
   never typed, so it updates itself. A scene heading or transition starts afresh. */
const CONTD = { en: " (CONT'D)", ar: ' (متابعة)' };
const CONTD_TYPED = /\(\s*(CONT['’]?D|CONT\.|CONTINUED|CONTINUING|متابعة|يتابع|مستمر)\s*\)/i;
function speakerKey(name) {
  return name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
}
/** For each block in list ({type, text}), the CONT'D text to add after it ('' for none). */
function contdMarks(list, on) {
  const out = list.map(() => '');
  if (!on) return out;
  let last = null;
  list.forEach((b, i) => {
    const t = (b.text || '').trim();
    if (!t) return;
    if (b.type === 'scene' || b.type === 'transition') { last = null; return; }
    if (b.type !== 'character') return;
    const key = speakerKey(t);
    if (key && key === last && !CONTD_TYPED.test(t)) out[i] = /[\u0600-\u06FF]/.test(t) ? CONTD.ar : CONTD.en;
    last = key;
  });
  return out;
}
function markContd() {
  const list = blocks();
  const marks = contdMarks(list.map(b => ({ type: typeOf(b), text: getText(b) })), state.contd);
  list.forEach((b, i) => {
    if (marks[i]) { if (b.dataset.contd !== marks[i]) b.dataset.contd = marks[i]; }
    else if (b.dataset.contd) delete b.dataset.contd;
  });
}


/* ===================== DRAFTS ===================== */
// A draft is a named copy of the whole script (text, title page, settings) with the date and time it was saved.
// Drafts live in state.drafts, so they are kept in the .screenplay file and the browser autosave, never in exports.
// The page always shows the current working version.
const DRAFT_NAMES = {
  en: ['First Draft', 'Second Draft', 'Third Draft', 'Polish', 'Final Draft',
       'White Draft (locked)', 'Blue Revisions', 'Pink Revisions', 'Yellow Revisions', 'Green Revisions'],
  ar: ['المسودة الأولى', 'المسودة الثانية', 'المسودة الثالثة', 'تنقيح', 'المسودة النهائية',
       'النسخة البيضاء (مقفلة)', 'تعديلات زرقاء', 'تعديلات وردية', 'تعديلات صفراء', 'تعديلات خضراء']
};
const draftsDlg = document.getElementById('draftsDlg');
const viewDlg = document.getElementById('viewDlg');
const draftNameIn = document.getElementById('draftName');
let viewing = null;                       // the draft open in the viewer (for its Restore button)

/** Drafts from a saved script, checked so a damaged or edited file cannot break the editor. */
function readDrafts(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(d => d && typeof d.name === 'string' && d.doc && Array.isArray(d.doc.blocks)).map((d, k) => ({
    id: String(d.id || 'd' + Date.now() + '-' + k), name: d.name, savedAt: String(d.savedAt || ''),
    doc: Object.assign({}, d.doc, {
      blocks: d.doc.blocks.filter(b => b && typeof b.text === 'string')
        .map(b => okSid(b.id) ? { type: TYPES.includes(b.type) ? b.type : 'action', text: b.text, id: b.id }
                              : { type: TYPES.includes(b.type) ? b.type : 'action', text: b.text })
    })
  }));
}
/** The current version as a draft copy (everything except the drafts themselves). */
function currentCopy() {
  if (hist.timer) snapshotNow();
  const d = JSON.parse(JSON.stringify(Object.assign({}, getDoc(), { drafts: undefined })));
  delete d.drafts;
  return d;
}
function fmtDate(iso, withTime) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const loc = state.lang === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en-GB';
  const o = { day: 'numeric', month: 'long', year: 'numeric' };
  if (withTime) { o.hour = '2-digit'; o.minute = '2-digit'; }
  return d.toLocaleString(loc, o);
}
/** The usual next draft name after the last one saved (First Draft → Second Draft → … → production colours). */
function nextDraftName() {
  const list = DRAFT_NAMES[state.lang];
  for (let k = state.drafts.length - 1; k >= 0; k--) {
    const n = state.drafts[k].name;
    const i = Math.max(DRAFT_NAMES.en.indexOf(n), DRAFT_NAMES.ar.indexOf(n));
    if (i >= 0) return i + 1 < list.length ? list[i + 1] : (state.lang === 'ar' ? 'مسودة ' : 'Draft ') + (state.drafts.length + 1);
  }
  return list[0];
}
function draftLabels() {
  const L = tx();
  const btn = document.getElementById('btnDrafts');
  btn.textContent = L.drafts(state.drafts.length);
  btn.title = L.tipDrafts;
  document.getElementById('draftNames').innerHTML = DRAFT_NAMES[state.lang].map(n => `<option value="${esc(n)}"></option>`).join('');
  draftsDlg.dir = viewDlg.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  if (draftsDlg.open) renderDraftList();
}
function renderDraftList() {
  const L = tx(), box = document.getElementById('draftList');
  const rows = state.drafts.slice().reverse();     // newest first
  box.innerHTML = rows.length ? rows.map(d =>
    `<div class="dr-row" data-id="${esc(d.id)}"><span class="dr-name" dir="auto">${esc(d.name)}<span class="dr-date">${esc(fmtDate(d.savedAt, true))}</span></span>` +
    `<button type="button" class="btn" data-act="view">${L.view}</button>` +
    `<button type="button" class="btn" data-act="compare">${L.compare}</button>` +
    `<button type="button" class="btn" data-act="restore">${L.restore}</button>` +
    `<button type="button" class="btn danger" data-act="delete">${L.del}</button></div>`).join('')
    : `<div class="dr-empty">${L.noDrafts}</div>`;
  // compare menus: every draft plus the current version
  const opts = state.drafts.map(d => `<option value="${esc(d.id)}">${esc(d.name)} · ${esc(fmtDate(d.savedAt))}</option>`).join('') +
               `<option value="current">${L.current}</option>`;
  const a = document.getElementById('cmpA'), b = document.getElementById('cmpB');
  a.innerHTML = opts; b.innerHTML = opts;
  a.value = state.drafts.length ? state.drafts[state.drafts.length - 1].id : 'current';   // latest draft…
  b.value = 'current';                                                                    // …against the current version
  document.querySelector('.dr-compare').style.display = state.drafts.length ? '' : 'none';
}
function openDrafts() {
  draftNameIn.value = nextDraftName();
  document.getElementById('draftToTitle').checked = false;
  renderDraftList();
  draftsDlg.showModal();
  draftNameIn.focus(); draftNameIn.select();
}
function saveDraft() {
  const L = tx(), name = draftNameIn.value.trim();
  if (!name) { alert(L.needName); draftNameIn.focus(); return; }
  const now = new Date();
  if (document.getElementById('draftToTitle').checked) {
    state.titlePage.draft = name + '\n' + fmtDate(now.toISOString());
    titlePageLabels();
  }
  state.drafts.push({ id: 'd' + now.getTime(), name: name, savedAt: now.toISOString(), doc: currentCopy() });
  draftLabels(); saveNow();
  renderDraftList();
  draftNameIn.value = nextDraftName();
  document.getElementById('draftToTitle').checked = false;
}
const draftById = id => state.drafts.find(d => d.id === id);

/** Show script lines in the read-only viewer, with optional diff marks. */
function showInViewer(doc, lines, title, subHtml, draft, planRows) {
  const v = document.getElementById('viewer');
  v.lang = doc.lang === 'ar' ? 'ar' : 'en';
  v.dir = doc.lang === 'ar' ? 'rtl' : 'ltr';
  setVars(v, arVars(doc.arFont, +doc.arSize));
  v.innerHTML = '';
  lines.forEach(l => {
    const d = document.createElement('div');
    d.className = 'b ' + l.type + (l.mark ? ' diff-' + l.mark : '') + (l.text ? '' : ' empty-line');
    d.textContent = l.text;
    applyDir(d, l.text, doc.lang);
    v.appendChild(d);
  });
  pvViewerPart(v, planRows);                 // v1.48: the planning part, after the script
  document.getElementById('vwTitle').textContent = title;
  document.getElementById('vwSub').innerHTML = subHtml;
  viewing = draft || null;
  document.getElementById('vwRestore').style.display = draft ? '' : 'none';
  if (!viewDlg.open) viewDlg.showModal();
  document.querySelector('.vw-scroll').scrollTop = 0;
}
function viewDraft(d) {
  const L = tx();
  const vr = pvRows(d.doc.planning);
  showInViewer(d.doc, d.doc.blocks, d.name, esc(L.viewSub(fmtDate(d.savedAt, true), d.doc.blocks.length)) + (vr.length ? ' · ' + pvJumpHtml(pvTx().planJump) : ''), d, vr);
}
/** Line-by-line differences (longest common subsequence). A changed line shows as deleted + added. */
function diffLines(a, b) {
  const key = l => l.type + '\u0000' + l.text;
  a = a.filter(l => l.text.trim()); b = b.filter(l => l.text.trim());
  let s = 0;                                       // skip the identical start and end first (fast for long scripts)
  while (s < a.length && s < b.length && key(a[s]) === key(b[s])) s++;
  let ea = a.length, eb = b.length;
  while (ea > s && eb > s && key(a[ea - 1]) === key(b[eb - 1])) { ea--; eb--; }
  const A = a.slice(s, ea), B = b.slice(s, eb), n = A.length, m = B.length, W = m + 1;
  const t = new Uint32Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    t[i * W + j] = key(A[i]) === key(B[j]) ? t[(i + 1) * W + j + 1] + 1 : Math.max(t[(i + 1) * W + j], t[i * W + j + 1]);
  const out = a.slice(0, s).map(l => ({ type: l.type, text: l.text }));
  let i = 0, j = 0, added = 0, deleted = 0;
  while (i < n || j < m) {
    if (i < n && j < m && key(A[i]) === key(B[j])) { out.push({ type: A[i].type, text: A[i].text }); i++; j++; }
    else if (i < n && (j >= m || t[(i + 1) * W + j] >= t[i * W + j + 1])) { out.push({ type: A[i].type, text: A[i].text, mark: 'del' }); i++; deleted++; }
    else { out.push({ type: B[j].type, text: B[j].text, mark: 'add' }); j++; added++; }
  }
  a.slice(ea).forEach(l => out.push({ type: l.type, text: l.text }));
  return { lines: out, added: added, deleted: deleted };
}
function compareVersions(idA, idB) {
  const L = tx();
  const get = id => id === 'current' ? { name: L.current, doc: currentCopy() } : draftById(id);
  const A = get(idA), B = get(idB);
  if (!A || !B) return;
  const r = diffLines(A.doc.blocks, B.doc.blocks);
  const pr = diffLines(pvRows(A.doc.planning), pvRows(B.doc.planning));   // v1.48: planning compared separately
  const planChanged = pr.added || pr.deleted;
  // v1.48: with planning in either version, say so for the script and the planning separately, with a jump to the Planning part
  const hasPlan = pr.lines.some(l => l.text.trim());
  const scriptPart = (r.added || r.deleted) ? (hasPlan ? esc(pvTx().scriptLbl) + ' ' : '') + L.cmpSub(r.added, r.deleted)
                   : (hasPlan ? esc(pvTx().scriptSame) : esc(L.cmpSame));
  const sub = scriptPart + (hasPlan ? ' · ' + pvJumpHtml(planChanged ? pvTx().cmpPlan : pvTx().cmpPlanSame) : '');
  showInViewer(B.doc, r.lines, L.cmpTitle(A.name, B.name), sub, null, pr.lines);
}
function restoreDraft(d) {
  const L = tx();
  if (!confirm(L.confirmRestore(d.name))) return;
  const now = new Date();
  state.drafts.push({ id: 'd' + now.getTime(), name: L.beforeRestore(d.name), savedAt: now.toISOString(), doc: currentCopy() });
  const doc = JSON.parse(JSON.stringify(d.doc));
  doc.drafts = state.drafts;
  loadDoc(doc);
  saveNow();
  if (viewDlg.open) viewDlg.close();
  if (draftsDlg.open) draftsDlg.close();
  if (document.fonts) document.fonts.ready.then(refresh);
}
function deleteDraft(d) {
  if (!confirm(tx().confirmDelete(d.name))) return;
  state.drafts = state.drafts.filter(x => x !== d);
  draftLabels(); saveNow(); renderDraftList();
}
document.getElementById('btnDrafts').onclick = openDrafts;
document.getElementById('draftSave').onclick = saveDraft;
draftNameIn.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveDraft(); } });
document.getElementById('draftList').addEventListener('click', e => {
  const btn = e.target.closest('button[data-act]');
  const row = btn && btn.closest('.dr-row');
  const d = row && draftById(row.dataset.id);
  if (!d) return;
  if (btn.dataset.act === 'view') viewDraft(d);
  else if (btn.dataset.act === 'compare') compareVersions(d.id, 'current');
  else if (btn.dataset.act === 'restore') restoreDraft(d);
  else if (btn.dataset.act === 'delete') deleteDraft(d);
});
document.getElementById('cmpGo').onclick = () => compareVersions(document.getElementById('cmpA').value, document.getElementById('cmpB').value);
document.getElementById('draftsClose').onclick = () => draftsDlg.close();
document.getElementById('vwClose').onclick = () => viewDlg.close();
document.getElementById('vwRestore').onclick = () => { if (viewing) restoreDraft(viewing); };

/* ===================== SIDE PANEL ===================== */
// Scene navigator, character list and search. Read-only: it only moves the cursor and never edits the script.
const sidePanel = document.getElementById('sidePanel');
const btnPanel = document.getElementById('btnPanel');
const findInput = document.getElementById('findInput');
const sceneListEl = document.getElementById('sceneList');
const charListEl = document.getElementById('charList');
const PANEL_KEY = 'screenplay-editor.panel';
const HAS_HIGHLIGHT = !!(window.CSS && CSS.highlights && window.Highlight);   // Safari 17.2+, Chrome 105+
let panelKey = '', scenes = [], chars = [];
const find = { query: '', hits: [], cur: -1 };

function panelOpen() { return !sidePanel.hidden; }
function setPanel(open) {
  sidePanel.hidden = !open;
  document.body.classList.toggle('panel-open', open);
  btnPanel.classList.toggle('on', open);
  btnPanel.setAttribute('aria-pressed', open ? 'true' : 'false');
  try { localStorage.setItem(PANEL_KEY, open ? '1' : ''); } catch { /* ignore */ }
  panelKey = '';
  if (open) { fitPanel(); updatePanel(); } else clearFind();
}
/** Keep the panel between the toolbar and the bottom bar (the toolbar is taller when it wraps). */
function fitPanel() {
  const root = document.documentElement.style;
  root.setProperty('--tb-h', document.querySelector('.toolbar').offsetHeight + 'px');
  root.setProperty('--hb-h', document.querySelector('.hintbar').offsetHeight + 'px');
}
function panelLabels() {
  const L = tx();
  btnPanel.title = L.tipPanel;
  findInput.placeholder = L.findPh;
  findInput.setAttribute('aria-label', L.findPh);
  document.getElementById('findPrev').setAttribute('aria-label', L.prev);
  document.getElementById('findPrev').title = L.prev;
  document.getElementById('findNext').setAttribute('aria-label', L.next);
  document.getElementById('findNext').title = L.next;
  sidePanel.setAttribute('aria-label', L.panel);
  panelKey = '';
  if (panelOpen()) { updatePanel(); showFindCount(); }
}
/** A character's name without extensions such as (V.O.) or (CONT'D), so all their lines count together. */
function charName(text) {
  return text.replace(/\s*\([^)]*\)\s*$/, '').trim().toUpperCase();
}
const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function updatePanel() {
  if (!panelOpen()) return;
  const bs = blocks(), L = tx();
  scenes = []; const byName = {};
  bs.forEach((b, i) => {
    const t = typeOf(b);
    if (t === 'scene') scenes.push({ i: i, text: getText(b).trim(), page: pageOfBlock[i] || 1, num: b.dataset.num || '' });
    else if (t === 'character') {
      const n = charName(getText(b));
      if (n) { (byName[n] = byName[n] || []).push(i); }
    }
  });
  chars = Object.keys(byName).map(n => ({ name: n, lines: byName[n] }))
    .sort((a, b) => b.lines.length - a.lines.length || a.lines[0] - b.lines[0]);
  // only rebuild the lists when something they show has changed (keeps hover and scroll steady while typing)
  const key = state.lang + JSON.stringify(scenes) + JSON.stringify(chars.map(c => [c.name, c.lines.length]));
  if (key !== panelKey) {
    panelKey = key;
    document.getElementById('sceneN').textContent = scenes.length ? '(' + scenes.length + ')' : '';
    document.getElementById('charN').textContent = chars.length ? '(' + chars.length + ')' : '';
    sceneListEl.innerHTML = scenes.length ? scenes.map((s, k) =>
      `<li><button type="button" data-k="${k}"><span class="sp-num">${state.sceneNumbers ? (s.num ? s.num + '.' : '–') : (k + 1) + '.'}</span>` +
      `<span class="sp-name" dir="auto">${esc(s.text || L.untitled)}</span>` +
      `<span class="sp-meta">${L.pageShort(s.page)}</span></button></li>`).join('')
      : `<li class="sp-empty">${L.noScenes}</li>`;
    charListEl.innerHTML = chars.length ? chars.map((c, k) =>
      `<li><button type="button" data-k="${k}"><span class="sp-name" dir="auto">${esc(c.name)}</span>` +
      `<span class="sp-meta">${L.speeches(c.lines.length)}</span></button></li>`).join('')
      : `<li class="sp-empty">${L.noChars}</li>`;
  }
  markCurrentScene();
  if (find.query) runFind(false);
}
/** Highlight the scene the cursor is in. */
function markCurrentScene() {
  if (!panelOpen() || !scenes.length) return;
  const p = lastPos || getCaretPos();
  const i = p ? p.i : -1;
  let cur = -1;
  scenes.forEach((s, k) => { if (s.i <= i) cur = k; });
  Array.from(sceneListEl.querySelectorAll('button')).forEach((btn, k) => btn.classList.toggle('on', k === cur));
}
/** Put the cursor on line i of the script and scroll it into view. */
function goToBlock(i, off) {
  const b = blocks()[i];
  if (!b) return;
  if (pvIsOpen()) pvClose(true);           // v1.48: same for the Planning view
  if (svIsOpen()) svClose(true);           // v1.47: a jump from the Structure view (or the side panel) goes back to the script
  ed.focus();
  setCaret(b, off || 0);
  b.scrollIntoView({ block: 'center' });
  lastPos = { i: i, o: off || 0 };
  updateCurrent();
}
sceneListEl.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (btn && scenes[+btn.dataset.k]) goToBlock(scenes[+btn.dataset.k].i);
});
charListEl.addEventListener('click', e => {
  const btn = e.target.closest('button');
  const c = btn && chars[+btn.dataset.k];
  if (!c) return;
  // next line of this character after the cursor; after the last one, start again from the first
  const p = lastPos || getCaretPos();
  const from = p ? p.i : -1;
  let target = c.lines.find(i => i > from);
  if (target === undefined) target = c.lines[0];
  const dlg = blocks()[target + 1];               // land on the dialogue under the name when there is one
  goToBlock(dlg && (typeOf(dlg) === 'dialogue' || typeOf(dlg) === 'paren') ? target + 1 : target);
});

/* --- search --- */
/** A DOM range over characters [start, end) of one script line. */
function textRange(el, start, end) {
  const r = document.createRange();
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n, pos = 0, done = 0;
  while ((n = w.nextNode())) {
    const len = n.length;
    if (!(done & 1) && start <= pos + len) { r.setStart(n, start - pos); done |= 1; }
    if (!(done & 2) && end <= pos + len) { r.setEnd(n, end - pos); done |= 2; break; }
    pos += len;
  }
  return done === 3 ? r : null;
}
function runFind(move) {
  const q = find.query.toLowerCase();
  const old = find.hits[find.cur];
  find.hits = [];
  if (q) {
    blocks().forEach((b, i) => {
      const t = getText(b).toLowerCase();
      let o = t.indexOf(q);
      while (o !== -1) { find.hits.push({ i: i, o: o }); o = t.indexOf(q, o + q.length); }
    });
  }
  if (!find.hits.length) find.cur = -1;
  else if (move) {
    // first match at or after the cursor
    const p = lastPos || { i: 0, o: 0 };
    const k = find.hits.findIndex(h => h.i > p.i || (h.i === p.i && h.o >= p.o));
    find.cur = k === -1 ? 0 : k;
  } else if (old) {
    const k = find.hits.findIndex(h => h.i === old.i && h.o === old.o);
    find.cur = k === -1 ? Math.min(find.cur, find.hits.length - 1) : k;
  } else find.cur = Math.min(Math.max(find.cur, 0), find.hits.length - 1);
  paintFind();
  showFindCount();
  if (move && find.cur >= 0) showHit();
}
function paintFind() {
  const bs = blocks(), len = find.query.length;
  ed.querySelectorAll('.find-hit').forEach(b => b.classList.remove('find-hit'));
  if (HAS_HIGHLIGHT) {
    const all = [], cur = [];
    find.hits.forEach((h, k) => {
      const r = bs[h.i] && textRange(bs[h.i], h.o, h.o + len);
      if (r) (k === find.cur ? cur : all).push(r);
    });
    CSS.highlights.set('find-all', new Highlight(...all));
    CSS.highlights.set('find-cur', new Highlight(...cur));
  } else if (find.cur >= 0 && bs[find.hits[find.cur].i]) {
    bs[find.hits[find.cur].i].classList.add('find-hit');
  }
}
function showFindCount() {
  document.getElementById('findCount').textContent = find.query ? tx().findCount(find.cur + 1, find.hits.length) : '';
}
function showHit() {
  const h = find.hits[find.cur], b = h && blocks()[h.i];
  if (!b) return;
  const r = textRange(b, h.o, h.o + find.query.length);
  const box = (r && r.getBoundingClientRect()) || b.getBoundingClientRect();
  if (box.top < 120 || box.bottom > innerHeight - 80) window.scrollBy(0, box.top - innerHeight / 2);
  lastPos = { i: h.i, o: h.o };
}
function stepFind(dir) {
  if (!find.hits.length) return;
  find.cur = (find.cur + dir + find.hits.length) % find.hits.length;
  paintFind(); showFindCount(); showHit();
}
function clearFind() {
  find.query = ''; find.hits = []; find.cur = -1; findInput.value = '';
  paintFind(); showFindCount();
}
findInput.addEventListener('input', () => { find.query = findInput.value; runFind(true); });
findInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); stepFind(e.shiftKey ? -1 : 1); }
  else if (e.key === 'Escape') {
    e.preventDefault();
    // back to the script, with the found words selected
    const h = find.hits[find.cur];
    ed.focus();
    if (h) {
      const r = textRange(blocks()[h.i], h.o, h.o + find.query.length);
      if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    } else if (lastPos) setCaretPos(lastPos);
  }
});
document.getElementById('findPrev').onclick = () => stepFind(-1);
document.getElementById('findNext').onclick = () => stepFind(1);
btnPanel.onclick = () => setPanel(!panelOpen());
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    if (!panelOpen()) setPanel(true);
    findInput.focus(); findInput.select();
  }
});
window.addEventListener('resize', () => { if (panelOpen()) fitPanel(); });


/* ===================== TITLE PAGE ===================== */
// Fields: title (shared with the toolbar title), credit ("Written by"), author, based on, contact, draft.
// Shown above page 1 on screen; not numbered or counted. Included in PDF, Word and Text while it is shown.
const TP_FIELDS = ['credit', 'author', 'based', 'contact', 'draft'];
const TP_INPUT = { credit: 'tpCredit', author: 'tpAuthor', based: 'tpBased', contact: 'tpContact', draft: 'tpDraft' };
const tpWrap = document.getElementById('tpWrap');
const tpSheet = document.getElementById('tpSheet');
const btnTitlePage = document.getElementById('btnTitlePage');

/** Title page data from a saved script; older scripts without one get an empty title page. */
function readTitlePage(tp, lang) {
  const out = { show: true, credit: T[lang].creditDefault, author: '', based: '', contact: '', draft: '' };
  if (tp && typeof tp === 'object') {
    if (tp.show === false) out.show = false;
    TP_FIELDS.forEach(f => { if (typeof tp[f] === 'string') out[f] = tp[f]; });
  }
  return out;
}
/** Does the title page have anything worth printing? */
function titlePageUsed(doc) {
  const tp = doc.titlePage;
  return !!(tp && tp.show !== false && ((doc.title || '').trim() || ['author', 'based', 'contact', 'draft'].some(f => (tp[f] || '').trim())));
}
function fitArea(el) {
  el.rows = 1;
  el.rows = Math.max(1, el.value.split('\n').length);
}
function titlePageLabels() {
  const L = tx(), tp = state.titlePage;
  if (!tp) return;
  tpSheet.lang = state.lang; tpSheet.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  tpWrap.hidden = !tp.show;
  btnTitlePage.classList.toggle('on', tp.show);
  btnTitlePage.setAttribute('aria-pressed', tp.show ? 'true' : 'false');
  btnTitlePage.title = L.tipTitlePage;
  const ph = { tpTitle: L.tpTitlePh, tpCredit: L.tpCreditPh, tpAuthor: L.tpAuthorPh, tpBased: L.tpBasedPh, tpContact: L.tpContactPh, tpDraft: L.tpDraftPh };
  Object.keys(ph).forEach(id => {
    const el = document.getElementById(id);
    el.placeholder = ph[id]; el.setAttribute('aria-label', ph[id]);
  });
  const tpTitle = document.getElementById('tpTitle');
  tpTitle.value = state.title;
  applyDir(tpTitle, tpTitle.value);
  TP_FIELDS.forEach(f => {
    const el = document.getElementById(TP_INPUT[f]);
    if (el.value !== tp[f]) el.value = tp[f];
    applyDir(el, el.value);
    if (el.tagName === 'TEXTAREA') fitArea(el);
  });
}
document.getElementById('tpTitle').addEventListener('input', e => {
  state.title = e.target.value;
  applyDir(e.target, e.target.value);
  titleInput.value = state.title;
  document.title = state.title ? state.title + ' — ' + tx().appName : tx().appName;
  saveSoon();
});
TP_FIELDS.forEach(f => {
  const el = document.getElementById(TP_INPUT[f]);
  el.addEventListener('input', () => {
    state.titlePage[f] = el.value;
    applyDir(el, el.value);
    if (el.tagName === 'TEXTAREA') fitArea(el);
    saveSoon();
  });
});
// Enter in a one-line box moves to the next box; at the last centred box it goes to the script
const TP_ORDER = ['tpTitle', 'tpCredit', 'tpAuthor'];
TP_ORDER.forEach((id, k) => document.getElementById(id).addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  if (id === 'tpAuthor') return;                  // several writers: one per line
  e.preventDefault();
  document.getElementById(TP_ORDER[k + 1]).focus();
}));
btnTitlePage.onclick = () => {
  state.titlePage.show = !state.titlePage.show;
  titlePageLabels(); saveSoon();
  if (state.titlePage.show) tpWrap.scrollIntoView({ block: 'start' });
};

/** The title page as one printed page (for the PDF). */
function printTitlePage(doc) {
  const tp = doc.titlePage, page = document.createElement('div');
  page.className = 'ppage tp-print';
  const p = (cls, text) => { const d = document.createElement('p'); d.className = 'tp-p ' + cls; d.textContent = text; applyDir(d, text, doc.lang); return d; };
  const center = document.createElement('div');
  center.className = 'tp-center';
  const title = (doc.title || '').trim(), author = tp.author.trim();
  if (title) center.appendChild(p('tp-title', title));
  if (author || tp.credit.trim()) {
    const c = p('', tp.credit.trim()); c.style.marginTop = title ? '2em' : '0'; center.appendChild(c);
    if (author) { const a = p('', author); a.style.marginTop = '1em'; center.appendChild(a); }
  }
  if (tp.based.trim()) { const b = p('', tp.based.trim()); b.style.marginTop = '3em'; center.appendChild(b); }
  page.appendChild(center);
  if (tp.contact.trim()) page.appendChild(p('tp-contact', tp.contact.trim()));
  if (tp.draft.trim()) page.appendChild(p('tp-draft', tp.draft.trim()));
  return page;
}

/** The title page as plain-text lines (one 55-line page, centred in 60 characters). */
function titlePageText(doc) {
  const tp = doc.titlePage, ar = doc.lang === 'ar', W = 60, lines = [];
  const center = t => wrapText(t, W).forEach(l => lines.push(' '.repeat(Math.max(0, Math.floor((W - l.length) / 2))) + l));
  const title = (doc.title || '').trim(), author = tp.author.trim();
  for (let k = 0; k < 20; k++) lines.push('');
  if (title) center(ar ? title : title.toUpperCase());
  if (author || tp.credit.trim()) {
    if (title) lines.push('');
    center(tp.credit.trim());
    if (author) { lines.push(''); author.split('\n').forEach(center); }
  }
  if (tp.based.trim()) { lines.push('', '', ''); tp.based.trim().split('\n').forEach(center); }
  const contact = tp.contact.trim() ? tp.contact.trim().split('\n') : [];
  const draft = tp.draft.trim() ? tp.draft.trim().split('\n') : [];
  const rows = Math.max(contact.length, draft.length);
  while (lines.length < 55 - rows) lines.push('');
  for (let k = 0; k < rows; k++) {
    const c = (contact[k] || '').trim(), d = (draft[k] || '').trim();
    lines.push((c + ' '.repeat(Math.max(2, W - c.length - d.length)) + d).replace(/\s+$/, ''));
  }
  lines.push('', '', '');
  return lines;
}

/** The title page as Word paragraphs, ending with a section break so the script starts on a new page at page 1. */
function titlePageDocx(doc, sect1) {
  const tp = doc.titlePage, ar = doc.lang === 'ar';
  const isRtl = text => textDir(text) ? textDir(text) === 'rtl' : ar;
  const rPr = (isTitle, rtl) => '<w:rPr>' + (isTitle ? '<w:b/><w:bCs/>' + (rtl ? '' : '<w:caps/>') : '') + (rtl ? '<w:rtl/>' : '') + '</w:rPr>';
  const runs = (text, caps) => text.split('\n').map((l, i) =>
    (i ? `<w:r>${rPr(caps, isRtl(l))}<w:br/></w:r>` : '') + (l ? `<w:r>${rPr(caps, isRtl(l))}<w:t xml:space="preserve">${xmlEsc(l)}</w:t></w:r>` : '')).join('');
  const para = (text, before, extra, caps) => `<w:p><w:pPr>${extra || ''}${isRtl(text) ? '<w:bidi/>' : ''}` +
    `<w:spacing w:before="${before}" w:after="0"/><w:jc w:val="center"/></w:pPr>${runs(text, caps)}</w:p>`;
  const out = [];
  const title = (doc.title || '').trim(), author = tp.author.trim();
  // rough line height in Word (twips) so the contact block lands near the bottom without spilling onto a second page
  const lineH = ar ? 440 : 280, nLines = t => t.split('\n').length;
  let before = 3600, used = 0;                         // about a third of the way down the page
  const add = (text, caps) => { out.push(para(text, before, '', caps)); used += before + nLines(text) * lineH; };
  if (title) { add(title, true); before = 480; }
  if (author || tp.credit.trim()) {
    add(tp.credit.trim()); before = 240;
    if (author) add(author);
    before = 720;
  }
  if (tp.based.trim()) add(tp.based.trim());
  // contact (start side) and draft (end side) side by side in a borderless two-cell table at the bottom
  const contact = tp.contact.trim(), draft = tp.draft.trim();
  if (contact || draft) {
    const rows = Math.max(contact ? nLines(contact) : 0, draft ? nLines(draft) : 0);
    const room = (PAPER[doc.paper] || PAPER.a4).twH - 2880 - used - rows * lineH - 900;
    out.push(`<w:p><w:pPr><w:spacing w:before="${Math.max(0, room)}" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>`);
    // in a right-to-left paragraph Word reads "left" as the start side (as in the script paragraphs)
    // a line in the other language keeps its side of the page: jc is flipped because bidi flips it back
    const cell = (text, jc) => {
      const flip = isRtl(text) !== ar, j = flip ? (jc === 'left' ? 'right' : 'left') : jc;
      return `<w:tc><w:tcPr><w:tcW w:w="4318" w:type="dxa"/></w:tcPr><w:p><w:pPr>${isRtl(text) ? '<w:bidi/>' : ''}` +
        `<w:spacing w:before="0" w:after="0"/><w:jc w:val="${j}"/></w:pPr>${runs(text)}</w:p></w:tc>`;
    };
    out.push(`<w:tbl><w:tblPr>${ar ? '<w:bidiVisual/>' : ''}<w:tblW w:w="8636" w:type="dxa"/><w:tblLayout w:type="fixed"/>` +
      `<w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
      `<w:tblGrid><w:gridCol w:w="4318"/><w:gridCol w:w="4318"/></w:tblGrid>` +
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(contact, 'left')}${cell(draft, 'right')}</w:tr></w:tbl>`);
  }
  out.push(`<w:p><w:pPr>${sect1}</w:pPr></w:p>`);
  return out.join('');
}

/* ===================== FILES & EXPORT ===================== */
function fileBase() {
  return (state.title || 'screenplay').replace(/[\\/:*?"<>|]+/g, '').trim() || 'screenplay';
}
function download(name, content, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: mime }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Save: the script as a .screenplay file (JSON text), which Open can read back exactly. */
function saveFile() {
  if (hist.timer) snapshotNow();
  download(fileBase() + '.screenplay', JSON.stringify(getDoc(), null, 1), 'application/json');
}

/** Open: a .screenplay file, or a plain-text script whose elements are guessed. */
function openFile(file) {
  const r = new FileReader();
  r.onload = () => {
    const text = String(r.result).replace(/^\uFEFF/, '');
    let doc = null;
    try { const d = JSON.parse(text); if (d && Array.isArray(d.blocks)) doc = d; } catch { /* not JSON */ }
    if (!doc && /\.(fountain|spmd)$/i.test(file.name)) {
      const f = parseFountain(text);
      if (!f) { alert(tx().badFile); return; }
      doc = Object.assign({ arFont: state.arFont, arSize: state.arSize, paper: state.paper }, f);
      if (!doc.title) doc.title = file.name.replace(/\.[^.]+$/, '');
      if (!doc.titlePage) delete doc.titlePage;
    }
    if (!doc) {
      const items = classifyLines(text.replace(/\r\n?/g, '\n').split('\n'));
      if (!items.length) { alert(tx().badFile); return; }
      doc = { lang: /[\u0600-\u06FF]/.test(text) ? 'ar' : 'en', arFont: state.arFont, arSize: state.arSize,
              title: file.name.replace(/\.[^.]+$/, ''), blocks: items };
    }
    loadDoc(doc);
    saveNow();
    if (document.fonts) document.fonts.ready.then(refresh);
  };
  r.onerror = () => alert(tx().badFile);
  r.readAsText(file, 'utf-8');
}

/** Plain text: standard layout with spaces, 10 characters per inch like Courier. */
const TXT = {                       // [indent, width] in characters
  scene: [0, 60], action: [0, 60], character: [22, 38], paren: [16, 24], dialogue: [10, 35], transition: [0, 60]
};
function wrapText(text, width) {
  const out = [];
  text.split('\n').forEach(par => {
    let line = '';
    par.split(/\s+/).filter(Boolean).forEach(w => {
      while (w.length > width) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, width)); w = w.slice(width); }
      if (!line) line = w;
      else if ((line + ' ' + w).length <= width) line += ' ' + w;
      else { out.push(line); line = w; }
    });
    out.push(line);
  });
  return out;
}
function toPlainText(doc) {
  const lines = titlePageUsed(doc) ? titlePageText(doc) : [];
  const start = lines.length;
  let sceneNo = 0;
  const contd = contdMarks(doc.blocks, doc.contd !== false);
  doc.blocks.forEach((b, i) => {
    let text = b.text.trim() + contd[i];
    if (!text) return;
    if (b.type === 'scene' || b.type === 'character' || b.type === 'transition') text = text.toUpperCase();
    if (b.type === 'scene' && doc.sceneNumbers) text = (++sceneNo) + '  ' + text;     // scene number in front
    if (lines.length > start && !NO_SPACE_BEFORE[b.type]) lines.push('');
    const [indent, width] = TXT[b.type] || TXT.action;
    wrapText(text, width).forEach(l => {
      lines.push(b.type === 'transition' ? ' '.repeat(Math.max(0, 60 - l.length)) + l : ' '.repeat(indent) + l);
    });
  });
  return '\uFEFF' + lines.join('\r\n') + '\r\n';      // BOM so Arabic opens correctly everywhere
}
function exportText() { download(fileBase() + '.txt', toPlainText(getDoc()), 'text/plain;charset=utf-8'); }

/* Fountain (.fountain): plain-text screenplay markup that other screenwriting apps read (fountain.io).
   Fountain only recognises English scene headings (INT./EXT.) and English capitals, so anything else
   gets Fountain's "force" marks: . scene heading, @ character, > transition, ! action. */
const AR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_RE = /[A-Za-z]/;
const FOUNTAIN_SCENE_RE = /^(INT|EXT|EST|INT\.?\/EXT|I\/E)[.\s]/i;
function fountainTitlePage(doc) {
  if (!titlePageUsed(doc)) return [];
  const tp = doc.titlePage, out = [];
  const key = (k, v) => {
    const lines = (v || '').trim().split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return;
    if (lines.length === 1) out.push(k + ': ' + lines[0]);
    else { out.push(k + ':'); lines.forEach(l => out.push('   ' + l)); }
  };
  key('Title', doc.title); key('Credit', tp.credit); key('Author', tp.author);
  key('Source', tp.based); key('Draft date', tp.draft); key('Contact', tp.contact);
  return out.length ? out.concat('') : [];
}
function toFountain(doc) {
  const out = fountainTitlePage(doc);
  let sceneNo = 0, prev = null;
  // an action line that another app might mistake for a heading, a name or a transition gets "!"
  const actionLine = l => {
    const t = l.trim();
    if (!t) return '';
    const caps = LATIN_RE.test(t) && t === t.toUpperCase();
    return (FOUNTAIN_SCENE_RE.test(t) || caps || /^[!@#.>=~]|^\[\[/.test(t)) ? '!' + t : t;
  };
  const contd = contdMarks(doc.blocks, doc.contd !== false);
  doc.blocks.forEach((b, i) => {
    const text = b.text.trim().replace(/([*_])/g, '\\$1') + (b.text.trim() ? contd[i] : '');      // a typed * or _ is not emphasis
    if (!text) return;
    const t = b.type;
    const joined = t === 'paren' || t === 'dialogue';
    if (!joined || !prev || !['character', 'paren', 'dialogue'].includes(prev)) { if (out.length && out[out.length - 1] !== '') out.push(''); }
    if (t === 'scene') {
      const line = text.replace(/\s*\n\s*/g, ' ').toUpperCase();
      const num = doc.sceneNumbers ? ' #' + (++sceneNo) + '#' : '';
      out.push((FOUNTAIN_SCENE_RE.test(line) && !AR_RE.test(line) ? line : '.' + line) + num);
    } else if (t === 'character') {
      const line = text.replace(/\s*\n\s*/g, ' ').toUpperCase();
      const name = line.replace(/\s*\([^)]*\)\s*$/, '');
      out.push(LATIN_RE.test(name) && !AR_RE.test(name) ? line : '@' + line);
    } else if (t === 'paren') {
      const line = text.replace(/\s*\n\s*/g, ' ');
      out.push(/^\(.*\)$/.test(line) ? line : '(' + line.replace(/^\(|\)$/g, '') + ')');
    } else if (t === 'dialogue') {
      text.split('\n').forEach(l => out.push(l.trim() || '  '));     // two spaces keep a blank line inside the speech
    } else if (t === 'transition') {
      const line = text.replace(/\s*\n\s*/g, ' ').toUpperCase();
      out.push(LATIN_RE.test(line) && !AR_RE.test(line) && /TO:$/.test(line) ? line : '> ' + line);
    } else {
      text.split('\n').forEach(l => out.push(actionLine(l)));
    }
    prev = t;
  });
  return out.join('\n') + '\n';
}

/** Read a .fountain file back into screenplay elements. */
function parseFountain(src) {
  let text = src.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')               // boneyard (hidden text)
    .replace(/\[\[[\s\S]*?\]\]/g, '');              // notes
  const plain = s => {                              // drop *italic*, **bold**, _underline_ marks (\* and \_ stay)
    let t = s.replace(/\\\*/g, '\u0001').replace(/\\_/g, '\u0002'), prev;
    do { prev = t; t = t.replace(/(\*{1,3}|_)(\S(?:[^\n]*?\S)?)\1/g, '$2'); } while (t !== prev);
    return t.replace(/\u0001/g, '*').replace(/\u0002/g, '_').trim();
  };
  let lines = text.split('\n');
  // title page: "Key: value" lines at the very top, up to the first blank line
  const tp = { show: true, credit: '', author: '', based: '', contact: '', draft: '' };
  let title = '', hasTp = false;
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  const TP_KEYS = /^(title|credit|author|authors|source|draft date|date|contact|copyright|notes|revision)\s*:/i;
  if (TP_KEYS.test(lines[i] || '')) {
    let key = null;
    const map = { title: 'title', credit: 'credit', author: 'author', authors: 'author', source: 'based',
                  'draft date': 'draft', contact: 'contact' };
    const put = (k, v) => {
      const f = map[k]; if (!f || !v) return;
      if (f === 'title') title = title ? title + ' ' + v : v;
      else tp[f] = tp[f] ? tp[f] + '\n' + v : v;
      hasTp = true;
    };
    for (; i < lines.length && lines[i].trim(); i++) {
      const m = lines[i].match(/^([A-Za-z][A-Za-z ]*):\s*(.*)$/);
      if (m && !/^\s/.test(lines[i])) { key = m[1].trim().toLowerCase(); put(key, plain(m[2])); }
      else if (key) put(key, plain(lines[i]));
    }
  }
  lines = lines.slice(i);
  const blocks = [];
  let sceneNums = false, contdFound = false;
  const add = (type, t) => { if (t) blocks.push({ type, text: t }); };
  const isCaps = s => LATIN_RE.test(s) && s === s.toUpperCase();
  // split the rest into paragraphs at blank lines (a line of two spaces is not blank: it belongs to the speech)
  const paras = [];
  let cur = [];
  lines.forEach(l => {
    if (l.trim() === '' && l !== '  ') { if (cur.length) paras.push(cur); cur = []; }
    else cur.push(l);
  });
  if (cur.length) paras.push(cur);
  paras.forEach(p => {
    const first = p[0].trim();
    if (/^={3,}$/.test(first) || /^#/.test(first) || /^=(?!=)/.test(first)) {          // page break, section, synopsis
      p = p.filter(l => !/^\s*(={3,}|#|=)/.test(l)); if (!p.length) return;
    }
    const f = p[0].trim();
    if (/^!/.test(f)) { add('action', p.map(l => plain(l.replace(/^\s*!/, ''))).join('\n')); return; }
    if (p.length === 1 && (/^\.[^.]/.test(f) || FOUNTAIN_SCENE_RE.test(f))) {
      let h = f.replace(/^\./, '');
      const n = h.match(/\s*#([^#]+)#\s*$/);
      if (n) { sceneNums = true; h = h.slice(0, n.index); }
      add('scene', plain(h)); return;
    }
    if (p.length === 1 && /^>.*<$/.test(f)) { add('action', plain(f.slice(1, -1))); return; }   // centred text
    if (p.length === 1 && (/^>/.test(f) || (isCaps(f) && /TO:$/.test(f)))) { add('transition', plain(f.replace(/^>\s*/, ''))); return; }
    const name = f.replace(/\s*\^$/, '');                 // ^ = dual dialogue; kept as normal dialogue here
    if (p.length > 1 && (/^@/.test(name) || isCaps(name.replace(/\s*\([^)]*\)\s*$/, '')))) {
      let who = plain(name.replace(/^@/, ''));
      if (CONTD_TYPED.test(who)) { contdFound = true; who = who.replace(CONTD_TYPED, ' ').replace(/\s+/g, ' ').trim(); }
      add('character', who);
      let speech = [];
      const flush = () => { if (speech.length) add('dialogue', speech.join('\n').trim()); speech = []; };
      p.slice(1).forEach(l => {
        const t = l.trim();
        if (/^\(.*\)$/.test(t)) { flush(); add('paren', plain(t)); }
        else speech.push(t === '' ? '' : plain(t.replace(/^~/, '')));
      });
      flush();
      return;
    }
    add('action', p.map(l => plain(l.replace(/^\s*~/, ''))).join('\n'));
  });
  if (!blocks.length) return null;
  const body = blocks.map(b => b.text).join(' ');
  const arCount = (body.match(new RegExp(AR_RE.source, 'g')) || []).length;
  const enCount = (body.match(/[A-Za-z]/g) || []).length;
  const lang = arCount > enCount ? 'ar' : 'en';
  if (hasTp && !tp.credit) tp.credit = T[lang].creditDefault;
  // CONT'D is added by the app: on if the file used it, off if the file had places for it but left it out
  const contd = contdFound || !contdMarks(blocks, true).some(Boolean);
  return { lang, title, titlePage: hasTp ? tp : null, sceneNumbers: sceneNums, contd, blocks };
}
function exportFountain() { download(fileBase() + '.fountain', toFountain(getDoc()), 'text/plain;charset=utf-8'); }

/** Markdown (.md): a readable copy for notes and development documents (not a paginated script). */
function mdEscape(s) {
  return s.replace(/([\\`*_[\]<>|])/g, '\\$1').replace(/^(\s*)([#+-]|\d+\.)(\s)/, '$1\\$2$3');
}
function toMarkdown(doc) {
  const out = [], tp = doc.titlePage || {}, useTp = titlePageUsed(doc);
  const title = (doc.title || '').trim();
  const lines = s => s.trim().split('\n').map(l => mdEscape(l.trim())).filter(Boolean).join('  \n');
  if (title) out.push('# ' + mdEscape(title.replace(/\s*\n\s*/g, ' ')), '');
  if (useTp) {
    const by = [(tp.credit || '').trim(), (tp.author || '').trim().replace(/\s*\n\s*/g, ', ')].filter(Boolean).join(' ');
    const meta = [by, (tp.draft || '').trim().replace(/\s*\n\s*/g, ', ')].filter(Boolean).map(mdEscape).join(' · ');
    if (meta) out.push(meta, '');
    if ((tp.based || '').trim()) out.push(lines(tp.based), '');
    if ((tp.contact || '').trim()) out.push(lines(tp.contact), '');
  }
  if (out.length) out.push('---', '');
  let sceneNo = 0, inSpeech = false;
  const contd = contdMarks(doc.blocks, doc.contd !== false);
  doc.blocks.forEach((b, i) => {
    const text = b.text.trim() + (b.text.trim() ? contd[i] : '');
    if (!text) return;
    const t = b.type;
    const speech = t === 'character' || ((t === 'paren' || t === 'dialogue') && inSpeech);
    if (t === 'character' || !speech) { if (inSpeech) out.push(''); inSpeech = false; }
    if (t === 'scene') out.push('## ' + (++sceneNo) + '. ' + mdEscape(text.replace(/\s*\n\s*/g, ' ').toUpperCase()), '');
    else if (t === 'character') { out.push('> **' + mdEscape(text.toUpperCase().replace(/\s*\n\s*/g, ' ')) + '**  '); inSpeech = true; }
    else if (t === 'paren') {
      const p = '*(' + mdEscape(text.replace(/^\(|\)$/g, '').replace(/\s*\n\s*/g, ' ')) + ')*';
      if (speech) out.push('> ' + p + '  '); else out.push(p, '');
    } else if (t === 'dialogue') {
      if (speech) text.split('\n').forEach(l => out.push('> ' + mdEscape(l.trim()) + '  '));
      else out.push('> ' + lines(text).replace(/\n/g, '\n> '), '');
    } else if (t === 'transition') out.push('**' + mdEscape(text.toUpperCase().replace(/\s*\n\s*/g, ' ')) + '**', '');
    else out.push(lines(text), '');
  });
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n') + '\n';
}
function exportMarkdown() { download(fileBase() + '.md', toMarkdown(getDoc()), 'text/markdown;charset=utf-8'); }

/** PDF: copy each page into separate sheets (A4 or US Letter) for printing, then open the print window. */
const IS_SAFARI = /^((?!chrome|chromium|crios|edg|android|fxios).)*safari/i.test(navigator.userAgent);
function buildPrint() {
  // uses the page breaks already worked out on screen (the screen layout is hidden while printing)
  const host = document.getElementById('printArea');
  host.innerHTML = '';
  host.lang = paper.lang; host.dir = paper.dir;
  host.classList.toggle('safari', IS_SAFARI);     // Safari needs its own page sizes (see styles.css)
  const doc = getDoc();
  if (titlePageUsed(doc)) host.appendChild(printTitlePage(doc));
  let body = null, cur = 0;
  blocks().forEach((b, i) => {
    const p = pageOfBlock[i] || 1;
    if (p !== cur) {
      cur = p;
      const page = document.createElement('div');
      page.className = 'ppage';
      page.style.backgroundColor = pageColorOf(p);
      page.innerHTML = '<div class="pnum">' + (p > 1 ? p + '.' : '') + '</div><div class="pbody"></div>';
      host.appendChild(page);
      body = page.lastChild;
    }
    const c = b.cloneNode(true);
    c.classList.remove('is-current', 'is-empty');
    c.style.marginTop = '';
    body.appendChild(c);
  });
}
let titleBeforePrint = null;
window.addEventListener('beforeprint', () => {
  if (svIsOpen()) { svBeforePrint(); titleBeforePrint = document.title; document.title = fileBase() + ' - ' + svTx().btn; return; }   // v1.47
  if (pvIsOpen()) { pvBeforePrint(); titleBeforePrint = document.title; document.title = fileBase() + ' - ' + pvTx().btn; return; }   // v1.48
  if (!document.getElementById('printArea').children.length) buildPrint();   // Ctrl+P / browser menu
  titleBeforePrint = document.title;
  document.title = fileBase();                 // becomes the suggested PDF file name
});
window.addEventListener('afterprint', () => {
  svAfterPrint();
  pvAfterPrint();
  document.getElementById('printArea').innerHTML = '';
  if (titleBeforePrint) document.title = titleBeforePrint;
});
function printNow() {
  const go = () => { markEmpty(); paginate(); buildPrint(); window.print(); };
  if (document.fonts) document.fonts.ready.then(go); else go();
}
/* Save as PDF: first a short window with the steps, then the browser's print window */
const PDF_TIP_KEY = 'screenplay-editor.hidePdfSteps';
const pdfDlg = document.getElementById('pdfDlg');
function exportPdf() {
  if (svIsOpen()) { svPrint(); return; }      // v1.47: in the Structure view, PDF prints the view
  if (pvIsOpen()) { pvPrint('tab'); return; } // v1.48: in the Planning view, PDF prints the open tab
  // Safari ignores the paper size set by the page (@page size) and keeps the last one used in its print window,
  // so in Safari the paper-size steps are always shown (for A4 too: a print window left on Letter spills A4 pages)
  const L = tx(), paperName = state.paper === 'letter' ? L.paperLetter : L.paperA4;
  if (!IS_SAFARI && localStorage.getItem(PDF_TIP_KEY)) { printNow(); return; }
  document.getElementById('pdfSteps').innerHTML = IS_SAFARI ? L.safariPaper(paperName) : L.pdfSteps + L.pdfPaper(paperName);
  document.getElementById('pdfHide').parentNode.style.display = IS_SAFARI ? 'none' : '';
  pdfDlg.showModal();
}
document.getElementById('pdfGo').onclick = () => {
  if (document.getElementById('pdfHide').checked) { try { localStorage.setItem(PDF_TIP_KEY, '1'); } catch { /* ignore */ } }
  pdfDlg.close();
  setTimeout(printNow, 50);
};
document.getElementById('pdfCancel').onclick = () => pdfDlg.close();

/* ===================== WORD (.docx) ===================== */
// Builds a real Word file in the browser: a .docx is a zip of XML files.
// Formatting follows the screen: A4 or US Letter, industry margins, element indents, page numbers from page 2.
const TW = 1440;                                   // Word measures in twips: 1440 per inch
const DOCX_PARA = {                                // [indent at start, indent at end] in inches
  scene: [0, 0], action: [0, 0], character: [2.2, 0], paren: [1.6, 2], dialogue: [1, 1.5], transition: [0, 0]
};
const xmlEsc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
                     .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
function docxXml(doc) {
  const ar = doc.lang === 'ar';
  const arFont = (AR_FONTS[doc.arFont] || AR_FONTS.naskh).word;
  const arSize = AR_SIZES.includes(+doc.arSize) ? +doc.arSize : 12;
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const P = PAPER[doc.paper] || PAPER.a4;
  const textW = P.twW - Math.round(1.5 * TW) - P.twOuter;   // width of the text line in twips (6in)
  const paras = [];
  let first = true, sceneNo = 0;
  const contd = contdMarks(doc.blocks, doc.contd !== false);
  doc.blocks.forEach((b, i) => {
    const text = b.text.replace(/\s+$/, '') + (b.text.trim() ? contd[i] : '');
    const type = DOCX_PARA[b.type] ? b.type : 'action';
    const [s, e] = DOCX_PARA[type];
    const before = (first || NO_SPACE_BEFORE[type]) ? 0 : (ar ? 360 : 240);
    first = false;
    const caps = type === 'scene' || type === 'character' || type === 'transition';
    const rtl = textDir(text) ? textDir(text) === 'rtl' : ar;      // each line follows its own language
    const keep = (type === 'scene' || type === 'character' || type === 'paren') ? '<w:keepNext/>' : '';
    // in a right-to-left paragraph Word reads "left" as the start side, so the same values work for both languages
    // scene numbers: the number hangs 0.75in into the binding margin, the same number sits just past the text on the outer side
    const num = (type === 'scene' && doc.sceneNumbers && text.trim()) ? String(++sceneNo) : '';
    const tabs = num ? `<w:tabs><w:tab w:val="left" w:pos="0"/><w:tab w:val="right" w:pos="${textW + 720}"/></w:tabs>` : '';
    const pPr = '<w:pPr>' + keep + tabs + (rtl ? '<w:bidi/>' : '') +
      `<w:spacing w:before="${before}" w:after="0" w:line="240" w:lineRule="auto"/>` +
      `<w:ind w:left="${Math.round(s * TW)}" w:right="${Math.round(e * TW)}"${num ? ' w:hanging="1080"' : ''}/>` +
      `<w:jc w:val="${type === 'transition' ? 'right' : 'left'}"/>` +
      (type === 'scene' ? '<w:rPr><w:b/><w:bCs/></w:rPr>' : '') + '</w:pPr>';
    const rPr = '<w:rPr>' + (type === 'scene' ? '<w:b/><w:bCs/>' : '') + (caps ? '<w:caps/>' : '') + (rtl ? '<w:rtl/>' : '') + '</w:rPr>';
    const runs = text.split('\n').map((line, i) =>
      (i ? `<w:r>${rPr}<w:br/></w:r>` : '') + (line ? `<w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(line)}</w:t></w:r>` : '')).join('');
    const numRun = num ? `<w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${num}</w:t></w:r>` : '';
    const tabRun = '<w:r><w:tab/></w:r>';
    paras.push(`<w:p>${pPr}${num ? numRun + tabRun : ''}${runs}${num ? tabRun + numRun : ''}</w:p>`);
  });
  const bind = Math.round(1.5 * TW), outer = P.twOuter;  // 1.5in binding side, outer side keeps a 6in text line
  const pg = `<w:pgSz w:w="${P.twW}" w:h="${P.twH}"/>` +
    `<w:pgMar w:top="1440" w:right="${ar ? bind : outer}" w:bottom="1440" w:left="${ar ? outer : bind}" w:header="720" w:footer="720" w:gutter="0"/>`;
  // with a title page, the script is a second section that starts again at page 1
  const tpXml = titlePageUsed(doc) ? titlePageDocx(doc, `<w:sectPr>${pg}${ar ? '<w:bidi/>' : ''}</w:sectPr>`) : '';
  const sect = `<w:sectPr><w:headerReference w:type="default" r:id="rId2"/>` + pg +
    (tpXml ? '<w:pgNumType w:start="1"/>' : '') + `<w:titlePg/>${ar ? '<w:bidi/>' : ''}</w:sectPr>`;
  const document_ = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ${W}><w:body>${tpXml}${paras.join('')}${sect}</w:body></w:document>`;
  // page number at the top outer corner, "2." style, not on page 1 (titlePg)
  const header = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:hdr ${W}><w:p><w:pPr><w:jc w:val="${ar ? 'left' : 'right'}"/></w:pPr>` +
    `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>` +
    `<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>2</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>` +
    `<w:r><w:t>.</w:t></w:r></w:p></w:hdr>`;
  const sizeCs = arSize * 2;                           // Arabic text size in half-points (also inside English scripts)
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles ${W}><w:docDefaults>` +
    `<w:rPrDefault><w:rPr><w:rFonts w:ascii="Courier" w:hAnsi="Courier" w:eastAsia="Courier" w:cs="${arFont}"/>` +
    `<w:color w:val="000000"/><w:sz w:val="24"/><w:szCs w:val="${sizeCs}"/><w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>` +
    `<w:pPrDefault><w:pPr><w:widowControl/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault>` +
    `</w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
  const fontTable = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:fonts ${W}>` +
    `<w:font w:name="Courier"><w:altName w:val="Courier New"/><w:family w:val="modern"/><w:pitch w:val="fixed"/></w:font>` +
    `<w:font w:name="${arFont}"><w:altName w:val="Traditional Arabic"/><w:charset w:val="B2"/><w:family w:val="roman"/></w:font></w:fonts>`;
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
    `<dc:title>${xmlEsc(doc.title || '')}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created></cp:coreProperties>`;
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  return {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/word/document.xml" ContentType="${CT}document.main+xml"/>` +
      `<Override PartName="/word/styles.xml" ContentType="${CT}styles+xml"/>` +
      `<Override PartName="/word/fontTable.xml" ContentType="${CT}fontTable+xml"/>` +
      `<Override PartName="/word/header1.xml" ContentType="${CT}header+xml"/>` +
      `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="${REL}officeDocument" Target="word/document.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="${REL}styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}header" Target="header1.xml"/>` +
      `<Relationship Id="rId3" Type="${REL}fontTable" Target="fontTable.xml"/></Relationships>`,
    'word/document.xml': document_, 'word/styles.xml': styles, 'word/fontTable.xml': fontTable,
    'word/header1.xml': header, 'docProps/core.xml': core
  };
}

/** A minimal zip writer (files stored without compression), enough for a .docx. */
const CRC_TABLE = (() => { const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t; })();
function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  const d = new Date(), dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
        dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  Object.entries(files).forEach(([name, text]) => {
    const nameB = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const head = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, dosTime, 2], [12, dosDate, 2], [14, crc, 4],
     [18, data.length, 4], [22, data.length, 4], [26, nameB.length, 2], [28, 0, 2]]
      .forEach(([o, v, n]) => n === 4 ? head.setUint32(o, v, true) : head.setUint16(o, v, true));
    const cen = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, dosTime, 2], [14, dosDate, 2], [16, crc, 4],
     [20, data.length, 4], [24, data.length, 4], [28, nameB.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, offset, 4]]
      .forEach(([o, v, n]) => n === 4 ? cen.setUint32(o, v, true) : cen.setUint16(o, v, true));
    parts.push(head, nameB, data); central.push(cen, nameB);
    offset += 30 + nameB.length + data.length;
  });
  const cenSize = central.reduce((s, x) => s + x.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  const count = Object.keys(files).length;
  [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, count, 2], [10, count, 2], [12, cenSize, 4], [16, offset, 4], [20, 0, 2]]
    .forEach(([o, v, n]) => n === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true));
  return new Blob([...parts, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
function exportWord() {
  if (hist.timer) snapshotNow();
  const blob = makeZip(docxXml(getDoc()));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileBase() + '.docx';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const fileInput = document.getElementById('fileInput');
document.getElementById('btnSave').onclick = saveFile;
document.getElementById('btnOpen').onclick = () => fileInput.click();
fileInput.onchange = () => {
  const f = fileInput.files[0];
  fileInput.value = '';
  if (f && confirm(tx().confirmOpen)) openFile(f);
};
document.getElementById('btnPdf').onclick = exportPdf;
// Export menu: plain text, Fountain, Markdown (arrow keys move, Esc closes)
const btnExport = document.getElementById('btnExport'), exportMenu = document.getElementById('exportMenu');
const EXPORTS = { txt: exportText, fountain: exportFountain, md: exportMarkdown };
function setExportMenu(open, focusFirst) {
  exportMenu.hidden = !open;
  btnExport.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open && focusFirst) exportMenu.querySelector('button').focus();
}
btnExport.onclick = () => setExportMenu(exportMenu.hidden, true);
exportMenu.addEventListener('click', e => {
  const item = e.target.closest('[data-fmt]');
  if (!item) return;
  setExportMenu(false);
  if (inPreview()) showPreviewWarn();
  EXPORTS[item.dataset.fmt]();
});
exportMenu.addEventListener('keydown', e => {
  const items = [...exportMenu.querySelectorAll('button')], k = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(k + 1) % items.length].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); items[(k - 1 + items.length) % items.length].focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setExportMenu(false); btnExport.focus(); }
  else if (e.key === 'Tab') setExportMenu(false);
});
document.addEventListener('mousedown', e => { if (!exportMenu.hidden && !e.target.closest('#exportWrap')) setExportMenu(false); });
document.getElementById('btnWord').onclick = exportWord;
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(); }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'o') { e.preventDefault(); fileInput.click(); }
});

/** Inside a preview frame (e.g. a chat app's file viewer), downloads and printing are usually blocked. */
function inPreview() {
  try { return window.self !== window.top; } catch { return true; }
}
function showPreviewWarn() {
  const w = document.getElementById('previewWarn');
  w.textContent = tx().previewWarn;
  w.classList.add('show');
}
['btnSave', 'btnPdf', 'btnWord', 'btnOpen'].forEach(id =>
  document.getElementById(id).addEventListener('click', () => { if (inPreview()) showPreviewWarn(); }));

/* Keyboard exit: Tab is used for elements inside the script, so Esc leaves it.
   Esc in the script or the title page → the toolbar (Element menu); Esc in the toolbar → back to the same place. */
// Alt+0 (Option+0 on a Mac) does the same as Esc, for full-screen Safari where macOS uses Esc to leave full screen
function isToolbarKey(e) {
  return e.key === 'Escape' || (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'Digit0');
}
let escBack = null;      // { el, range } where Esc was pressed
function toToolbar() {
  const a = document.activeElement, sel = getSelection();
  escBack = { el: a, range: (a === ed && sel.rangeCount) ? sel.getRangeAt(0).cloneRange() : null };
  elSelect.focus();
}
function fromToolbar() {
  const back = escBack;
  if ((svIsOpen() || pvIsOpen()) && !(back && back.el && back.el !== ed && document.contains(back.el) && !back.el.closest('[hidden]'))) { svIsOpen() ? svFocus() : pvFocus(); return; }
  if (back && back.el && back.el !== ed && document.contains(back.el) && !back.el.closest('[hidden]')) { back.el.focus(); return; }
  ed.focus();
  if (back && back.range && ed.contains(back.range.startContainer)) {
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(back.range);
  }
}
document.getElementById('tpSheet').addEventListener('keydown', e => {
  if (isToolbarKey(e) && !e.isComposing && e.target.matches('input, textarea')) { e.preventDefault(); toToolbar(); }
});
document.querySelector('header.toolbar').addEventListener('keydown', e => {
  if (isToolbarKey(e) && !e.isComposing && !e.defaultPrevented) { e.preventDefault(); fromToolbar(); }
});

/* ===================== AI ASSISTANT (ASK / REWRITE) ===================== */
// "AI beside the page", as an offline bridge: the editor never contacts any AI service and makes no network calls.
// Ask / Rewrite: builds a plain-text package (scene list + the scene(s) of the selection + the selected lines + your
// question) and copies it, for you to paste into your own AI assistant. Paste suggestion: you paste the assistant's reply
// back; it is read as plain text only (never run as code) and shown beside the original. Nothing in the script changes
// until you click Accept, which replaces only the selected lines and is one Undo step. No draft is made automatically.
const AI_LABEL = { scene: 'Scene Heading', action: 'Action', character: 'Character',
                   paren: 'Parenthetical', dialogue: 'Dialogue', transition: 'Transition' };   // fixed English labels (spec §4)
const AI_LABEL_TO_TYPE = {};
Object.keys(AI_LABEL).forEach(t => {
  AI_LABEL_TO_TYPE[AI_LABEL[t].toLowerCase()] = t;
  AI_LABEL_TO_TYPE[T.ar.types[t]] = t;          // also accept the Arabic names, in case a reply uses them
});
const AI_T = {
  en: {
    btn: 'AI assistant', tip: 'Prepare a passage to ask about or rewrite with your AI assistant (copy and paste; the editor itself has no AI)',
    ask: 'Ask…', askNote: 'Copy a question about the selected lines. The script does not change.',
    rewrite: 'Rewrite…', rewriteNote: 'Copy a rewrite request, then paste the reply back to compare.',
    paste: 'Paste suggestion…', pasteNote: 'Paste the AI assistant’s rewrite and compare it with your lines.',
    askTitle: 'Ask your AI assistant', rewriteTitle: 'Rewrite with your AI assistant', pasteTitle: 'Paste suggestion', compareTitle: 'Compare suggestion',
    askIntro: 'Your question and the selected lines are copied, ready to paste into your AI assistant. Nothing in the script changes.',
    rewriteIntro: 'Your instruction and the selected lines are copied, ready to paste into your AI assistant. Nothing changes until you paste the reply back and click Accept.',
    selHd: n => n === 1 ? 'Selected line' : `Selected lines (${n})`,
    qLbl: 'Your question', qPh: 'For example: How can her silence land harder without adding dialogue?',
    iLbl: 'How should it change?', iPh: 'For example: Make the dialogue more Hijazi. / Shorten the action lines.',
    size: (w, c) => `Package size: about ${w.toLocaleString()} words (${c.toLocaleString()} characters). It holds the scene list, the scene you are in and the selected lines, never the whole script.`,
    long: ' This is long; a shorter selection may give a more focused answer.',
    needText: 'Please type your question or instruction first.',
    needQ: 'Type your question first, then click Copy.', needI: 'Type how it should change first, then click Copy.',
    copy: 'Copy for AI assistant', copyAgain: 'Copy again', cancel: 'Close',
    copiedAsk: 'Copied. Paste it into your AI assistant and read the answer there. Nothing in your script has changed.',
    copiedRewrite: 'Copied. Paste it into your AI assistant. When it replies, copy the whole reply, then click “Paste the reply”.',
    copyFail: 'Your browser did not allow automatic copying. The text below is selected: press Cmd+C (Mac) or Ctrl+C to copy it.',
    toPaste: 'Paste the reply',
    pasteIntro: 'Paste the AI assistant’s whole reply below (Cmd+V or Ctrl+V), then click Compare. It will replace these lines only if you click Accept:',
    pasteNone: 'There is no rewrite waiting. Select the lines in your script, choose Rewrite…, and copy the request first.',
    compare: 'Compare',
    replyEmpty: 'Please paste the AI assistant’s reply first.',
    replyIsPackage: 'This looks like the request you copied, not the AI assistant’s reply. Paste its answer.',
    replyUnreadable: 'No script lines were found in the reply, so nothing has changed. Check that you copied the whole reply.',
    origHd: 'Original', suggHd: 'Suggestion', notesHd: 'AI assistant’s notes (not added to the script)', noNotes: 'No notes in the reply.',
    warnNoNotes: 'The reply has no ---NOTES--- line, so the whole reply is shown as the suggestion. Check it carefully before you accept.',
    warnUnlabeled: n => `${n} line${n === 1 ? '' : 's'} had no element label and ${n === 1 ? 'is' : 'are'} shown as Action (marked in yellow). Edit or retype ${n === 1 ? 'it' : 'them'} after accepting if needed.`,
    noLabel: 'no label → Action',
    back: 'Back', reject: 'Reject', accept: 'Accept',
    changedSince: 'These lines have been edited since you copied the rewrite request. Replace them with the suggestion anyway?',
    cantFind: 'The original lines can no longer be found in the script (they were changed or deleted), so nothing has been replaced. Select the lines again and use Rewrite… again.',
    accepted: 'Suggestion accepted. Undo (Cmd+Z / Ctrl+Z) reverses it in one step.',
    closeLbl: 'Close',
    untitled: '(untitled)',
    helpHtml: `<h2>AI assistant (Ask and Rewrite)</h2>
  <p>This editor has no AI of its own and never goes online for it. Instead it prepares your passage for the AI assistant you use (for example Claude or ChatGPT), in three steps:</p>
  <ol>
   <li><b>Copy:</b> select one or more lines in the script (or just click in a line), open the <b>AI assistant</b> menu and choose <b>Ask…</b> (a question; the script does not change) or <b>Rewrite…</b> (a suggested new version). Type your question or instruction and click <b>Copy for AI assistant</b>. The package holds the scene list, the scene you are in and the selected lines.</li>
   <li><b>Paste into your AI assistant:</b> paste it into a chat with your AI assistant and send it.</li>
   <li><b>Paste the reply back</b> (Rewrite only): copy the assistant’s whole reply, click <b>Paste the reply</b> (or <b>AI assistant › Paste suggestion…</b>), paste it and click <b>Compare</b>. The original and the suggestion appear side by side, with the assistant’s notes underneath. <b>Accept</b> replaces only the selected lines (one <kbd>Cmd</kbd>/<kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes it); <b>Reject</b> closes without changes. Accepting does not save a draft: use <b>Drafts</b> when you want one.</li>
  </ol>
  <p>Whole lines are always sent and replaced, even if you select only part of a line. The editor remembers the lines for a rewrite until you close or reload the page.</p>`
  },
  ar: {
    btn: 'المساعد الذكي', tip: 'تحضير مقطع لسؤال أو إعادة كتابة مع مساعد الذكاء الاصطناعي (نسخ ولصق؛ المحرر نفسه لا يحتوي على ذكاء اصطناعي)',
    ask: 'سؤال…', askNote: 'نسخ سؤال عن الأسطر المحددة. لا يتغير النص.',
    rewrite: 'إعادة كتابة…', rewriteNote: 'نسخ طلب إعادة كتابة، ثم لصق الرد للمقارنة.',
    paste: 'لصق الاقتراح…', pasteNote: 'لصق إعادة الكتابة من مساعد الذكاء الاصطناعي ومقارنتها بأسطرك.',
    askTitle: 'اسأل مساعد الذكاء الاصطناعي', rewriteTitle: 'إعادة كتابة مع مساعد الذكاء الاصطناعي', pasteTitle: 'لصق الاقتراح', compareTitle: 'مقارنة الاقتراح',
    askIntro: 'يُنسخ سؤالك والأسطر المحددة جاهزة للصق في مساعد الذكاء الاصطناعي. لا يتغير شيء في النص.',
    rewriteIntro: 'تُنسخ تعليماتك والأسطر المحددة جاهزة للصق في مساعد الذكاء الاصطناعي. لا يتغير شيء حتى تلصق الرد وتضغط «قبول».',
    selHd: n => n === 1 ? 'السطر المحدد' : `الأسطر المحددة (${n})`,
    qLbl: 'سؤالك', qPh: 'مثال: كيف يصبح صمتها أكثر تأثيراً دون إضافة حوار؟',
    iLbl: 'كيف تريد تغييره؟', iPh: 'مثال: اجعل الحوار حجازياً أكثر. / اختصر أسطر وصف الحدث.',
    size: (w, c) => `حجم الطلب: نحو ${arCount(w, AR_N.word, w.toLocaleString('en-US'))} (${arCount(c, AR_N.char, c.toLocaleString('en-US'))}). يتضمن قائمة المشاهد والمشهد الحالي والأسطر المحددة فقط، وليس النص كاملاً.`,
    long: ' الطلب طويل؛ تحديد مقطع أقصر قد يعطي إجابة أدق.',
    needText: 'اكتب سؤالك أو تعليماتك أولاً.',
    needQ: 'اكتب سؤالك أولاً، ثم اضغط زر النسخ.', needI: 'اكتب كيف تريد تغييره أولاً، ثم اضغط زر النسخ.',
    copy: 'نسخ للمساعد الذكي', copyAgain: 'نسخ مرة أخرى', cancel: 'إغلاق',
    copiedAsk: 'تم النسخ. الصقه في مساعد الذكاء الاصطناعي واقرأ الإجابة هناك. لم يتغير شيء في نصك.',
    copiedRewrite: 'تم النسخ. الصقه في مساعد الذكاء الاصطناعي. عندما يرد انسخ الرد كاملاً ثم اضغط «لصق الرد».',
    copyFail: 'لم يسمح المتصفح بالنسخ التلقائي. النص أدناه محدد: اضغط Cmd+C (ماك) أو Ctrl+C لنسخه.',
    toPaste: 'لصق الرد',
    pasteIntro: 'الصق رد مساعد الذكاء الاصطناعي كاملاً هنا (Cmd+V أو Ctrl+V) ثم اضغط «مقارنة». لن تُستبدل هذه الأسطر إلا إذا ضغطت «قبول»:',
    pasteNone: 'لا يوجد طلب إعادة كتابة بانتظار الرد. حدد الأسطر في النص، واختر «إعادة كتابة…» وانسخ الطلب أولاً.',
    compare: 'مقارنة',
    replyEmpty: 'الصق رد مساعد الذكاء الاصطناعي أولاً.',
    replyIsPackage: 'يبدو أن هذا هو الطلب الذي نسخته، وليس رد مساعد الذكاء الاصطناعي. الصق إجابته.',
    replyUnreadable: 'لم تُعثر على أسطر سيناريو في الرد، فلم يتغير شيء. تأكد من نسخ الرد كاملاً.',
    origHd: 'الأصل', suggHd: 'الاقتراح', notesHd: 'ملاحظات مساعد الذكاء الاصطناعي (لا تُضاف إلى النص)', noNotes: 'لا توجد ملاحظات في الرد.',
    warnNoNotes: 'لا يحتوي الرد على سطر ---NOTES---، لذلك يُعرض الرد كله كاقتراح. راجعه جيداً قبل القبول.',
    warnUnlabeled: n => n === 1 ? 'سطر واحد بلا تسمية عنصر، فعُرض كوصف حدث (مميز بالأصفر). عدّله بعد القبول إن لزم.' : `${arCount(n, AR_N.line)} بلا تسمية عنصر، فعُرضت كوصف حدث (مميزة بالأصفر). عدّلها بعد القبول إن لزم.`,
    noLabel: 'بلا تسمية ← وصف الحدث',
    back: 'رجوع', reject: 'رفض', accept: 'قبول',
    changedSince: 'عُدّلت هذه الأسطر بعد نسخ طلب إعادة الكتابة. هل تريد استبدالها بالاقتراح على أي حال؟',
    cantFind: 'لم تعد الأسطر الأصلية موجودة في النص (عُدّلت أو حُذفت)، فلم يُستبدل شيء. حدد الأسطر مرة أخرى واستخدم «إعادة كتابة…» من جديد.',
    accepted: 'تم قبول الاقتراح. التراجع (Cmd+Z / Ctrl+Z) يلغيه بخطوة واحدة.',
    closeLbl: 'إغلاق',
    untitled: '(بلا عنوان)',
    helpHtml: `<h2>المساعد الذكي (سؤال وإعادة كتابة)</h2>
  <p>لا يحتوي هذا المحرر على ذكاء اصطناعي خاص به ولا يتصل بالإنترنت لذلك. بل يحضّر المقطع لمساعد الذكاء الاصطناعي الذي تستخدمه (مثل Claude أو ChatGPT) في ثلاث خطوات:</p>
  <ol>
   <li><b>النسخ:</b> حدد سطراً أو أكثر في النص (أو انقر داخل سطر)، وافتح قائمة <b>المساعد الذكي</b> واختر <b>سؤال…</b> (لا يتغير النص) أو <b>إعادة كتابة…</b> (نسخة مقترحة جديدة). اكتب سؤالك أو تعليماتك واضغط <b>نسخ للمساعد الذكي</b>. يتضمن الطلب قائمة المشاهد والمشهد الحالي والأسطر المحددة.</li>
   <li><b>اللصق في مساعد الذكاء الاصطناعي:</b> الصقه في محادثة مع مساعد الذكاء الاصطناعي وأرسله.</li>
   <li><b>لصق الرد</b> (لإعادة الكتابة فقط): انسخ رد المساعد كاملاً، واضغط <b>لصق الرد</b> (أو <b>المساعد الذكي › لصق الاقتراح…</b>)، والصقه واضغط <b>مقارنة</b>. يظهر الأصل والاقتراح جنباً إلى جنب (الأصل على اليمين) وتحتهما ملاحظات المساعد. <b>قبول</b> يستبدل الأسطر المحددة فقط (ويلغيه <kbd>Cmd</kbd>/<kbd>Ctrl</kbd>+<kbd>Z</kbd> مرة واحدة)، و<b>رفض</b> يغلق دون تغيير. القبول لا يحفظ مسودة: استخدم <b>المسودات</b> عندما تريد ذلك.</li>
  </ol>
  <p>تُرسل الأسطر وتُستبدل كاملة دائماً، حتى لو حددت جزءاً من السطر. ويتذكر المحرر أسطر إعادة الكتابة حتى تغلق الصفحة أو تعيد تحميلها.</p>`
  }
};
HELP.en += AI_T.en.helpHtml;
HELP.ar += AI_T.ar.helpHtml;
const aiTx = () => AI_T[state.lang];
const $ai = id => document.getElementById(id);
const aiPanel = $ai('aiPanel'), btnAi = $ai('btnAi'), aiMenu = $ai('aiMenu');
// mode: 'ask' | 'rewrite' | 'paste' | 'compare'. pending: the lines a Rewrite request was copied for.
const ai = { mode: null, sel: null, pending: null, parsed: null, copied: false, plan: null };   // plan: { tab } when asked from the Planning view (v1.48)

/* --- which lines are selected --- */
function aiBlockOf(n) {
  if (!n || n === ed) return null;
  while (n && n.parentNode !== ed) n = n.parentNode;
  return n && n.parentNode === ed ? n : null;
}
function aiAtStart(b, node, off) {
  const r = document.createRange();
  r.selectNodeContents(b);
  try { r.setEnd(node, off); } catch { return false; }
  return r.toString().replace(/​/g, '').length === 0;
}
/** First and last line touched by a selection (whole lines; a selection ending at the very start of a line leaves it out). */
function aiRangeLines(r) {
  const bs = blocks();
  const a = r.startContainer === ed ? bs[Math.min(r.startOffset, bs.length - 1)] : aiBlockOf(r.startContainer);
  let b = r.endContainer === ed ? bs[Math.max(0, Math.min(r.endOffset - 1, bs.length - 1))] : aiBlockOf(r.endContainer);
  if (!r.collapsed && b && a && b !== a && r.endContainer !== ed && aiAtStart(b, r.endContainer, r.endOffset)) b = b.previousElementSibling;
  let i0 = bs.indexOf(a), i1 = bs.indexOf(b);
  if (i0 < 0) return null;
  if (i1 < 0) i1 = i0;
  if (i1 < i0) [i0, i1] = [i1, i0];
  return { i0, i1 };
}
let aiLastSel = null;
// Safari moves the selection to the top of the script when a toolbar button or menu item takes the keyboard focus.
// So the selection is only remembered while the script itself has the focus, and it is frozen when the menu opens.
document.addEventListener('selectionchange', () => {
  if (document.activeElement !== ed) return;
  const s = getSelection();
  if (!s.rangeCount) return;
  const r = s.getRangeAt(0);
  if (!ed.contains(r.startContainer) || !ed.contains(r.endContainer)) return;
  aiLastSel = aiRangeLines(r);
});
// Also read the selection straight after the mouse or a key is released in the script (selectionchange can arrive late).
function aiNoteSel() {
  const s = getSelection();
  if (s.rangeCount && ed.contains(s.getRangeAt(0).startContainer) && ed.contains(s.getRangeAt(0).endContainer)) aiLastSel = aiRangeLines(s.getRangeAt(0)) || aiLastSel;
}
ed.addEventListener('mouseup', () => setTimeout(aiNoteSel, 0));
ed.addEventListener('keyup', aiNoteSel);
let aiMenuSel = null, aiFrozenAt = 0;   // the lines selected at the moment the menu button was pressed
function aiFreezeSel() {
  aiFrozenAt = Date.now();
  if (document.activeElement === ed) {
    const s = getSelection();
    if (s.rangeCount && ed.contains(s.getRangeAt(0).startContainer)) aiLastSel = aiRangeLines(s.getRangeAt(0)) || aiLastSel;
  }
  aiMenuSel = aiLastSel ? { i0: aiLastSel.i0, i1: aiLastSel.i1 } : null;
}
function aiCurrentSel() {
  const n = blocks().length;
  let sel = aiMenuSel || aiLastSel || (lastPos ? { i0: lastPos.i, i1: lastPos.i } : { i0: 0, i1: 0 });
  const i0 = Math.max(0, Math.min(sel.i0, n - 1)), i1 = Math.max(i0, Math.min(sel.i1, n - 1));
  return { i0, i1 };
}

/* --- the package --- */
function aiElementLine(type, text, indent) {
  return indent + '[' + AI_LABEL[type] + '] ' + text.replace(/\n/g, '\n' + indent + '    ');
}
function aiBuildPackage(kind, sel, question) {
  if (ai.plan && kind === 'ask') return pvBuildPackage(ai.plan.tab, question);   // v1.48: planning text only, never the screenplay
  const bs = blocks(), ar = state.lang === 'ar';
  const lbl = (en, arT) => ar ? `${en} / ${arT}` : en;
  // the scene(s) the selection is in: from the scene heading before it to the line before the next heading
  let s0 = sel.i0; while (s0 > 0 && typeOf(bs[s0]) !== 'scene') s0--;
  let s1 = sel.i1; while (s1 + 1 < bs.length && typeOf(bs[s1 + 1]) !== 'scene') s1++;
  const inPkg = bs.slice(s0, s1 + 1);
  const scriptDir = ar ? 'rtl' : 'ltr';
  const mixed = inPkg.some(b => { const d = textDir(getText(b)); return d && d !== scriptDir; });
  let language = ar ? 'Arabic / العربية' : 'English';
  if (mixed) language += ar ? ' (contains English lines / فيه أسطر إنجليزية)' : ' (contains Arabic lines)';
  const heads = bs.filter(b => typeOf(b) === 'scene' && getText(b).trim()).map(b => getText(b).trim());
  const many = bs.slice(sel.i0 + 1, sel.i1 + 1).some(b => typeOf(b) === 'scene') ;
  const L = [];
  L.push(kind === 'ask' ? '[Screenplay Editor — Ask]' : '[Screenplay Editor — Rewrite]');
  L.push(lbl('Script title', 'عنوان النص') + ': ' + (state.title.trim() || aiTx().untitled));
  L.push(lbl('Language', 'اللغة') + ': ' + language);
  L.push(lbl('Scene list (headings only)', 'قائمة المشاهد (العناوين فقط)') + ':');
  if (heads.length) heads.forEach((h, i) => L.push(`  ${i + 1}. ${h}`)); else L.push('  (none)');
  L.push((many ? lbl('Current scenes (full text, with element types)', 'المشاهد الحالية (النص كاملاً مع أنواع العناصر)')
               : lbl('Current scene (full text, with element types)', 'المشهد الحالي (النص كاملاً مع أنواع العناصر)')) + ':');
  inPkg.forEach(b => L.push(aiElementLine(typeOf(b), getText(b), '  ')));
  L.push(lbl('Selected passage (with element types)', 'المقطع المحدد (مع أنواع العناصر)') + ':');
  bs.slice(sel.i0, sel.i1 + 1).forEach(b => L.push(aiElementLine(typeOf(b), getText(b), '  ')));
  L.push((kind === 'ask' ? lbl('My question', 'سؤالي') : lbl('My instruction', 'تعليماتي')) + ': ' + question.trim());
  if (kind === 'rewrite') {
    L.push('');
    L.push('This is a creative writing request. Keep the writer\'s style, characters, story facts and dialect.');
    L.push('Return the rewritten passage first, one element per line, each starting with its element label in square brackets. Keep the same language and dialect.');
    L.push('Then write a line containing only ---NOTES--- and, below it, list the main changes, their effect, and any conflict with approved stages or character facts.');
  }
  return L.join('\n');
}

/* --- reading the reply (plain text only; nothing in it is ever run) --- */
function aiParseReply(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const NOTES_RE = /^[\s*_#>`]*-{3}\s*NOTES\s*-{3}[\s*_`]*$/i;
  const at = lines.findIndex(l => NOTES_RE.test(l));
  const body = at < 0 ? lines : lines.slice(0, at);
  const notes = at < 0 ? '' : lines.slice(at + 1).join('\n').trim();
  const out = [];
  body.forEach(line => {
    if (/^\s*(```|~~~)/.test(line) || !line.trim()) return;          // code-block marks and blank lines
    const m = /^\s*(?:[-*•]\s+)?(?:\*\*|__)?\[\s*([^\]]+?)\s*\](?:\*\*|__)?[ \t]?(.*)$/.exec(line);
    const type = m && AI_LABEL_TO_TYPE[m[1].trim().toLowerCase()];
    if (type) out.push({ type, text: m[2].replace(/\s+$/, '') });
    else out.push({ type: 'action', text: line.trim(), unlabeled: true });
  });
  return { blocks: out, notes, hasNotesLine: at >= 0, unlabeled: out.filter(b => b.unlabeled).length };
}
/** Notes may use simple Markdown: show it as readable text without the symbols. Built with text nodes only. */
function aiInline(t, parent) {
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1');                  // [text](link) → text
  const re = /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`|\*([^*\s][^*]*?)\*/g;
  let last = 0, m;
  while ((m = re.exec(t))) {
    parent.appendChild(document.createTextNode(t.slice(last, m.index)));
    let node;
    if (m[1] || m[2]) { node = document.createElement('b'); node.textContent = m[1] || m[2]; }
    else if (m[3]) node = document.createTextNode(m[3]);
    else { node = document.createElement('i'); node.textContent = m[4]; }
    parent.appendChild(node);
    last = re.lastIndex;
  }
  parent.appendChild(document.createTextNode(t.slice(last)));
}
function aiRenderNotes(md, el) {
  el.textContent = '';
  let list = null, kind = '';
  md.split('\n').forEach(line => {
    const l = line.trim().replace(/^>\s?/, '');
    if (!l || /^(```|~~~)/.test(l) || /^([-*_])(\s*\1){2,}$/.test(l)) { list = null; return; }
    let m = /^[-*•+]\s+(.*)$/.exec(l), ord = false;
    if (!m) { m = /^\d+[.)]\s+(.*)$/.exec(l); ord = !!m; }
    if (m) {
      const want = ord ? 'ol' : 'ul';
      if (!list || kind !== want) { list = document.createElement(want); kind = want; el.appendChild(list); }
      const li = document.createElement('li'); li.dir = 'auto'; aiInline(m[1], li); list.appendChild(li);
      return;
    }
    list = null;
    const p = document.createElement('p'); p.dir = 'auto';
    const h = /^#{1,6}\s+(.*)$/.exec(l);
    if (h) { const b = document.createElement('b'); aiInline(h[1], b); p.appendChild(b); } else aiInline(l, p);
    el.appendChild(p);
  });
}

/* --- showing lines --- */
function aiLineRow(b) {
  const row = document.createElement('div');
  row.className = 'ai-line ' + b.type + (b.unlabeled ? ' unlabeled' : '');
  const tag = document.createElement('span');
  tag.className = 'ai-type';
  tag.textContent = b.unlabeled ? aiTx().noLabel : tx().types[b.type];
  const txt = document.createElement('div');
  txt.className = 'ai-text';
  txt.textContent = b.text;
  const d = textDir(b.text);
  txt.dir = d || 'auto';
  if (d === 'rtl') txt.lang = 'ar';
  row.append(tag, txt);
  return row;
}
function aiFillLines(el, list) {
  el.textContent = '';
  if (!list.length) { const p = document.createElement('div'); p.className = 'ai-empty'; p.textContent = '—'; el.appendChild(p); return; }
  list.forEach(b => el.appendChild(aiLineRow(b)));
}
const aiSelData = sel => blocks().slice(sel.i0, sel.i1 + 1).map(b => ({ type: typeOf(b), text: getText(b) }));

/* --- the panel --- */
function aiShow(mode) {
  ai.mode = mode;
  aiPanel.classList.toggle('wide', mode === 'compare');
  ['aiCompose', 'aiPasteBox', 'aiCompareBox'].forEach(id => { $ai(id).hidden = true; });
  fitPanel();
  aiPanel.hidden = false;
  aiRender();
}
function aiRender() {
  const A = aiTx(), mode = ai.mode;
  if (!mode) return;
  $ai('aiTitle').textContent = { ask: A.askTitle, rewrite: A.rewriteTitle, paste: A.pasteTitle, compare: A.compareTitle }[mode];
  if ((mode === 'ask' || mode === 'rewrite') && ai.plan) {           // v1.48: Ask about a logline or synopsis
    $ai('aiCompose').hidden = false;
    const PL = pvTx(), t = PL[ai.plan.tab], text = state.planning[ai.plan.tab];
    $ai('aiComposeIntro').textContent = PL.askIntro(t.name);
    $ai('aiSelHd').textContent = t.lbl + ' (' + pvCountText(ai.plan.tab, text, PL) + ')';
    const box = $ai('aiSelLines'); box.textContent = '';
    const d = document.createElement('div'); d.className = 'ai-text pv-ai-text'; d.dir = 'auto'; d.textContent = text.trim() ? text : '—';
    box.appendChild(d);
  } else if (mode === 'ask' || mode === 'rewrite') {
    $ai('aiCompose').hidden = false;
    const rows = aiSelData(ai.sel);
    $ai('aiComposeIntro').textContent = mode === 'ask' ? A.askIntro : A.rewriteIntro;
    $ai('aiSelHd').textContent = A.selHd(rows.length);
    aiFillLines($ai('aiSelLines'), rows);
  }
  if (mode === 'ask' || mode === 'rewrite') {
    $ai('aiQuestionLbl').textContent = mode === 'ask' ? A.qLbl : A.iLbl;
    $ai('aiQuestion').placeholder = mode === 'ask' ? A.qPh : A.iPh;
    $ai('aiCancel').textContent = A.cancel;
    $ai('aiCopy').textContent = ai.copied ? A.copyAgain : A.copy;
    $ai('aiToPaste').textContent = A.toPaste;
    $ai('aiToPaste').hidden = !(mode === 'rewrite' && ai.copied);
    aiUpdateSize();
    $ai('aiCopy').disabled = !$ai('aiQuestion').value.trim() || (!!ai.plan && !state.planning[ai.plan.tab].trim());
  } else if (mode === 'paste') {
    $ai('aiPasteBox').hidden = false;
    $ai('aiPasteIntro').textContent = ai.pending ? A.pasteIntro : A.pasteNone;
    $ai('aiReply').hidden = !ai.pending;
    $ai('aiCompare').hidden = !ai.pending;
    $ai('aiCompare').textContent = A.compare;
    $ai('aiPasteCancel').textContent = A.cancel;
    let prev = $ai('aiPendingLines');
    if (!prev) { prev = document.createElement('div'); prev.id = 'aiPendingLines'; prev.className = 'ai-lines'; $ai('aiPasteIntro').after(prev); }
    prev.hidden = !ai.pending;
    if (ai.pending) aiFillLines(prev, ai.pending.orig);
  } else if (mode === 'compare') {
    $ai('aiCompareBox').hidden = false;
    const p = ai.parsed, w = $ai('aiWarnings');
    w.textContent = '';
    const warn = t => { const el = document.createElement('p'); el.textContent = t; w.appendChild(el); };
    if (!p.hasNotesLine) warn(A.warnNoNotes);
    if (p.unlabeled) warn(A.warnUnlabeled(p.unlabeled));
    $ai('aiOrigHd').textContent = A.origHd;
    $ai('aiSuggHd').textContent = A.suggHd;
    aiFillLines($ai('aiOrig'), ai.pending.orig);
    aiFillLines($ai('aiSugg'), p.blocks);
    $ai('aiNotesHd').textContent = A.notesHd;
    $ai('aiNotes').dataset.empty = A.noNotes;
    aiRenderNotes(p.notes, $ai('aiNotes'));
    $ai('aiBack').textContent = A.back;
    $ai('aiReject').textContent = A.reject;
    $ai('aiAccept').textContent = A.accept;
  }
}
function aiUpdateSize() {
  if (ai.mode !== 'ask' && ai.mode !== 'rewrite') return;
  const A = aiTx(), pkg = aiBuildPackage(ai.mode, ai.sel, $ai('aiQuestion').value);
  const words = pkg.split(/\s+/).filter(Boolean).length, long = pkg.length > 30000;
  const el = $ai('aiSize');
  el.textContent = (ai.plan ? pvTx().size(words, pkg.length, pvTx()[ai.plan.tab].name) : A.size(words, pkg.length)) + (long ? A.long : '');
  el.classList.toggle('long', long);
}
/** The Copy button works only when a question (Ask) or an instruction (Rewrite) has been typed.
    Changing the text after copying clears the "Copied" note, because the new text has not been copied yet. */
function aiCheckQuestion(fromInput) {
  if (ai.mode !== 'ask' && ai.mode !== 'rewrite') return;
  const A = aiTx(), empty = !$ai('aiQuestion').value.trim();
  const noPlan = !!ai.plan && !state.planning[ai.plan.tab].trim();     // v1.48: nothing to ask about yet
  $ai('aiCopy').disabled = empty || noPlan;
  if (noPlan) aiStatus(pvTx().needText(pvTx()[ai.plan.tab].name));
  else if (empty) aiStatus(ai.mode === 'ask' ? A.needQ : A.needI);
  else if (fromInput) aiStatus('');
}
function aiStatus(text, ok) {
  const el = $ai('aiStatus');
  el.textContent = text || '';
  el.classList.toggle('ok', !!ok);
}
function aiOpen(kind) {
  setAiMenu(false);
  ai.plan = null;
  if (kind === 'paste') { aiShow('paste'); (ai.pending ? $ai('aiReply') : $ai('aiPasteCancel')).focus(); return; }
  ai.sel = aiCurrentSel();
  aiMenuSel = null;
  ai.copied = false;
  $ai('aiQuestion').value = '';
  $ai('aiPackage').hidden = true;
  aiStatus('');
  aiShow(kind);
  aiCheckQuestion(false);
  $ai('aiQuestion').focus();
}
function aiClose() {
  aiPanel.hidden = true;
  ai.mode = null;
  if (ai.plan) {                               // v1.48: back to the planning text it was opened from
    const tab = ai.plan.tab; ai.plan = null;
    const ta = document.getElementById('pvText-' + tab);
    if (pvIsOpen() && ta) { ta.focus(); return; }
  }
  ed.focus();
  if (lastPos) setCaretPos(lastPos);
}
/** v1.48: Ask about the logline or synopsis: the same panel, with the question filled in (editable). */
function aiOpenPlan(tab) {
  if (!PV_TABS.includes(tab)) return;
  setAiMenu(false);
  ai.plan = { tab };
  ai.sel = null;
  ai.copied = false;
  $ai('aiQuestion').value = pvTx()[tab].q;
  $ai('aiPackage').hidden = true;
  aiStatus('');
  aiShow('ask');
  aiCheckQuestion(false);
  $ai('aiQuestion').focus();
}
async function aiCopy() {
  const A = aiTx(), q = $ai('aiQuestion').value;
  if (!q.trim()) { aiStatus(A.needText); $ai('aiQuestion').focus(); return; }
  if (ai.plan && !state.planning[ai.plan.tab].trim()) return;
  const pkg = aiBuildPackage(ai.mode, ai.sel, q);
  if (ai.mode === 'rewrite') {
    const els = blocks().slice(ai.sel.i0, ai.sel.i1 + 1);
    ai.pending = { els, orig: els.map(b => ({ type: typeOf(b), text: getText(b) })) };
  }
  const box = $ai('aiPackage');
  box.value = pkg;
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(pkg); ok = true; }
  } catch { ok = false; }
  if (!ok) {                                   // older route: copy from the text box itself
    box.hidden = false; box.focus(); box.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
  }
  ai.copied = true;
  aiRender();
  if (ok) { box.hidden = true; aiStatus(ai.mode === 'ask' ? A.copiedAsk : A.copiedRewrite, true); }
  else { box.hidden = false; box.focus(); box.select(); aiStatus(A.copyFail); }
}
function aiCompare() {
  const A = aiTx(), raw = $ai('aiReply').value, err = $ai('aiPasteErr');
  err.textContent = '';
  if (!raw.trim()) { err.textContent = A.replyEmpty; return; }
  if (/^\s*\[Screenplay Editor — (Ask|Rewrite)\]/.test(raw)) { err.textContent = A.replyIsPackage; return; }
  const p = aiParseReply(raw);
  if (!p.blocks.length || p.blocks.every(b => b.unlabeled && !b.text)) { err.textContent = A.replyUnreadable; return; }
  ai.parsed = p;
  aiShow('compare');
  $ai('aiAccept').focus();
}
/** Where the original lines are now: the same lines if untouched, otherwise one exact match elsewhere in the script. */
function aiFindOriginal() {
  const p = ai.pending, els = p.els;
  const inPlace = els.every(e => e.parentNode === ed) && els.every((e, k) => k === 0 || els[k - 1].nextElementSibling === e);
  if (inPlace) {
    const same = els.every((e, k) => typeOf(e) === p.orig[k].type && getText(e) === p.orig[k].text);
    return { els, same };
  }
  // the lines were rebuilt (for example by Undo): look for the same lines by their text
  const bs = blocks(), n = p.orig.length, hits = [];
  for (let j = 0; j + n <= bs.length; j++) {
    if (p.orig.every((o, k) => typeOf(bs[j + k]) === o.type && getText(bs[j + k]) === o.text)) hits.push(j);
  }
  return hits.length === 1 ? { els: bs.slice(hits[0], hits[0] + n), same: true } : null;
}
function aiAccept() {
  const A = aiTx(), found = aiFindOriginal();
  if (!found) { alert(A.cantFind); return; }
  if (!found.same && !confirm(A.changedSince)) return;
  snapshotNow();                                         // the state before: one Undo returns here
  const first = found.els[0];
  // v1.47: rewritten scene headings keep the hidden ids of the ones they replace, in order (beat assignments stay)
  const oldSids = found.els.filter(e => typeOf(e) === 'scene' && e.dataset.sid).map(e => e.dataset.sid);
  let sk = 0;
  const made = ai.parsed.blocks.map(b => makeBlock(b.type, b.text, b.type === 'scene' ? oldSids[sk++] : ''));
  made.forEach(nb => first.before(nb));
  found.els.forEach(e => e.remove());
  ai.pending = null; ai.parsed = null;
  $ai('aiReply').value = '';
  aiClose();
  const last = made[made.length - 1];
  setCaret(last, getText(last).length);
  lastPos = getCaretPos();
  reveal(last);
  changed(true);                                         // records the new state, autosaves, refreshes scenes/characters/numbers
  const info = document.getElementById('savedInfo');
  setTimeout(() => { info.textContent = A.accepted; }, 800);
  setTimeout(() => { if (info.textContent === A.accepted) info.textContent = tx().saved; }, 6000);
}
function aiLabels() {
  const A = aiTx();
  btnAi.querySelector('[data-ui=aiBtn]').textContent = A.btn;
  btnAi.title = A.tip;
  aiMenu.setAttribute('aria-label', A.btn);
  aiMenu.querySelector('[data-ai=ask] b').textContent = A.ask;
  aiMenu.querySelector('[data-ai=ask] small').textContent = A.askNote;
  aiMenu.querySelector('[data-ai=rewrite] b').textContent = A.rewrite;
  aiMenu.querySelector('[data-ai=rewrite] small').textContent = A.rewriteNote;
  aiMenu.querySelector('[data-ai=paste] b').textContent = A.paste;
  aiMenu.querySelector('[data-ai=paste] small').textContent = A.pasteNote;
  $ai('aiX').setAttribute('aria-label', A.closeLbl); $ai('aiX').title = A.closeLbl;
  aiRender();
}
// The menu (same behaviour as Export). The button keeps the selection in the script.
function setAiMenu(open, focusFirst) {
  aiMenu.hidden = !open;
  btnAi.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open && focusFirst) aiMenu.querySelector('button').focus();
}
btnAi.addEventListener('mousedown', e => { e.preventDefault(); if (aiMenu.hidden) aiFreezeSel(); });
btnAi.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && aiMenu.hidden) aiFreezeSel(); });
aiMenu.addEventListener('mousedown', e => e.preventDefault());
btnAi.onclick = () => { if (aiMenu.hidden && Date.now() - aiFrozenAt > 1000) aiFreezeSel(); setAiMenu(aiMenu.hidden, true); };
aiMenu.addEventListener('click', e => { const it = e.target.closest('[data-ai]'); if (it) aiOpen(it.dataset.ai); });
aiMenu.addEventListener('keydown', e => {
  const items = [...aiMenu.querySelectorAll('button')], k = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(k + 1) % items.length].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); items[(k - 1 + items.length) % items.length].focus(); }
  else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
  else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setAiMenu(false); btnAi.focus(); }
  else if (e.key === 'Tab') setAiMenu(false);
});
document.addEventListener('mousedown', e => { if (!aiMenu.hidden && !e.target.closest('#aiWrap')) setAiMenu(false); });
$ai('aiQuestion').addEventListener('input', () => { aiUpdateSize(); aiCheckQuestion(true); });
$ai('aiQuestion').addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) { e.preventDefault(); aiCopy(); }
});
$ai('aiCopy').onclick = aiCopy;
$ai('aiCancel').onclick = aiClose;
$ai('aiX').onclick = aiClose;
$ai('aiToPaste').onclick = () => { aiShow('paste'); $ai('aiReply').focus(); };
$ai('aiPasteCancel').onclick = aiClose;
$ai('aiCompare').onclick = aiCompare;
$ai('aiBack').onclick = () => { aiShow('paste'); $ai('aiReply').focus(); };
$ai('aiReject').onclick = () => { ai.parsed = null; aiClose(); };
$ai('aiAccept').onclick = aiAccept;
aiPanel.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); aiClose(); }
});
window.addEventListener('resize', () => { if (!aiPanel.hidden) fitPanel(); });

/* ===================== STRUCTURE VIEW ===================== */
// v1.47 (Structure_View_Feature.md): shows the script's scenes on a structural model, drawn by the editor itself
// (no AI, no internet, no outside drawing code).
//  - Timeline: Syd Field's Paradigm (acts 25% · 50% · 25%, plot points, pinches, midpoint), one mark per scene.
//  - Beat board: the Master Prompt's 12 beats (default), its 10-beat short-film model, or Save the Cat (optional lens).
//    The writer assigns scenes to beats by hand (drag, or the "Assign to beat" menu). Nothing is assigned automatically.
// It never edits the script. Assignments are separate data (state.structure), linked to scene headings by their hidden
// ids; they are saved in autosave, drafts and the .screenplay file and never exported. Positions come from the pages on
// screen, so they are approximate.
const SV_MODELS = {        // [English, Arabic]; Arabic names approved by Dr. Alardawi (11 Dec 2026)
  '12': [['Opening image', 'الصورة الافتتاحية'], ['Theme', 'طرح الثيمة'], ['Setup', 'التمهيد'],
         ['Inciting incident', 'الحدث المحفّز'], ['Debate', 'التردّد'], ['Entry into Act II', 'الدخول إلى الفصل الثاني'],
         ['Developing conflict', 'تطوّر الصراع'], ['Midpoint / major turning point', 'نقطة المنتصف / نقطة التحوّل الكبرى'],
         ['Escalation', 'التصعيد'], ['Low point', 'لحظة الانكسار'], ['Climax and resolution', 'الذروة والحل'],
         ['Ending / final image', 'النهاية / الصورة الختامية']],
  '10': [['Opening Image', 'الصورة الافتتاحية'], ['Setup', 'التمهيد'], ['Statement of Theme', 'طرح الثيمة'],
         ['Inciting Incident', 'الحدث المحفّز'], ['Debate', 'التردّد'], ['Midpoint', 'نقطة المنتصف'],
         ['Low Point', 'لحظة الانكسار'], ['Climax', 'الذروة'], ['Finale / Resolution', 'الخاتمة / الحل'],
         ['Final Image', 'الصورة الختامية']],
  stc:  [['Opening Image', 'الصورة الافتتاحية'], ['Theme Stated', 'التصريح بالثيمة'], ['Set-Up', 'الإعداد'],
         ['Catalyst', 'المحفّز'], ['Debate', 'التردّد'], ['Break into Two', 'الانطلاق إلى الفصل الثاني'],
         ['B Story', 'القصة الفرعية ب'], ['Fun and Games', 'وعد الفرضية'], ['Midpoint', 'نقطة المنتصف'],
         ['Bad Guys Close In', 'اشتداد الخناق'], ['All Is Lost', 'ضاع كل شيء'], ['Dark Night of the Soul', 'ليلة الروح المظلمة'],
         ['Break into Three', 'الانطلاق إلى الفصل الثالث'], ['Finale', 'الختام'], ['Final Image', 'الصورة الختامية']]
};
const SV_MODEL_IDS = ['12', '10', 'stc'];
const SV_ACTS = [{ w: 25, n: ['Act I — Setup', 'الفصل الأول — البداية'] },
                 { w: 50, n: ['Act II — Confrontation', 'الفصل الثاني — المواجهة'] },
                 { w: 25, n: ['Act III — Resolution', 'الفصل الثالث — الحل'] }];
// Guide marks: plot points, midpoint (Supplementary Reference §2.6); pinch positions ≈37% / ≈62% from the feature spec
const SV_GUIDES = [{ at: 0.25, n: ['Plot Point I', 'نقطة الحبكة الأولى'] }, { at: 0.37, n: ['Pinch I', 'نقطة الضغط الأولى'] },
                   { at: 0.50, n: ['Midpoint', 'نقطة المنتصف'] }, { at: 0.62, n: ['Pinch II', 'نقطة الضغط الثانية'] },
                   { at: 0.75, n: ['Plot Point II', 'نقطة الحبكة الثانية'] }];
const SV_T = {
  en: {
    btn: 'Structure', tip: 'Structure view: see the scenes on a timeline or a beat board (the script never changes)',
    title: 'Structure', back: 'Back to script', timeline: 'Timeline', board: 'Beat board', model: 'Model',
    models: { '12': '12 beats (default)', '10': '10 beats (short film)', stc: 'Save the Cat (15 beats) — optional lens' },
    print: 'Print this view', tipPrint: 'Print this view, or save it as a PDF in the print window',
    tlNote: (p, min) => `${p} page${p === 1 ? '' : 's'} · ${min} (approximate). Scene positions are estimates from the pages on screen. For short films, the proportions matter, not the page numbers.`,
    bdNote: 'Drag a scene onto a beat, or use “Assign to beat”. A scene can belong to more than one beat, and a beat can hold several scenes. The script itself never changes.',
    noScenes: 'No scene headings yet. Add scene headings to the script to see them here.',
    guidesHd: 'Guide marks (Syd Field’s Paradigm)', guidesNote: 'Guidelines, not rules. Is the nearest scene really a turning point?',
    nearest: 'Nearest scene', scenesHd: 'Scenes on the timeline', colScene: 'Scene', colPage: 'Page', colPos: 'Position', colAct: 'Act',
    acts: ['I', 'II', 'III'], scenes: 'Scenes', assign: 'Assign to beat', empty: 'No scene yet', beatsTag: 'Beats',
    sceneTip: (n, t, p, pct) => `Scene ${n}: ${t} — page ${p}, ${pct}%`,
    remove: (n, b) => `Remove scene ${n} from “${b}”`,
    added: (n, b) => `Scene ${n} added to “${b}”.`, removed: (n, b) => `Scene ${n} removed from “${b}”.`,
    printHead: (t, d) => `${t} — ${d}`, untitled: 'Untitled script', dragTip: 'Drag onto a beat, or use Assign to beat'
  },
  ar: {
    btn: 'البنية', tip: 'عرض البنية: المشاهد على خط زمني أو لوحة نقاط درامية (النص لا يتغير أبداً)',
    title: 'البنية', back: 'العودة إلى النص', timeline: 'الخط الزمني', board: 'لوحة النقاط الدرامية', model: 'النموذج',
    models: { '12': '12 نقطة (الافتراضي)', '10': '10 نقاط (فيلم قصير)', stc: 'نموذج بليك سنايدر «أنقذ القطة» (15 نقطة) — عدسة اختيارية' },
    print: 'طباعة هذا العرض', tipPrint: 'طباعة هذا العرض، أو حفظه PDF من نافذة الطباعة',
    tlNote: (p, min) => `${arCount(p, AR_N.page)} · ${min} (تقديري). مواضع المشاهد تقديرية من الصفحات على الشاشة. في الأفلام القصيرة تهمّ النِّسَب لا أرقام الصفحات.`,
    bdNote: 'اسحب المشهد إلى نقطة درامية، أو استخدم «تعيين إلى نقطة». يمكن أن ينتمي المشهد إلى أكثر من نقطة، وأن تضم النقطة عدة مشاهد. النص نفسه لا يتغير أبداً.',
    noScenes: 'لا توجد عناوين مشاهد بعد. أضف عناوين المشاهد في النص لتظهر هنا.',
    guidesHd: 'العلامات الإرشادية (نموذج سيد فيلد)', guidesNote: 'إرشادات تقريبية، لا قواعد. هل أقرب مشهد هو فعلاً نقطة تحوّل؟',
    nearest: 'أقرب مشهد', scenesHd: 'المشاهد على الخط الزمني', colScene: 'المشهد', colPage: 'الصفحة', colPos: 'الموضع', colAct: 'الفصل',
    acts: ['الأول', 'الثاني', 'الثالث'], scenes: 'المشاهد', assign: 'تعيين إلى نقطة', empty: 'لا مشهد بعد', beatsTag: 'النقاط',
    sceneTip: (n, t, p, pct) => `المشهد ${n}: ${t} — صفحة ${p}، ${pct}%`,
    remove: (n, b) => `إزالة المشهد ${n} من «${b}»`,
    added: (n, b) => `أُضيف المشهد ${n} إلى «${b}».`, removed: (n, b) => `أُزيل المشهد ${n} من «${b}».`,
    printHead: (t, d) => `${t} — ${d}`, untitled: 'نص بلا عنوان', dragTip: 'اسحبه إلى نقطة درامية، أو استخدم تعيين إلى نقطة'
  }
};
const svTx = () => SV_T[state.lang];
/** A beat or label name: English only in English; Arabic with the English in brackets in Arabic, e.g. «المحفّز (Catalyst)». */
function svName(n) { return state.lang === 'ar' ? `${esc(n[1])} <bdi dir="ltr">(${esc(n[0])})</bdi>` : esc(n[0]); }
function svPlain(n) { return state.lang === 'ar' ? `${n[1]} (${n[0]})` : n[0]; }

/** Structure data from a saved script, checked so a damaged or edited file cannot break the editor. Old files: empty. */
function readStructure(s) {
  const out = { mode: 'timeline', model: '12', assign: { '12': {}, '10': {}, stc: {} } };
  if (!s || typeof s !== 'object') return out;
  if (s.mode === 'board') out.mode = 'board';
  if (SV_MODEL_IDS.includes(s.model)) out.model = s.model;
  SV_MODEL_IDS.forEach(m => {
    const a = s.assign && s.assign[m];
    if (!a || typeof a !== 'object') return;
    Object.keys(a).forEach(k => {
      const n = +k;
      if (!(Number.isInteger(n) && n >= 1 && n <= SV_MODELS[m].length) || !Array.isArray(a[k])) return;
      const ids = [...new Set(a[k].map(okSid).filter(Boolean))];
      if (ids.length) out.assign[m][n] = ids;
    });
  });
  return out;
}
/** What is saved: assignments of scenes that still exist (a deleted scene's assignments are dropped). */
function svDocData() {
  const S = state.structure || readStructure(null);
  const live = new Set(blocks().filter(b => typeOf(b) === 'scene' && b.dataset.sid).map(b => b.dataset.sid));
  const assign = {};
  SV_MODEL_IDS.forEach(m => {
    const a = {};
    Object.keys(S.assign[m]).forEach(k => { const ids = S.assign[m][k].filter(id => live.has(id)); if (ids.length) a[k] = ids; });
    assign[m] = a;
  });
  return { mode: S.mode, model: S.model, assign };
}

/* --- keeping scene ids steady while the script is edited --- */
// The editor has no "move scene" command: a scene is moved by cutting and pasting, which makes a new heading line.
// While the page is open, the last text of every scene id is remembered. When a new heading appears whose text matches
// a scene that has disappeared, it takes back that scene's id (and so its beat assignments).
let sidText = Object.create(null);
function svReset() { sidText = Object.create(null); svKey = ''; }
// When the browser deletes a selection over several lines, it keeps the FIRST line's element and moves the rest of the
// last line into it. If the selection began at the very start of a line, that element really holds the last line now,
// so it takes the last line's scene id (otherwise a scene's beats would pass to the next scene).
function svSelSpan() {
  const s = getSelection();
  if (!s.rangeCount || s.isCollapsed) return null;
  const r = s.getRangeAt(0);
  const blk = n => { while (n && n.parentNode !== ed) n = n.parentNode; return n && n.parentNode === ed ? n : null; };
  const a = r.startContainer === ed ? ed.children[r.startOffset] : blk(r.startContainer);
  const z = r.endContainer === ed ? ed.children[r.endOffset - 1] : blk(r.endContainer);
  if (!a || !z || a === z) return null;
  let atStart = true;
  try { const pre = document.createRange(); pre.selectNodeContents(a); pre.setEnd(r.startContainer, r.startOffset); atStart = !pre.toString().length; } catch { /* keep true */ }
  return { a, z, atStart, zSid: typeOf(z) === 'scene' ? (z.dataset.sid || '') : '' };
}
function svAfterDelete(m) {
  if (!m || m.a.parentNode !== ed || m.z.parentNode === ed || !m.atStart) return;
  if (m.zSid) m.a.dataset.sid = m.zSid;
  else if (typeOf(m.a) === 'scene') m.a.dataset.sid = newSid();
}
let svPend = null;
ed.addEventListener('beforeinput', e => {
  svPend = (e.inputType.startsWith('delete') || e.inputType.startsWith('insertText') || e.inputType === 'insertReplacementText') ? svSelSpan() : null;
});
ed.addEventListener('input', () => { if (svPend) { svAfterDelete(svPend); svPend = null; } });
function svSync() {
  const seen = new Set(), live = [];
  let fixed = false;
  blocks().forEach(b => {
    if (typeOf(b) !== 'scene') return;
    let id = b.dataset.sid;
    if (!id || seen.has(id)) { id = b.dataset.sid = newSid(); fixed = true; }    // missing or doubled id
    seen.add(id);
    live.push({ b, id, text: getText(b).trim() });
  });
  live.forEach(sc => {
    const old = sidText[sc.id];
    if (!sc.text || old === sc.text) return;
    if (old !== undefined && old !== '') return;              // a known heading being edited keeps its id
    const orphan = Object.keys(sidText).find(o => !seen.has(o) && sidText[o] === sc.text);
    if (!orphan) return;
    seen.delete(sc.id); seen.add(orphan);
    sc.b.dataset.sid = sc.id = orphan; fixed = true;
  });
  live.forEach(sc => { sidText[sc.id] = sc.text; });
  if (fixed) svFixUndoTop();
  if (svIsOpen()) svRender();
}
/** After an id was repaired, the last Undo step holds the same text with the old id: update it, so Undo has no empty step. */
function svFixUndoTop() {
  if (hist.timer) return;
  const top = hist.stack[hist.idx];
  if (!top) return;
  const now = JSON.stringify(docBlocks());
  const plain = j => JSON.stringify(JSON.parse(j).map(b => [b.type, b.text]));
  if (plain(top.json) === plain(now)) top.json = now;
}

/* --- the view --- */
const svEl = document.getElementById('structView');
const btnStructure = document.getElementById('btnStructure');
const svMenu = document.createElement('div');          // the "Assign to beat" menu, shared by all scene cards
svMenu.className = 'sv-menu'; svMenu.id = 'svMenu'; svMenu.setAttribute('role', 'menu'); svMenu.hidden = true;
svEl.appendChild(svMenu);
let svKey = '', svBack = null, svMenuFor = '';
function svIsOpen() { return !svEl.hidden; }
function svFocus() { document.getElementById('svTitle').focus({ preventScroll: true }); }

function svOpen() {
  if (svIsOpen()) return;
  svBack = pvIsOpen() ? pvHandOver() : { y: window.scrollY, pos: lastPos };   // v1.48: one view at a time
  svEl.hidden = false;
  document.body.classList.add('sv-open');
  btnStructure.classList.add('on'); btnStructure.setAttribute('aria-pressed', 'true');
  paginate();                                    // fresh positions (the pages stay in place, out of sight)
  svRender(true);
  window.scrollTo(0, 0);
  svFocus();
}
/** Back to the script. jumping=true: the caller puts the cursor on a scene itself. */
function svClose(jumping) {
  if (!svIsOpen()) return;
  svCloseMenu(false);
  svEl.hidden = true;
  document.body.classList.remove('sv-open');
  btnStructure.classList.remove('on'); btnStructure.setAttribute('aria-pressed', 'false');
  refresh();
  if (jumping) return;
  const back = svBack;
  ed.focus({ preventScroll: true });
  if (back && back.pos) { setCaretPos(back.pos); lastPos = back.pos; }
  window.scrollTo(0, back ? back.y : 0);
}
btnStructure.onclick = () => svIsOpen() ? svClose() : svOpen();

/** The scenes in script order, with number, page and position (0 to 1) in the script. */
function svScenes() {
  const out = [], len = scriptLen > 0 ? scriptLen : 1;
  let k = 0;
  blocks().forEach((b, i) => {
    if (typeOf(b) !== 'scene') return;
    k++;
    const pos = Math.min(Math.max((posOfBlock[i] || 0) / len, 0), 1);
    out.push({ i, id: b.dataset.sid, text: getText(b).trim(), num: state.sceneNumbers ? (b.dataset.num || String(k)) : String(k),
               page: pageOfBlock[i] || 1, pos, pct: Math.round(pos * 100) });
  });
  return out;
}
function svSceneHtml(s) {
  const t = s.text || tx().untitled;
  return `<span class="sv-num">${esc(s.num)}.</span><span class="sv-st${textDir(t) === 'rtl' ? ' ar' : ''}" dir="auto">${esc(t)}</span>` +
         `<span class="sv-pg">${tx().pageShort(s.page)}</span>`;
}
/** A percentage kept left to right inside Arabic text (≈25%, not %25≈). */
const svPct = (n, approx) => `<bdi dir="ltr">${approx ? '≈' : ''}${n}%</bdi>`;
function svActOf(pos) { return pos < 0.25 ? 0 : pos < 0.75 ? 1 : 2; }

function svTimelineHtml(sc) {
  const L = svTx(), W = Math.max(document.getElementById('svTimeline').clientWidth, 680);
  const lab = (g, k) => `<div class="tl-lab" style="inset-inline-start:${g.at * 100}%">${svName(g.n)} <small>${svPct(Math.round(g.at * 100), true)}</small></div>`;
  const top = SV_GUIDES.filter((g, k) => k % 2 === 0).map(lab).join('');
  const low = SV_GUIDES.filter((g, k) => k % 2 === 1).map(lab).join('');
  const lines = SV_GUIDES.map(g => `<div class="tl-gl" style="inset-inline-start:${g.at * 100}%"></div>`).join('');
  const acts = SV_ACTS.map((a, k) => `<div class="tl-act a${k + 1}" style="flex:${a.w} 1 0"><span>${svName(a.n)}</span></div>`).join('');
  const rows = [];                                  // scene numbers in up to 3 rows so they do not overlap
  const marks = sc.map(s => {
    const x = s.pos * W;
    let r = rows.findIndex(last => x - last >= 22);
    if (r === -1 && rows.length < 3) r = rows.length;
    if (r !== -1) rows[r] = x;
    const tip = L.sceneTip(s.num, s.text || tx().untitled, s.page, s.pct);
    return `<button type="button" class="tl-mark" style="inset-inline-start:${s.pos * 100}%" data-go="${s.id}" aria-label="${esc(tip)}" data-tip="${esc(tip)}">` +
           (r === -1 ? '' : `<span class="tl-n r${r}">${esc(s.num)}</span>`) + `</button>`;
  }).join('');
  const nearest = g => sc.reduce((best, s) => !best || Math.abs(s.pos - g.at) < Math.abs(best.pos - g.at) ? s : best, null);
  const guides = SV_GUIDES.map(g => {
    const s = nearest(g);
    return `<li><b>${svName(g.n)}</b> <span class="sv-muted">${svPct(Math.round(g.at * 100), true)}</span>` +
      `<div class="tl-near"><span class="sv-muted">${L.nearest}:</span> <button type="button" class="sv-go" data-go="${s.id}">${svSceneHtml(s)}</button>` +
      ` <span class="sv-muted">${svPct(s.pct)}</span></div></li>`;
  }).join('');
  const table = sc.map(s => `<tr><td><button type="button" class="sv-go" data-go="${s.id}">${svSceneHtml(s)}</button></td>` +
    `<td>${s.page}</td><td>${svPct(s.pct)}</td><td>${L.acts[svActOf(s.pos)]}</td></tr>`).join('');
  return `<div class="tl-scroll"><div class="tl">
      <div class="tl-labels top">${top}</div>
      <div class="tl-band"><div class="tl-acts">${acts}</div><div class="tl-lane">${marks}</div>${lines}</div>
      <div class="tl-labels low">${low}</div>
    </div></div>
    <h3 class="sv-h3">${L.guidesHd}</h3>
    <p class="sv-muted sv-q">${L.guidesNote}</p>
    <ol class="tl-guides">${guides}</ol>
    <h3 class="sv-h3">${L.scenesHd} <span class="sv-muted">(${sc.length})</span></h3>
    <table class="tl-table"><thead><tr><th>${L.colScene}</th><th>${L.colPage}</th><th>${L.colPos}</th><th>${L.colAct}</th></tr></thead>
    <tbody>${table}</tbody></table>`;
}

function svBoardHtml(sc) {
  const L = svTx(), m = state.structure.model, beats = SV_MODELS[m], A = state.structure.assign[m];
  const byId = new Map(sc.map(s => [s.id, s]));
  const strip = sc.map(s => {
    const tags = beats.map((b, k) => k + 1).filter(n => (A[n] || []).includes(s.id));
    return `<li class="bd-scene" draggable="true" data-sid="${s.id}" title="${esc(L.dragTip)}">
      <button type="button" class="sv-go" data-go="${s.id}">${svSceneHtml(s)}</button>
      <div class="bd-foot"><span class="bd-tags">${tags.length ? `${L.beatsTag}: ${tags.join(state.lang === 'ar' ? '، ' : ', ')}` : ''}</span>
      <button type="button" class="bd-assign" data-assign="${s.id}" aria-haspopup="menu" aria-expanded="false" aria-controls="svMenu">${L.assign} ▾</button></div></li>`;
  }).join('');
  const cards = beats.map((b, k) => {
    const n = k + 1, ids = (A[n] || []).filter(id => byId.has(id)).sort((x, y) => byId.get(x).i - byId.get(y).i);
    const chips = ids.map(id => { const s = byId.get(id);
      return `<li class="bd-chip" draggable="true" data-sid="${id}"><button type="button" class="sv-go" data-go="${id}">${svSceneHtml(s)}</button>` +
        `<button type="button" class="bd-x" data-un="${id}" data-n="${n}" aria-label="${esc(L.remove(s.num, svPlain(b)))}" title="${esc(L.remove(s.num, svPlain(b)))}">&times;</button></li>`; }).join('');
    return `<li class="bd-beat${ids.length ? '' : ' is-empty'}" data-beat="${n}">
      <div class="bd-bh"><span class="bd-bn">${n}</span><span class="bd-name">${svName(b)}</span></div>
      ${ids.length ? `<ul class="bd-in">${chips}</ul>` : `<p class="bd-empty">${L.empty}</p>`}</li>`;
  }).join('');
  return `<div class="bd"><section class="bd-scenes"><h3 class="sv-h3">${L.scenes} <span class="sv-muted">(${sc.length})</span></h3>
    <ol class="bd-list">${strip}</ol></section>
    <ol class="bd-beats">${cards}</ol></div>`;
}

/** Draw the view again when something it shows has changed (force: always). */
function svRender(force) {
  if (!svIsOpen()) return;
  const S = state.structure, L = svTx(), sc = svScenes();
  const empty = !sc.length || blocks().every(b => !getText(b).trim());
  const key = JSON.stringify([state.lang, S.mode, S.model, S.assign[S.model], pageCount, empty,
    sc.map(s => [s.id, s.text, s.num, s.page, s.pct])]);
  if (!force && key === svKey) return;
  svKey = key;
  const board = S.mode === 'board';
  document.getElementById('svModeTl').setAttribute('aria-pressed', board ? 'false' : 'true');
  document.getElementById('svModeBd').setAttribute('aria-pressed', board ? 'true' : 'false');
  document.getElementById('svModelWrap').hidden = !board;
  document.getElementById('svModel').value = S.model;
  const note = document.getElementById('svNote');
  note.textContent = board ? L.bdNote : L.tlNote(pageCount, tx().minutes(pageCount));
  note.classList.toggle('is-board', board);           // the drag tip is not printed
  const tl = document.getElementById('svTimeline'), bd = document.getElementById('svBoard');
  tl.hidden = board; bd.hidden = !board;
  const host = board ? bd : tl;
  // keep the keyboard focus on the same control after redrawing
  const a = document.activeElement, keep = a && host.contains(a) ?
    ['data-go', 'data-assign', 'data-un'].map(k => a.getAttribute(k) ? `[${k}="${a.getAttribute(k)}"]` + (k === 'data-un' ? `[data-n="${a.dataset.n}"]` : '') : '').find(Boolean) : '';
  const within = keep && a.closest('[data-beat]') ? `[data-beat="${a.closest('[data-beat]').dataset.beat}"] ` : (keep && a.closest('.bd-scenes') ? '.bd-scenes ' : '');
  host.innerHTML = empty ? `<p class="sv-empty">${L.noScenes}</p>` : (board ? svBoardHtml(sc) : svTimelineHtml(sc));
  (board ? tl : bd).innerHTML = '';
  if (keep) { const el = host.querySelector(within + keep) || host.querySelector(keep); if (el) el.focus({ preventScroll: true }); }
  if (!svMenu.hidden && svMenuFor) svFillMenu();
}

function svLabels() {
  const L = svTx();
  btnStructure.textContent = L.btn; btnStructure.title = L.tip;
  document.getElementById('svTitle').textContent = L.title;
  document.getElementById('svBack').textContent = (state.lang === 'ar' ? '→ ' : '← ') + L.back;
  document.getElementById('svModeTl').textContent = L.timeline;
  document.getElementById('svModeBd').textContent = L.board;
  document.getElementById('svSwitch').setAttribute('aria-label', L.title);
  document.getElementById('svModelLbl').textContent = L.model;
  document.getElementById('svModel').innerHTML = SV_MODEL_IDS.map(m => `<option value="${m}">${esc(L.models[m])}</option>`).join('');
  if (state.structure) document.getElementById('svModel').value = state.structure.model;
  document.getElementById('svPrint').textContent = L.print;
  document.getElementById('svPrint').title = L.tipPrint;
  svMenu.setAttribute('aria-label', L.assign);
  svKey = '';
  if (svIsOpen()) svRender(true);
}

/* --- assigning scenes to beats --- */
function svSceneNum(id) { const s = svScenes().find(x => x.id === id); return s ? s.num : ''; }
function svAnnounce(t) { const el = document.getElementById('svLive'); el.textContent = ''; setTimeout(() => { el.textContent = t; }, 30); }
function svAssign(id, n, model) {
  const m = model || state.structure.model, A = state.structure.assign[m];
  if (!SV_MODELS[m][n - 1] || !okSid(id)) return;
  const list = A[n] || (A[n] = []);
  if (list.includes(id)) return;
  list.push(id);
  saveSoon(); svRender(true);
  svAnnounce(svTx().added(svSceneNum(id), svPlain(SV_MODELS[m][n - 1])));
}
function svUnassign(id, n, model) {
  const m = model || state.structure.model, A = state.structure.assign[m];
  if (!A[n] || !A[n].includes(id)) return;
  A[n] = A[n].filter(x => x !== id);
  if (!A[n].length) delete A[n];
  saveSoon(); svRender(true);
  svAnnounce(svTx().removed(svSceneNum(id), svPlain(SV_MODELS[m][n - 1])));
}
function svGo(id) {
  const i = blocks().findIndex(b => typeOf(b) === 'scene' && b.dataset.sid === id);
  if (i !== -1) goToBlock(i);
}

/* "Assign to beat" menu: one tick box per beat. Arrow keys move, Enter or Space ticks, Esc closes. */
function svFillMenu() {
  const m = state.structure.model, A = state.structure.assign[m];
  svMenu.innerHTML = SV_MODELS[m].map((b, k) => {
    const on = (A[k + 1] || []).includes(svMenuFor);
    return `<button type="button" role="menuitemcheckbox" aria-checked="${on}" data-n="${k + 1}"><span class="sv-tick" aria-hidden="true">${on ? '✓' : ''}</span><span class="bd-bn">${k + 1}</span> <span>${svName(b)}</span></button>`;
  }).join('');
}
function svOpenMenu(id, trigger) {
  svMenuFor = id;
  svFillMenu();
  svMenu.hidden = false;
  const r = trigger.getBoundingClientRect(), box = svEl.getBoundingClientRect();
  svMenu.style.top = (r.bottom - box.top + 4) + 'px';
  if (state.lang === 'ar') { svMenu.style.right = Math.max(box.right - r.right, 0) + 'px'; svMenu.style.left = 'auto'; }
  else { svMenu.style.left = Math.max(Math.min(r.left - box.left, box.width - 330), 0) + 'px'; svMenu.style.right = 'auto'; }
  trigger.setAttribute('aria-expanded', 'true');
  svMenu.querySelector('button').focus();
}
function svCloseMenu(focusBack) {
  if (svMenu.hidden) return;
  svMenu.hidden = true;
  const id = svMenuFor; svMenuFor = '';
  const t = svEl.querySelector(`.bd-scenes [data-assign="${id}"]`);
  if (t) { t.setAttribute('aria-expanded', 'false'); if (focusBack) t.focus(); }
}
svMenu.addEventListener('click', e => {
  const item = e.target.closest('[data-n]');
  if (!item || !svMenuFor) return;
  const n = +item.dataset.n, on = item.getAttribute('aria-checked') === 'true';
  if (on) svUnassign(svMenuFor, n); else svAssign(svMenuFor, n);
  svFillMenu();
  const again = svMenu.querySelector(`[data-n="${n}"]`); if (again) again.focus();
});
svMenu.addEventListener('keydown', e => {
  const items = [...svMenu.querySelectorAll('button')], k = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(k + 1) % items.length].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); items[(k - 1 + items.length) % items.length].focus(); }
  else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
  else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); svCloseMenu(true); }
  else if (e.key === 'Tab') { e.preventDefault(); svCloseMenu(true); }
});
document.addEventListener('mousedown', e => {
  if (!svMenu.hidden && !svMenu.contains(e.target) && !e.target.closest('[data-assign]')) svCloseMenu(false);
});

svEl.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || svMenu.contains(t)) return;
  if (t.dataset.go) { svGo(t.dataset.go); return; }
  if (t.dataset.assign) {
    const same = !svMenu.hidden && svMenuFor === t.dataset.assign;
    svCloseMenu(false);
    if (!same) svOpenMenu(t.dataset.assign, t);
    return;
  }
  if (t.dataset.un) { svUnassign(t.dataset.un, +t.dataset.n); return; }
});
svEl.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.isComposing && !e.defaultPrevented && svMenu.hidden) { e.preventDefault(); svClose(); }
});
document.getElementById('svBack').onclick = () => svClose();
document.getElementById('svModeTl').onclick = () => { state.structure.mode = 'timeline'; saveSoon(); svRender(true); };
document.getElementById('svModeBd').onclick = () => { state.structure.mode = 'board'; saveSoon(); svRender(true); };
document.getElementById('svModel').onchange = e => {
  if (SV_MODEL_IDS.includes(e.target.value)) { state.structure.model = e.target.value; svCloseMenu(false); saveSoon(); svRender(true); }
};
window.addEventListener('resize', () => { if (svIsOpen() && state.structure.mode === 'timeline') { svKey = ''; svRender(); } });

/* drag and drop: a scene card (or a scene already in a beat) onto a beat card */
const SV_DRAG = 'text/plain';
svEl.addEventListener('dragstart', e => {
  const card = e.target.closest && e.target.closest('[data-sid][draggable]');
  if (!card) return;
  e.dataTransfer.setData(SV_DRAG, 'sv-scene:' + card.dataset.sid);   // Safari needs data set to start a drag
  e.dataTransfer.effectAllowed = 'copy';
  card.classList.add('dragging');
});
svEl.addEventListener('dragend', e => { const c = e.target.closest && e.target.closest('[data-sid]'); if (c) c.classList.remove('dragging');
  svEl.querySelectorAll('.bd-beat.over').forEach(x => x.classList.remove('over')); });
svEl.addEventListener('dragover', e => {
  const beat = e.target.closest && e.target.closest('.bd-beat');
  if (!beat) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
  svEl.querySelectorAll('.bd-beat.over').forEach(x => { if (x !== beat) x.classList.remove('over'); });
  beat.classList.add('over');
});
svEl.addEventListener('dragleave', e => {
  const beat = e.target.closest && e.target.closest('.bd-beat');
  if (beat && !beat.contains(e.relatedTarget)) beat.classList.remove('over');
});
svEl.addEventListener('drop', e => {
  const beat = e.target.closest && e.target.closest('.bd-beat');
  if (!beat) return;
  e.preventDefault();
  beat.classList.remove('over');
  const d = e.dataTransfer.getData(SV_DRAG) || '';
  if (d.startsWith('sv-scene:')) svAssign(d.slice(9), +beat.dataset.beat);
});

/* --- printing the view (Print this view, the PDF button or Cmd/Ctrl+P while the view is open) --- */
let svPageCss = null;
function svBeforePrint() {
  const L = svTx(), S = state.structure;
  const d = fmtDate(new Date().toISOString(), false);
  // each part isolated, so English words in brackets stay in place in Arabic (Safari test, 12 Dec)
  const what = S.mode === 'board' ? `<bdi>${esc(L.board)}</bdi> · <bdi>${esc(L.models[S.model])}</bdi>`
    : `<bdi>${esc(L.timeline)}</bdi> · <bdi>${svName(['Syd Field’s Paradigm', 'نموذج سيد فيلد'])}</bdi>`;
  document.getElementById('svPrintHead').innerHTML =
    `<h1>${esc(state.title || L.untitled)}</h1><p>${esc(L.title)}: ${what} · <bdi>${esc(d)}</bdi></p>`;
  if (svPageCss === null) svPageCss = pageSizeStyle.textContent;
  pageSizeStyle.textContent = '@media print { @page { size: auto; margin: 14mm; } }';
}
function svAfterPrint() {
  if (svPageCss !== null) { pageSizeStyle.textContent = svPageCss; svPageCss = null; }
}
function svPrint() {
  svCloseMenu(false);
  const go = () => { svBeforePrint(); window.print(); };
  if (document.fonts) document.fonts.ready.then(go); else go();
}
document.getElementById('svPrint').onclick = svPrint;

HELP.en += `<h2>Structure view</h2>
  <p>Click <b>Structure</b> in the toolbar to see your scenes on a structural model. The view never changes the script: it only reads the scene headings and where they fall on the pages. Click <b>Back to script</b> (or press <kbd>Esc</kbd>) to return; click any scene to jump to it in the script.</p>
  <table>
   <tr><td><b>Timeline</b></td><td>Syd Field’s Paradigm: the script as a bar in three acts (25% · 50% · 25%), with a mark for each scene where it starts. Guide marks show Plot Point I (≈25%), Pinch I (≈37%), Midpoint (50%), Pinch II (≈62%) and Plot Point II (≈75%), with the nearest scene to each. They are guidelines, not rules. Positions are approximate; for short films, the proportions matter, not the page numbers.</td></tr>
   <tr><td><b>Beat board</b></td><td>One card per beat: the 12-beat sheet (default), the 10-beat model for short films, or Save the Cat (an optional lens). Drag a scene onto a beat, or use <b>Assign to beat</b> on the scene. A scene can be in several beats; click × to take it out. Nothing is assigned automatically: you decide which scene is which beat. Each model keeps its own assignments.</td></tr>
   <tr><td><b>Print this view</b></td><td>Prints the timeline or the beat board with the title and date; choose <b>Save as PDF</b> in the print window to keep it for a class.</td></tr>
  </table>
  <p>Beat assignments are saved with the script (this browser, drafts and the <i>.screenplay</i> file). They are never included in the PDF, Word or text exports of the script. The board is a writing and teaching aid; it does not replace the Stage 4 beat sheet.</p>`;
HELP.ar += `<h2>عرض البنية</h2>
  <p>اضغط <b>البنية</b> في شريط الأدوات لترى مشاهدك على نموذج بنائي. هذا العرض لا يغيّر النص أبداً: يقرأ فقط عناوين المشاهد ومواضعها في الصفحات. اضغط <b>العودة إلى النص</b> (أو <kbd>Esc</kbd>) للرجوع، وانقر أي مشهد للانتقال إليه في النص.</p>
  <table>
   <tr><td><b>الخط الزمني</b></td><td>نموذج سيد فيلد: النص كشريط من ثلاثة فصول (25% · 50% · 25%) وعلامة لكل مشهد حيث يبدأ. تُظهر العلامات الإرشادية نقطة الحبكة الأولى (≈25%) ونقطة الضغط الأولى (≈37%) ونقطة المنتصف (50%) ونقطة الضغط الثانية (≈62%) ونقطة الحبكة الثانية (≈75%)، مع أقرب مشهد لكل منها. هي إرشادات تقريبية لا قواعد. المواضع تقديرية، وفي الأفلام القصيرة تهمّ النِّسَب لا أرقام الصفحات.</td></tr>
   <tr><td><b>لوحة النقاط الدرامية</b></td><td>بطاقة لكل نقطة درامية: ورقة النقاط الاثنتي عشرة (الافتراضية)، أو نموذج النقاط العشر للأفلام القصيرة، أو نموذج «أنقذ القطة» (عدسة اختيارية). اسحب المشهد إلى النقطة، أو استخدم <b>تعيين إلى نقطة</b> في بطاقة المشهد. يمكن أن يكون المشهد في عدة نقاط؛ اضغط × لإزالته. لا يُعيَّن شيء تلقائياً: أنت من يقرر أي مشهد لأي نقطة. لكل نموذج تعييناته الخاصة.</td></tr>
   <tr><td><b>طباعة هذا العرض</b></td><td>يطبع الخط الزمني أو لوحة النقاط مع العنوان والتاريخ؛ اختر <b>حفظ بتنسيق PDF</b> في نافذة الطباعة للاحتفاظ به للمحاضرة.</td></tr>
  </table>
  <p>تُحفظ التعيينات مع النص (في هذا المتصفح وفي المسودات وفي ملف <i>.screenplay</i>)، ولا تدخل أبداً في تصدير النص إلى PDF أو Word أو النص العادي. اللوحة أداة للكتابة والتدريس، ولا تحل محل ورقة النقاط الدرامية في المرحلة الرابعة.</p>`;

/* ===================== PLANNING VIEW ===================== */
// v1.48 (Planning_View_Feature.md): a small Planning view with two tabs, Logline and Synopsis, where students write
// and check their plan before the screenplay. Like the Structure view it replaces the pages while open.
//  - Planning text is separate data (state.planning), saved in autosave, drafts and the .screenplay file;
//    it never appears in the screenplay's PDF, Word, text, Fountain or Markdown exports, nor on the title page.
//  - Word/sentence counts and the checklists are guidance only: nothing is blocked, graded or approved here.
//    Ticks are the writer's own; the editor never ticks them.
//  - Typing uses the writing box's own undo; it never enters the screenplay's Undo history.
//  - "AI assistant: Ask about this …" reuses the Ask panel with a package that holds only the planning text.
const PV_TABS = ['logline', 'synopsis'];
const PV_T = {
  en: {
    btn: 'Planning', tip: 'Planning view: write and check your logline and synopsis before the screenplay (never exported with the script)',
    title: 'Planning', back: 'Back to script',
    intro: 'Plan your story before the screenplay. Saved with the script; never included in the screenplay’s PDF, Word or text export.',
    print: 'Print this view ▾', tipPrint: 'Print this tab or both tabs, or save them as a PDF in the print window',
    printTab: 'This tab', printBoth: 'Both tabs', tabsLbl: 'Planning stages',
    checksHd: 'Checklist', planningHd: 'Planning (not part of the script)', cmpPlan: 'Planning changed (see below)',
    cmpPlanSame: 'Planning: no differences', scriptSame: 'Script: no differences', scriptLbl: 'Script:', planJump: 'Planning (see below)',
    words: n => `${n} word${n === 1 ? '' : 's'}`, sentences: n => `${n} sentence${n === 1 ? '' : 's'}`,
    needText: t => `Write your ${t} first, then click Copy.`,
    askIntro: t => `Your question and your ${t} are copied, ready to paste into your AI assistant. Nothing in the script changes.`,
    size: (w, c, t) => `Package size: about ${w.toLocaleString()} words (${c.toLocaleString()} characters). It holds your ${t} only, never the screenplay.`,
    logline: {
      tab: 'Logline', name: 'logline', stage: 'Logline (Stage 1)',
      expl: 'One or two sentences: who wants what, what stands in the way, and what is at stake. Don’t reveal the ending.',
      lbl: 'Your logline', ph: 'Write your logline here…', guide: 'Guide: 25–50 words, up to 3 sentences',
      checksIntro: 'Tick what your logline already has.',
      checks: ['A clear protagonist', 'A triggering event or goal', 'A main obstacle', 'Clear stakes', 'The ending is not revealed'],
      note: 'Formula: protagonist + triggering event or goal + obstacle + stakes.',
      ai: 'AI assistant: Ask about this logline',
      q: 'Assess this logline: protagonist, goal, obstacle, stakes and hook. Suggest improvements without rewriting my idea.'
    },
    synopsis: {
      tab: 'Synopsis', name: 'synopsis', stage: 'Synopsis (Stage 2)',
      expl: 'The whole story in connected prose: present tense, third person, about one A4 page. Unlike the logline, include the ending.',
      lbl: 'Your synopsis', ph: 'Write your synopsis here…', guide: 'Guide: about one A4 page, 350–500 words',
      checksIntro: 'Tick what your synopsis already has.',
      checks: ['The protagonist and their world', 'The event that disrupts it', 'The goal and the main obstacles', 'The climax', 'The ending, revealed'],
      note: 'Order: setup → inciting incident → rising action → climax → resolution.',
      ai: 'AI assistant: Ask about this synopsis',
      q: 'Assess this synopsis: structure, cause and effect, climax and ending. Suggest improvements without rewriting my story.'
    },
    untitled: 'Untitled script',
    helpHtml: `<h2>Planning view (logline and synopsis)</h2>
  <p>Click <b>Planning</b> in the toolbar to plan your story before the screenplay. The view has two tabs. <b>Back to script</b> (or <kbd>Esc</kbd>) returns to the page where you were.</p>
  <table>
   <tr><td><b>Logline</b></td><td>One or two sentences: who wants what, what stands in the way, and what is at stake, without the ending. Guide: 25–50 words, up to 3 sentences.</td></tr>
   <tr><td><b>Synopsis</b></td><td>The whole story in connected prose, present tense, third person, including the ending. Guide: about one A4 page, 350–500 words.</td></tr>
   <tr><td><b>Counts and checklist</b></td><td>The word and sentence counts are approximate and only a guide. The checklist is for you to tick; the editor never ticks it, never grades your work and never approves a stage.</td></tr>
   <tr><td><b>AI assistant</b></td><td><b>Ask about this logline/synopsis</b> copies your text and a ready-made question (you can change it) for your AI assistant. It never includes the screenplay.</td></tr>
   <tr><td><b>Print this view</b></td><td>Prints this tab or both tabs with the title, date, count and ticked checklist; choose <b>Save as PDF</b> in the print window to keep it.</td></tr>
  </table>
  <p>Planning text is saved with the script (this browser, drafts and the <i>.screenplay</i> file). It is never included in the screenplay’s PDF, Word, text, Fountain or Markdown export.</p>`
  },
  ar: {
    btn: 'التخطيط', tip: 'عرض التخطيط: اكتب جملتك الفرضية وملخصك وراجعهما قبل السيناريو (لا يُصدَّر أبداً مع النص)',
    title: 'التخطيط', back: 'العودة إلى النص',
    intro: 'خطّط لقصتك قبل كتابة السيناريو. يُحفظ مع النص، ولا يظهر أبداً في تصدير السيناريو إلى PDF أو Word أو نص.',
    print: 'طباعة هذا العرض ▾', tipPrint: 'طباعة هذا التبويب أو التبويبين معاً، أو حفظهما PDF من نافذة الطباعة',
    printTab: 'هذا التبويب', printBoth: 'التبويبان معاً', tabsLbl: 'مراحل التخطيط',
    checksHd: 'قائمة التحقق', planningHd: 'التخطيط (ليس جزءاً من النص)', cmpPlan: 'تغيّر التخطيط (انظر أدناه)',
    cmpPlanSame: 'التخطيط: لا توجد فروق', scriptSame: 'النص: لا توجد فروق', scriptLbl: 'النص:', planJump: 'التخطيط (انظر أدناه)',
    words: n => arCount(n, AR_N.word), sentences: n => arCount(n, AR_N.sentence),
    needText: t => `اكتب ${t} أولاً، ثم اضغط زر النسخ.`,
    askIntro: t => `يُنسخ سؤالك و${t} جاهزَين للصق في مساعد الذكاء الاصطناعي. لا يتغير شيء في النص.`,
    size: (w, c, t) => `حجم الطلب: نحو ${arCount(w, AR_N.word, w.toLocaleString('en-US'))} (${arCount(c, AR_N.char, c.toLocaleString('en-US'))}). يتضمن ${t} فقط، وليس السيناريو.`,
    logline: {
      tab: 'الجملة الفرضية', en: 'Logline', name: 'جملتك الفرضية', stage: 'الجملة الفرضية (المرحلة 1)',
      expl: 'جملة أو جملتان: من يريد ماذا، وما الذي يقف في طريقه، وما الذي على المحك. لا تكشف النهاية.',
      lbl: 'جملتك الفرضية', ph: 'اكتب جملتك الفرضية هنا…', guide: 'إرشاد: 25–50 كلمة، حتى 3 جمل',
      checksIntro: 'ضع علامة على ما تتضمنه جملتك.',
      checks: ['شخصية رئيسية واضحة', 'حدث محفّز أو هدف', 'عقبة رئيسية', 'رهانات واضحة', 'النهاية غير مكشوفة'],
      note: 'الصيغة: الشخصية الرئيسية + الحدث المحفّز أو الهدف + العقبة + الرهانات.',
      ai: 'المساعد الذكي: اسأل عن هذه الجملة',
      q: 'قيّم هذه الجملة الفرضية: الشخصية الرئيسية، والهدف، والعقبة، والرهانات، وعنصر الجذب. اقترح تحسينات دون إعادة كتابة فكرتي.'
    },
    synopsis: {
      tab: 'الملخص', en: 'Synopsis', name: 'ملخصك', stage: 'الملخص (المرحلة 2)',
      expl: 'القصة كاملة في نثر متصل: بالمضارع وبضمير الغائب، في صفحة A4 تقريباً. وعلى خلاف الجملة الفرضية، اذكر النهاية.',
      lbl: 'ملخصك', ph: 'اكتب ملخصك هنا…', guide: 'إرشاد: صفحة A4 تقريباً، 350–500 كلمة',
      checksIntro: 'ضع علامة على ما يتضمنه ملخصك.',
      checks: ['الشخصية الرئيسية وعالمها', 'الحدث الذي يقلب هذا العالم', 'الهدف والعقبات الرئيسية', 'الذروة', 'النهاية، مكشوفة'],
      note: 'الترتيب: التمهيد ← الحدث المحفّز ← تصاعد الأحداث ← الذروة ← الحل.',
      ai: 'المساعد الذكي: اسأل عن هذا الملخص',
      q: 'قيّم هذا الملخص: البنية، والسببية بين الأحداث، والذروة، والنهاية. اقترح تحسينات دون إعادة كتابة قصتي.'
    },
    untitled: 'نص بلا عنوان',
    helpHtml: `<h2>عرض التخطيط (الجملة الفرضية والملخص)</h2>
  <p>اضغط <b>التخطيط</b> في شريط الأدوات لتخطط لقصتك قبل السيناريو. في العرض تبويبان. <b>العودة إلى النص</b> (أو <kbd>Esc</kbd>) تعيدك إلى الموضع الذي كنت فيه.</p>
  <table>
   <tr><td><b>الجملة الفرضية</b></td><td>جملة أو جملتان: من يريد ماذا، وما الذي يقف في طريقه، وما الذي على المحك، دون كشف النهاية. إرشاد: 25–50 كلمة، حتى 3 جمل.</td></tr>
   <tr><td><b>الملخص</b></td><td>القصة كاملة في نثر متصل، بالمضارع وبضمير الغائب، مع ذكر النهاية. إرشاد: صفحة A4 تقريباً، 350–500 كلمة.</td></tr>
   <tr><td><b>العدّ وقائمة التحقق</b></td><td>عدد الكلمات والجمل تقريبي وللإرشاد فقط. قائمة التحقق تضع عليها العلامات بنفسك؛ المحرر لا يضع علامات، ولا يقيّم عملك، ولا يعتمد أي مرحلة.</td></tr>
   <tr><td><b>المساعد الذكي</b></td><td><b>اسأل عن هذه الجملة/هذا الملخص</b> ينسخ نصك وسؤالاً جاهزاً (يمكنك تعديله) لمساعد الذكاء الاصطناعي. لا يتضمن السيناريو أبداً.</td></tr>
   <tr><td><b>طباعة هذا العرض</b></td><td>يطبع هذا التبويب أو التبويبين معاً مع العنوان والتاريخ والعدد وقائمة التحقق؛ اختر <b>حفظ بتنسيق PDF</b> في نافذة الطباعة للاحتفاظ به.</td></tr>
  </table>
  <p>يُحفظ نص التخطيط مع النص (في هذا المتصفح وفي المسودات وفي ملف <i>.screenplay</i>)، ولا يدخل أبداً في تصدير السيناريو إلى PDF أو Word أو نص أو Fountain أو Markdown.</p>`
  }
};
HELP.en += PV_T.en.helpHtml;
HELP.ar += PV_T.ar.helpHtml;
const pvTx = () => PV_T[state.lang];
/** A tab's name for the interface: in Arabic, Arabic with the English in brackets on its own (isolated) part. */
function pvTabHtml(tab, L) {
  L = L || pvTx();
  const t = L[tab];
  return t.en ? `${esc(t.tab)} <bdi class="pv-en">(${esc(t.en)})</bdi>` : esc(t.tab);
}

/* --- data --- */
const pvEmptyChecks = () => [false, false, false, false, false];
/** The planning part of a saved script, checked so a damaged or edited file cannot break the editor. Older files: empty. */
function readPlanning(p) {
  const o = { logline: '', synopsis: '', checks: { logline: pvEmptyChecks(), synopsis: pvEmptyChecks() }, tab: 'logline' };
  if (!p || typeof p !== 'object') return o;
  PV_TABS.forEach(t => {
    if (typeof p[t] === 'string') o[t] = p[t];
    const c = p.checks && p.checks[t];
    if (Array.isArray(c)) o.checks[t] = pvEmptyChecks().map((_, k) => c[k] === true);
  });
  if (PV_TABS.includes(p.tab)) o.tab = p.tab;
  return o;
}
function pvDocData() {
  const P = state.planning || readPlanning(null);
  return { logline: P.logline, synopsis: P.synopsis, checks: { logline: P.checks.logline.slice(), synopsis: P.checks.synopsis.slice() }, tab: P.tab };
}

/* --- counting (approximate; shown as a guide only) --- */
// A word is a run of letters, digits and Arabic marks (harakat, shadda); an apostrophe or hyphen inside a word keeps it
// whole ("don't", "self-made"), and so does a decimal point between digits ("3.5").
const PV_WORD_RE = /[\p{L}\p{N}\p{M}]+(?:['’\-‐][\p{L}\p{N}\p{M}]+|(?<=\p{N})[.,٫]\p{N}+)*/gu;
function pvWords(t) { const m = (t || '').match(PV_WORD_RE); return m ? m.length : 0; }
// A sentence ends with . ! ? ؟ or … (a run like "?!" counts once) or a line break; a last part without punctuation counts too.
function pvSentences(t) {
  let n = 0;
  (t || '').split(/\n+/).forEach(line => {
    line.split(/[.!?؟…]+(?=[\s"'”’»)\]]|$)/u).forEach(part => { if (/[\p{L}\p{N}]/u.test(part)) n++; });
  });
  return n;
}
function pvCountText(tab, text, L) {
  L = L || pvTx();
  const w = L.words(pvWords(text));
  return tab === 'logline' ? w + ' · ' + L.sentences(pvSentences(text)) : w;
}

/* --- the view --- */
const pvEl = document.getElementById('planView');
const btnPlanning = document.getElementById('btnPlanning');
const pvPrintBtn = document.getElementById('pvPrint'), pvPrintMenu = document.getElementById('pvPrintMenu');
let pvBack = null, pvPrintMode = 'tab';
function pvIsOpen() { return !pvEl.hidden; }
function pvFocus() { document.getElementById('pvTitle').focus({ preventScroll: true }); }
function pvOpen() {
  if (pvIsOpen()) return;
  if (svIsOpen()) { pvBack = svBack; svClose(true); }     // one view at a time; going back still returns to the script position
  else pvBack = { y: window.scrollY, pos: lastPos };
  pvEl.hidden = false;
  document.body.classList.add('pv-open');
  btnPlanning.classList.add('on'); btnPlanning.setAttribute('aria-pressed', 'true');
  pvShowTab(state.planning.tab, false);
  pvLoadFonts();                                  // ready for printing
  window.scrollTo(0, 0);
  pvFocus();
}
/** Back to the script. jumping=true: the caller moves on itself (a jump from the side panel, or the Structure view). */
function pvClose(jumping) {
  if (!pvIsOpen()) return;
  pvMenu(false);
  if (ai.plan && !aiPanel.hidden) { aiPanel.hidden = true; ai.mode = null; ai.plan = null; }
  pvEl.hidden = true;
  document.body.classList.remove('pv-open');
  btnPlanning.classList.remove('on'); btnPlanning.setAttribute('aria-pressed', 'false');
  refresh();
  if (jumping) return;
  const back = pvBack;
  ed.focus({ preventScroll: true });
  if (back && back.pos) { setCaretPos(back.pos); lastPos = back.pos; }
  window.scrollTo(0, back ? back.y : 0);
}
/** Opening the Structure view from the Planning view: close this one and hand over the place to go back to. */
function pvHandOver() { const b = pvBack; pvClose(true); return b || { y: window.scrollY, pos: lastPos }; }
btnPlanning.onclick = () => pvIsOpen() ? pvClose() : pvOpen();

/** Builds both tab panels (on start and on every language change). The texts come from state.planning. */
function pvBuild() {
  const L = pvTx(), P = state.planning || readPlanning(null);
  const host = document.getElementById('pvPanels');
  host.textContent = '';
  PV_TABS.forEach(tab => {
    const t = L[tab];
    const panel = document.createElement('div');
    panel.className = 'pv-panel'; panel.id = 'pvPanel-' + tab;
    panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', 'pvTab-' + tab);
    panel.hidden = tab !== P.tab;
    panel.innerHTML =
      `<h3 class="sv-h3 pv-h">${pvTabHtml(tab, L)}</h3>` +
      `<p class="pv-expl">${esc(t.expl)}</p>` +
      `<div class="pv-grid">` +
        `<div class="pv-main">` +
          `<label class="pv-lbl" for="pvText-${tab}">${esc(t.lbl)}</label>` +
          `<textarea class="pv-text pv-${tab}" id="pvText-${tab}" dir="auto" rows="${tab === 'logline' ? 4 : 16}" spellcheck="true" ` +
            `aria-describedby="pvCount-${tab}" placeholder="${esc(t.ph)}"></textarea>` +
          `<p class="pv-count" id="pvCount-${tab}"><b class="pv-c"></b> <span class="pv-guide">· ${esc(t.guide)}</span></p>` +
          `<button type="button" class="sv-btn pv-ai" data-ask="${tab}">${esc(t.ai)}</button>` +
        `</div>` +
        `<fieldset class="pv-checks"><legend>${esc(t.checksIntro)}</legend>` +
          t.checks.map((c, k) => `<label class="pv-check"><input type="checkbox" data-tab="${tab}" data-k="${k}"> <span>${esc(c)}</span></label>`).join('') +
          `<p class="pv-formula">${esc(t.note)}</p>` +
        `</fieldset>` +
      `</div>`;
    host.appendChild(panel);
    const ta = panel.querySelector('textarea');
    ta.value = P[tab];
    panel.querySelectorAll('input[type=checkbox]').forEach(cb => { cb.checked = P.checks[tab][+cb.dataset.k]; });
    pvUpdateCount(tab);
  });
}
function pvUpdateCount(tab) {
  const el = document.querySelector('#pvCount-' + tab + ' .pv-c');
  if (el) el.textContent = pvCountText(tab, state.planning[tab]);
}
function pvShowTab(tab, focusTab) {
  if (!PV_TABS.includes(tab)) tab = 'logline';
  if (state.planning.tab !== tab) { state.planning.tab = tab; saveSoon(); }
  PV_TABS.forEach(t => {
    const b = document.getElementById('pvTab-' + t), on = t === tab;
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    b.tabIndex = on ? 0 : -1;
    const panel = document.getElementById('pvPanel-' + t);
    if (panel) panel.hidden = !on;
  });
  if (focusTab) document.getElementById('pvTab-' + tab).focus();
}
function pvLabels() {
  const L = pvTx();
  btnPlanning.textContent = L.btn; btnPlanning.title = L.tip;
  document.getElementById('pvTitle').textContent = L.title;
  document.getElementById('pvBack').textContent = (state.lang === 'ar' ? '→ ' : '← ') + L.back;
  document.getElementById('pvIntro').textContent = L.intro;
  document.getElementById('pvTabs').setAttribute('aria-label', L.tabsLbl);
  PV_TABS.forEach(t => { document.getElementById('pvTab-' + t).innerHTML = pvTabHtml(t, L); });
  pvPrintBtn.textContent = L.print; pvPrintBtn.title = L.tipPrint;
  pvPrintMenu.setAttribute('aria-label', L.print.replace(' ▾', ''));
  pvPrintMenu.querySelector('[data-print=tab]').textContent = L.printTab;
  pvPrintMenu.querySelector('[data-print=both]').textContent = L.printBoth;
  if (!state.planning) state.planning = readPlanning(null);
  pvBuild();
  pvShowTab(state.planning.tab, false);
}

/* typing, ticks and tabs (saved by autosave; never part of the screenplay's Undo) */
pvEl.addEventListener('input', e => {
  const ta = e.target.closest('textarea.pv-text');
  if (!ta) return;
  const tab = ta.id.replace('pvText-', '');
  if (!PV_TABS.includes(tab)) return;
  state.planning[tab] = ta.value;
  pvUpdateCount(tab);
  saveSoon();
  if (ai.plan && ai.plan.tab === tab && !aiPanel.hidden) { aiRender(); aiCheckQuestion(true); }   // keep the Ask panel's copy of the text current
});
pvEl.addEventListener('change', e => {
  const cb = e.target.closest('input[type=checkbox][data-tab]');
  if (!cb || !PV_TABS.includes(cb.dataset.tab)) return;
  state.planning.checks[cb.dataset.tab][+cb.dataset.k] = cb.checked;
  saveSoon();
});
document.getElementById('pvTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) pvShowTab(b.dataset.tab, true); });
document.getElementById('pvTabs').addEventListener('keydown', e => {
  const i = PV_TABS.indexOf(state.planning.tab), rtl = state.lang === 'ar';
  let j = -1;
  if (e.key === 'ArrowRight') j = rtl ? i - 1 : i + 1;
  else if (e.key === 'ArrowLeft') j = rtl ? i + 1 : i - 1;
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = PV_TABS.length - 1;
  else return;
  e.preventDefault();
  pvShowTab(PV_TABS[(j + PV_TABS.length) % PV_TABS.length], true);
});
pvEl.addEventListener('click', e => { const b = e.target.closest('[data-ask]'); if (b) aiOpenPlan(b.dataset.ask); });
document.getElementById('pvBack').onclick = () => pvClose();
pvEl.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.isComposing && !e.defaultPrevented && pvPrintMenu.hidden) { e.preventDefault(); pvClose(); }
});

/* the "Print this view" menu: this tab or both tabs */
function pvMenu(open, focusFirst) {
  pvPrintMenu.hidden = !open;
  pvPrintBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open && focusFirst) pvPrintMenu.querySelector('button').focus();
}
pvPrintBtn.onclick = () => pvMenu(pvPrintMenu.hidden, true);
pvPrintMenu.addEventListener('click', e => { const b = e.target.closest('[data-print]'); if (b) { pvMenu(false); pvPrintBtn.focus(); pvPrint(b.dataset.print); } });
pvPrintMenu.addEventListener('keydown', e => {
  const items = [...pvPrintMenu.querySelectorAll('button')], k = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(k + 1) % items.length].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); items[(k - 1 + items.length) % items.length].focus(); }
  else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
  else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pvMenu(false); pvPrintBtn.focus(); }
  else if (e.key === 'Tab') pvMenu(false);
});
document.addEventListener('mousedown', e => { if (!pvPrintMenu.hidden && !e.target.closest('.pv-print-wrap')) pvMenu(false); });

/* --- printing the view (Print this view, the PDF button or Cmd/Ctrl+P while the view is open) --- */
let pvPageCss = null, pvPrepared = false;   // pvPrepared: the print copy is already built (Print this view), so beforeprint keeps it
/** Fills the print copy: title and date, then for each tab its heading with the count, the text and the checklist. */
function pvBeforePrint() {
  if (pvPrepared) return;   // v1.48: rebuilding at the moment Safari prints left the title blank
  const L = pvTx(), P = state.planning, d = fmtDate(new Date().toISOString(), false);
  const tabs = pvPrintMode === 'both' ? PV_TABS : [P.tab];
  const head = document.getElementById('pvPrintArea');
  const what = tabs.map(t => `<bdi>${pvTabHtml(t, L)}</bdi>`).join(' · ');
  const titleText = state.title || L.untitled;
  // v1.48: an Arabic title uses the script's Arabic font (a local font, loaded before printing), whatever the interface language
  let h = `<h1 dir="auto"${textDir(titleText) === 'rtl' ? ' class="pv-ar" lang="ar"' : ''}>${esc(titleText)}</h1><p>${esc(L.title)}: ${what} · <bdi>${esc(d)}</bdi></p>`;
  tabs.forEach((t, n) => {
    const T2 = L[t], text = P[t];
    h += `<section class="pv-pr${n ? ' pv-pr-next' : ''}">` +
      `<div class="pv-pr-block"><h2>${pvTabHtml(t, L)}</h2><p class="pv-pr-count">${esc(pvCountText(t, text, L))} · ${esc(T2.guide)}</p></div>` +
      // v1.48: each paragraph its own block, single-spaced, so a one-page synopsis prints on one page with its checklist
      `<div class="pv-pr-block pv-pr-text">${text.trim() ? text.split('\n').filter(l => l.trim()).map(l => `<p dir="auto">${esc(l)}</p>`).join('') : '<p>—</p>'}</div>` +
      `<div class="pv-pr-block pv-pr-checks"><h3>${esc(L.checksHd)}</h3><ul>` +
        T2.checks.map((c, k) => `<li><span class="pv-box" aria-hidden="true">${P.checks[t][k] ? '☑' : '☐'}</span> ${esc(c)}</li>`).join('') +
      `</ul><p class="pv-formula">${esc(T2.note)}</p></div></section>`;
  });
  head.innerHTML = h;
  if (pvPageCss === null) pvPageCss = pageSizeStyle.textContent;
  pageSizeStyle.textContent = '@media print { @page { size: auto; margin: 13mm; } }';
}
function pvAfterPrint() {
  pvPrepared = false;
  if (pvPageCss !== null) { pageSizeStyle.textContent = pvPageCss; pvPageCss = null; }
  pvPrintMode = 'tab';
}
function pvPrint(mode) {
  pvMenu(false);
  pvPrintMode = mode === 'both' ? 'both' : 'tab';
  pvPrepared = false;
  pvBeforePrint();
  pvPrepared = true;
  // v1.48: wait until every font the print copy needs (Arabic title and text included) is loaded and drawn, then print
  const go = () => requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  if (document.fonts) pvLoadFonts().then(() => document.fonts.ready).then(go, go); else go();
}
/** Starts loading the fonts the printed Planning view uses (also when the view opens, so Cmd/Ctrl+P finds them ready). */
function pvLoadFonts() {
  if (!document.fonts) return Promise.resolve();
  const css = getComputedStyle(document.documentElement);
  const ar = css.getPropertyValue('--ar-font').trim() || '"Noto Naskh Arabic"';
  const disp = css.getPropertyValue('--display-font').trim() || 'serif';
  const sample = 'عربي Aa1 ' + (state.title || '');
  return Promise.all([`700 20px ${ar}`, `400 16px ${ar}`, `700 20px ${disp}`, `700 17px ${disp}`]
    .map(f => document.fonts.load(f, sample).catch(() => null)));
}

/* --- drafts: the planning part shown at the end of View and Compare (never exported) --- */
/** Planning as plain rows for the draft viewer, labelled in the interface language. Empty planning gives no rows. */
function pvRows(p) {
  const L = pvTx(), P = readPlanning(p), rows = [];
  PV_TABS.forEach(t => {
    const has = P[t].trim() || P.checks[t].some(Boolean);
    if (!has) return;
    rows.push({ type: 'pv-h', text: L[t].en ? `${L[t].tab} (${L[t].en})` : L[t].tab });
    P[t].split('\n').forEach(line => rows.push({ type: 'pv-t', text: line }));
    L[t].checks.forEach((c, k) => rows.push({ type: 'pv-c', text: (P.checks[t][k] ? '☑ ' : '☐ ') + c }));
  });
  return rows;
}
function pvViewerPart(v, rows) {
  if (!rows || !rows.length) return;
  const box = document.createElement('div');
  box.className = 'vw-plan';
  box.tabIndex = -1;
  const h = document.createElement('h3'); h.textContent = pvTx().planningHd; box.appendChild(h);
  rows.forEach(r => {
    if (!r.text.trim()) return;
    const d = document.createElement(r.type === 'pv-h' ? 'h4' : 'p');
    d.className = r.type + (r.mark ? ' diff-' + r.mark : '');
    d.dir = 'auto';
    d.textContent = r.text;
    box.appendChild(d);
  });
  v.appendChild(box);
}

/** A small button in the viewer's header that scrolls down to the Planning part (so it is easy to find). */
function pvJumpHtml(label) { return `<button type="button" class="vw-jump" data-jump="plan">${esc(label)} ↓</button>`; }
document.getElementById('vwSub').addEventListener('click', e => {
  if (!e.target.closest('[data-jump=plan]')) return;
  const box = document.querySelector('#viewer .vw-plan');
  if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); box.focus({ preventScroll: true }); }
});

/* --- the Ask package for planning text (never contains the screenplay) --- */
function pvBuildPackage(tab, question) {
  const ar = state.lang === 'ar', P = state.planning, text = P[tab];
  const lbl = (en, arT) => ar ? `${en} / ${arT}` : en;
  const scriptDir = ar ? 'rtl' : 'ltr';
  const mixed = text.split('\n').some(l => { const d = textDir(l); return d && d !== scriptDir; });
  let language = ar ? 'Arabic / العربية' : 'English';
  if (mixed) language += ar ? ' (contains English lines / فيه أسطر إنجليزية)' : ' (contains Arabic lines)';
  const E = PV_T.en[tab], A = PV_T.ar[tab];
  const w = pvWords(text), s = pvSentences(text);
  // v1.48: in the Arabic interface the count follows Arabic agreement, number first («38 كلمة · 1 جملة»)
  const count = ar ? pvCountText(tab, text, PV_T.ar)
                   : `${w} word${w === 1 ? '' : 's'}` + (tab === 'logline' ? `, ${s} sentence${s === 1 ? '' : 's'}` : '');
  const L = [];
  L.push('[Screenplay Editor — Ask]');
  L.push(lbl('Script title', 'عنوان النص') + ': ' + (state.title.trim() || aiTx().untitled));
  L.push(lbl('Language', 'اللغة') + ': ' + language);
  L.push(lbl('Stage', 'المرحلة') + ': ' + lbl(E.stage, A.stage));
  L.push(lbl(E.tab, A.tab) + ` (${count}):`);
  text.replace(/\r\n?/g, '\n').split('\n').forEach(l => L.push('  ' + l));
  L.push(lbl('My question', 'سؤالي') + ': ' + question.trim());
  return L.join('\n');
}

/* ===================== START ===================== */
const saved = loadSaved();
try { if (localStorage.getItem(PANEL_KEY)) setPanel(true); } catch { /* ignore */ }
/* Opening language from the link: ?lang=ar (Arabic website pages) or ?lang=en (English pages).
   Used for a first visit, when the page still holds only the untouched example,
   or when the page is empty (no script text, no title page, no drafts).
   A script the person has written is never switched. */
let urlLang = null;
try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'ar' || q === 'en') urlLang = q; } catch { /* ignore */ }
const startLang = urlLang || 'en';
// v1.43: a first visit (or a private window, which has nothing saved) opens on a blank page, same as New
// v1.49: new scripts start with Courier New as the Arabic font (Dr. Alardawi's choice, 13 Dec); saved scripts keep theirs
loadDoc(saved || { lang: startLang, arFont: 'couriernew', title: '', blocks: [{ type: 'scene', text: '' }] });
if (saved && urlLang && urlLang !== state.lang) {
  const d = getDoc();
  const isExample = JSON.stringify(d.blocks.map(b => [b.type, b.text])) === JSON.stringify(SAMPLE[state.lang]);
  const isEmpty = d.blocks.every(b => !(b.text || '').trim()) && !titlePageUsed(d) && !(d.drafts && d.drafts.length);
  if (isExample || isEmpty) setLanguage(urlLang);
}
// v1.49: an empty page (no script text, no title page, no drafts) always starts with the default Arabic font,
// Courier New, even if an older empty page was saved with another font. A written script keeps its own font.
if (saved && state.arFont !== 'couriernew') {
  const d = getDoc();
  if (d.blocks.every(b => !(b.text || '').trim()) && !titlePageUsed(d) && !(d.drafts && d.drafts.length)) {
    state.arFont = 'couriernew'; applyLanguage(); refresh(); saveSoon();
  }
}
if (document.fonts) document.fonts.ready.then(refresh);
ed.focus();
setCaret(ed.lastElementChild, getText(ed.lastElementChild).length);

// Page is built: show it (see the 'sp-loading' note in index.html). One frame later so the
// first thing the browser paints is the finished page, with nothing jumping into place.
// v1.45: in Arabic, wait until the Arabic toolbar font is ready, so the toolbar does not change
// size (and push the page down) after the page appears. The 3-second limit in index.html still applies.
const showPage = () => requestAnimationFrame(() => document.documentElement.classList.remove('sp-loading'));
if (document.fonts && document.documentElement.lang === 'ar') document.fonts.load('400 13px "Noto Naskh Arabic"', 'عربي A1').then(showPage, showPage);
else showPage();

// For future features and testing in the browser console.
window.Screenplay = { getDoc, loadDoc, paginate, classifyLines, toPlainText, buildPrint, docxXml, setPanel };
})();
