(() => {
  'use strict';

  const cfg = window.SITE_CONFIG || {};
  const page = document.body.dataset.page || 'home';
  const nav = [
    ['index.html', 'خانه', 'home'], ['articles.html', 'مقالات', 'articles'],
    ['gallery.html', 'گالری تصاویر', 'gallery'], ['team.html', 'اعضای انجمن', 'team'],
    ['contact.html', 'ارتباط با ما', 'contact']
  ];
  const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const safeHref = (value, fallback = '#') => {
    const url = String(value || '').trim();
    if (/^(https?:\/\/|mailto:|\/|#)/i.test(url) || /^[\w.-]+\.html(?:[?#].*)?$/i.test(url)) return url;
    return fallback;
  };
  const dateFa = (value) => {
    if (!value) return '';
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime()) ? esc(value) : new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  };
  const header = document.getElementById('site-header');
  header.className = 'site-header';
  header.innerHTML = `<div class="nav-wrap"><a class="brand" href="index.html"><img data-theme-logo data-logo-dark="assets/logo-white.webp" data-logo-light="assets/logo-black.webp" src="assets/logo-white.webp" alt="لوگوی انجمن علمی کامپیوتر دانشگاه صنعتی اراک"><span><b>${esc(cfg.title || 'انجمن علمی کامپیوتر')}</b><small>${esc(cfg.subtitle || 'دانشگاه صنعتی اراک')}</small></span></a><div class="nav-tools"><button class="theme-toggle" type="button" data-theme-toggle aria-label="فعال‌سازی حالت روشن"><span class="theme-toggle-icon" aria-hidden="true">☀</span><span class="theme-toggle-label">حالت روشن</span></button><button class="menu-toggle" type="button" aria-label="باز کردن منو" aria-expanded="false" aria-controls="main-nav">☰</button></div><nav class="nav-links" id="main-nav" aria-label="منوی اصلی">${nav.map(([href, label, key]) => `<a href="${href}" ${page === key ? 'class="active" aria-current="page"' : ''}>${label}</a>`).join('')}</nav><a class="nav-cta" href="contact.html">همکاری با انجمن <span>↗</span></a></div>`;
  window.refreshThemeUI?.();
  const menuBtn = header.querySelector('.menu-toggle');
  menuBtn.addEventListener('click', () => {
    const links = header.querySelector('.nav-links');
    const opened = links.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(opened));
  });

  document.getElementById('site-footer').className = 'site-footer';
  document.getElementById('site-footer').innerHTML = `<div class="footer-inner"><a class="footer-brand" href="index.html" aria-label="صفحه اصلی انجمن"><img data-theme-logo data-logo-dark="assets/logo-white.webp" data-logo-light="assets/logo-black.webp" src="assets/logo-white.webp" alt="لوگوی انجمن علمی کامپیوتر دانشگاه صنعتی اراک"></a><p>© ${new Date().getFullYear()} · ${esc(cfg.title || 'انجمن علمی کامپیوتر')} — ${esc(cfg.subtitle || 'دانشگاه صنعتی اراک')}</p><div class="footer-links"><a href="articles.html">مقالات</a><a href="gallery.html">گالری</a><a href="admin.html">ورود مدیران</a></div></div>`;

  window.refreshThemeUI?.();
  const main = document.getElementById('main-content');
  const empty = (symbol, title, description) => `<div class="empty-state"><div class="empty-symbol">${symbol}</div><h3>${title}</h3><p>${description}</p><p style="margin-top:12px"><a href="admin.html">ورود مدیر برای افزودن محتوا ↗</a></p></div>`;
  // Revalidate JSON using the browser's HTTP cache instead of forcing a new URL.
  // The previous Date.now() query parameter bypassed browser/CDN caching on every visit.
  const pageDataCache = new Map();
  async function getData(file) {
    if (pageDataCache.has(file)) return pageDataCache.get(file);
    try {
      const response = await fetch(`data/${file}`, {
        cache: 'no-cache',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) throw new Error(`دریافت ${file} ناموفق بود`);
      const data = await response.json();
      const normalized = Array.isArray(data) ? data : [];
      pageDataCache.set(file, normalized);
      return normalized;
    } catch (_) { return []; }
  }
  const defaultLanding = {
    heroEyebrow: 'LEARN · BUILD · CONNECT', heroTitleLine1: 'کد بزن،', heroTitleAccent: 'مرزها رو جابه‌جا کن.',
    heroDescription: 'اینجا خانه‌ی ایده‌هایی است که به کد تبدیل می‌شوند؛ انجمن علمی کامپیوتر دانشگاه صنعتی اراک، کنار هم یاد می‌گیریم، تجربه می‌کنیم و آینده را می‌سازیم.',
    heroButton1Text: 'مطالعه مقالات', heroButton1Href: 'articles.html', heroButton2Text: 'ارتباط با انجمن', heroButton2Href: 'contact.html',
    heroNote: 'یک جامعه دانشجویی برای کنجکاوها، سازنده‌ها و عاشقان تکنولوژی.',
    featuresEyebrow: 'WHAT WE DO', featuresTitle: 'از علاقه تا', featuresAccent: 'اتفاق‌های واقعی', featuresDescription: 'مسیرهایی برای یادگیری، تجربه و ساختن ارتباط‌های تازه.',
    feature1Icon: '⌘', feature1Title: 'یادگیری و دانش', feature1Description: 'مقاله‌ها، تجربه‌ها و منابعی برای عمیق‌تر شدن در دنیای کامپیوتر.', feature1Href: 'articles.html',
    feature2Icon: '▧', feature2Title: 'رویداد و تجربه', feature2Description: 'مرور لحظه‌ها و فعالیت‌هایی که با همراهی جامعه دانشجویی شکل می‌گیرند.', feature2Href: 'gallery.html',
    feature3Icon: '◉', feature3Title: 'جامعه و همکاری', feature3Description: 'با اعضای انجمن آشنا شو و برای ساختن تجربه‌های تازه به ما بپیوند.', feature3Href: 'team.html',
    latestEyebrow: 'LATEST STORIES', latestTitle: 'تازه‌ترین', latestAccent: 'مقاله‌ها',
    ctaEyebrow: 'LET’S CONNECT', ctaTitle: 'ایده‌ای داری؟ جاش اینجاست.', ctaDescription: 'برای همکاری، پیشنهاد برنامه یا ارتباط با انجمن پیام بده.', ctaButtonText: 'با ما در ارتباط باش', ctaButtonHref: 'contact.html'
  };

  function articleCard(article) {
    const pdf = article.pdf || article.attachment || '';
    return `<article class="content-card"><div class="card-image">${article.cover ? `<img src="${esc(article.cover)}" alt="${esc(article.title)}" loading="lazy" decoding="async">` : '<span class="image-placeholder">⌘</span>'}</div><div class="card-content"><div class="card-meta"><span class="category-pill">${esc(article.category || 'مقاله')}</span><span>${dateFa(article.date)}</span></div><h3>${esc(article.title)}</h3><p>${esc(article.excerpt || String(article.body || '').slice(0, 150))}</p><div class="article-card-actions"><a class="article-open" href="articles.html?id=${encodeURIComponent(article.id)}">ادامه مطلب ←</a>${pdf ? `<a class="pdf-link-mini" href="${esc(pdf)}" target="_blank" rel="noopener">PDF ↗</a>` : ''}</div></div></article>`;
  }

  async function render() {
    if (page === 'home') {
      const [articles, gallery, team, landingRows] = await Promise.all([
        getData('articles.json'), getData('gallery.json'), getData('team.json'), getData('landing.json')
      ]);
      const landing = { ...defaultLanding, ...(landingRows[0] || {}) };
      const features = [1, 2, 3].map((number) => ({
        icon: landing[`feature${number}Icon`], title: landing[`feature${number}Title`],
        description: landing[`feature${number}Description`], href: safeHref(landing[`feature${number}Href`], 'team.html')
      }));

      main.innerHTML = `
        <section class="container hero">
          <div class="hero-copy">
            <span class="eyebrow"><i></i> ${esc(landing.heroEyebrow)}</span>
            <h1>${esc(landing.heroTitleLine1)}<br><span class="gradient-text">${esc(landing.heroTitleAccent)}</span></h1>
            <p>${esc(landing.heroDescription)}</p>
            <div class="hero-actions"><a class="btn btn-primary" href="${esc(safeHref(landing.heroButton1Href, 'articles.html'))}">${esc(landing.heroButton1Text)} <span>←</span></a><a class="btn btn-secondary" href="${esc(safeHref(landing.heroButton2Href, 'contact.html'))}">${esc(landing.heroButton2Text)}</a></div>
            <div class="hero-note">${esc(landing.heroNote)}</div>
            <div class="stats-row"><div class="stat-box"><strong>${articles.length.toLocaleString('fa-IR')}</strong><span>مقاله منتشرشده</span></div><div class="stat-box"><strong>${gallery.length.toLocaleString('fa-IR')}</strong><span>رسانه در گالری</span></div><div class="stat-box"><strong>${team.length.toLocaleString('fa-IR')}</strong><span>عضو معرفی‌شده</span></div></div>
          </div>
          <div class="hero-visual" aria-hidden="true"><div class="orbit orbit-a"></div><div class="orbit orbit-b"></div><div class="core-card"><div class="chip">⌘</div></div><div class="float-tag tag-one">&lt; build_future /&gt;</div><div class="float-tag tag-two">01001010 · 101101</div><div class="float-tag tag-three">● SYSTEM ONLINE</div></div>
        </section>
        <section class="container section"><div class="section-head"><div><span class="eyebrow">${esc(landing.featuresEyebrow)}</span><h2>${esc(landing.featuresTitle)} <span class="gradient-text">${esc(landing.featuresAccent)}</span></h2><p>${esc(landing.featuresDescription)}</p></div></div><div class="feature-grid">${features.map((feature) => `<a class="feature-card" href="${esc(feature.href)}"><div class="feature-icon">${esc(feature.icon)}</div><h3>${esc(feature.title)}</h3><p>${esc(feature.description)}</p></a>`).join('')}</div></section>
        <section class="container section"><div class="section-head"><div><span class="eyebrow">${esc(landing.latestEyebrow)}</span><h2>${esc(landing.latestTitle)} <span class="gradient-text">${esc(landing.latestAccent)}</span></h2></div><a class="text-link" href="articles.html">همه مقاله‌ها ←</a></div><div class="content-grid">${articles.length ? articles.slice().reverse().slice(0, 3).map(articleCard).join('') : empty('▤', 'هنوز مقاله‌ای منتشر نشده', 'اولین مطلب انجمن به‌زودی اینجا قرار می‌گیرد.')}</div></section>
        <section class="container section"><div class="contact-card home-cta"><div><span class="eyebrow">${esc(landing.ctaEyebrow)}</span><h3>${esc(landing.ctaTitle)}</h3><p>${esc(landing.ctaDescription)}</p></div><a class="btn btn-primary" href="${esc(safeHref(landing.ctaButtonHref, 'contact.html'))}">${esc(landing.ctaButtonText)} <span>←</span></a></div></section>`;
    } else if (page === 'articles') {
      const articles = await getData('articles.json');
      const selected = new URLSearchParams(location.search).get('id');
      const current = selected ? articles.find((article) => String(article.id) === selected) : null;
      if (current) {
        const pdf = current.pdf || current.attachment || '';
        main.innerHTML = `<section class="container page-hero"><a class="text-link" href="articles.html">← بازگشت به همه مقاله‌ها</a><div style="margin-top:24px"><span class="eyebrow"><i></i> ${esc(current.category || 'مقاله')}</span><h1>${esc(current.title)}</h1><p>${esc(current.author || 'انجمن علمی کامپیوتر')} · ${dateFa(current.date)}</p></div></section><article class="container contact-card article-detail" style="margin-bottom:70px">${current.cover ? `<img src="${esc(current.cover)}" alt="${esc(current.title)}" class="article-detail-cover" decoding="async">` : ''}${pdf ? `<div class="article-pdf-download"><div><strong>فایل ضمیمه مقاله</strong><span>نسخه PDF برای مطالعه یا ذخیره</span></div><a class="btn btn-primary" href="${esc(pdf)}" target="_blank" rel="noopener">مشاهده / دانلود PDF ↗</a></div>` : ''}<div class="article-body">${esc(current.body || current.excerpt || '')}</div></article>`;
      } else {
        main.innerHTML = `<section class="container page-hero"><span class="eyebrow"><i></i> KNOWLEDGE HUB / 01</span><h1>کتابخانه‌ی <span class="gradient-text">ایده‌ها</span></h1><p>یادداشت‌ها، مقاله‌ها و تجربه‌هایی از دنیای علوم کامپیوتر؛ نوشته‌هایی برای کنجکاوتر شدن.</p></section><section class="container content-grid">${articles.length ? articles.slice().reverse().map(articleCard).join('') : empty('▤', 'هنوز مقاله‌ای منتشر نشده', 'مدیر انجمن می‌تواند از پنل مدیریت، اولین مقاله را منتشر کند.')}</section>`;
      }
    } else if (page === 'gallery') {
      const items = await getData('gallery.json');
      main.innerHTML = `<section class="container page-hero"><span class="eyebrow"><i></i> MOMENTS / 02</span><h1>قاب‌هایی از <span class="gradient-text">کنار هم بودن</span></h1><p>تصاویر، ویدیوها و فایل‌های آموزشی انجمن را اینجا ببین.</p></section><section class="container gallery-grid">${items.length ? items.slice().reverse().map((item) => {
        const type = item.type || (item.video ? 'video' : item.pdf ? 'pdf' : 'image');
        const source = item.image || item.video || item.pdf || item.path || item.file || '';
        if (type === 'pdf') return `<article class="gallery-tile pdf-gallery-tile"><div class="pdf-gallery-icon">PDF</div><div class="pdf-gallery-content"><strong>${esc(item.title)}</strong><span>${esc(item.category || 'فایل انجمن')}</span><a class="btn btn-primary" href="${esc(source)}" target="_blank" rel="noopener">مشاهده / دانلود فایل ↗</a></div></article>`;
        if (type === 'video') return `<figure class="gallery-tile"><video class="gallery-video" controls preload="metadata" playsinline><source src="${esc(source)}" type="${esc(item.mimeType || 'video/mp4')}">مرورگر شما از پخش ویدیو پشتیبانی نمی‌کند.</video><figcaption class="gallery-caption"><strong>${esc(item.title)}</strong><span>${esc(item.category || 'انجمن')} · ویدیو</span></figcaption></figure>`;
        return `<figure class="gallery-tile"><img src="${esc(source)}" alt="${esc(item.title)}" loading="lazy" decoding="async"><figcaption class="gallery-caption"><strong>${esc(item.title)}</strong><span>${esc(item.category || 'انجمن')}</span></figcaption></figure>`;
      }).join('') : empty('▧', 'گالری هنوز خالی است', 'به‌محض ثبت تصویر، ویدیو یا PDF توسط مدیر، رسانه‌های انجمن اینجا نمایش داده می‌شوند.')}</section>`;
    } else if (page === 'team') {
      const team = await getData('team.json');
      main.innerHTML = `<section class="container page-hero"><span class="eyebrow"><i></i> THE PEOPLE / 03</span><h1>آدم‌های پشت <span class="gradient-text">ایده‌ها</span></h1><p>با اعضای انجمن علمی کامپیوتر دانشگاه صنعتی اراک آشنا شو؛ کسانی که برای ساختن یک جامعه فعال‌تر تلاش می‌کنند.</p></section><section class="container team-grid">${team.length ? team.map((member) => `<article class="member-card"><div class="member-photo"><img src="${esc(member.image)}" alt="${esc(member.name)}" loading="lazy" decoding="async"></div><h3>${esc(member.name)}</h3><div class="member-role">${esc(member.role)}</div>${member.bio ? `<p>${esc(member.bio)}</p>` : ''}</article>`).join('') : empty('◉', 'اعضا به‌زودی معرفی می‌شوند', 'مدیر انجمن می‌تواند تصویر، نام و سمت هر عضو را از پنل مدیریت اضافه کند.')}</section>`;
    } else if (page === 'contact') {
      const email = cfg.email || 'cs.association@example.com';
      const socials = [
        cfg.instagram ? `<div class="contact-method"><span>◎</span><div><small>اینستاگرام</small><b><a href="${esc(cfg.instagram)}" target="_blank" rel="noopener">صفحه انجمن ↗</a></b></div></div>` : '',
        cfg.telegram ? `<div class="contact-method"><span>➤</span><div><small>تلگرام</small><b><a href="${esc(cfg.telegram)}" target="_blank" rel="noopener">کانال انجمن ↗</a></b></div></div>` : ''
      ].join('');
      main.innerHTML = `<section class="container page-hero"><span class="eyebrow"><i></i> SAY HELLO / 04</span><h1>بیایید <span class="gradient-text">در ارتباط باشیم</span></h1><p>پیشنهاد، پرسش یا ایده‌ای برای همکاری داری؟ از راه‌های زیر با انجمن در تماس باش.</p></section><section class="container contact-layout"><div class="contact-card"><h3>راه‌های ارتباطی</h3><p>برای ارتباط مستقیم با انجمن از ایمیل یا شبکه‌های اجتماعی استفاده کن.</p><div class="contact-method"><span>✉</span><div><small>ایمیل انجمن</small><b><a href="mailto:${esc(email)}">${esc(email)}</a></b></div></div><div class="contact-method"><span>⌖</span><div><small>دانشگاه</small><b><a href="${esc(cfg.university || 'https://arakut.ac.ir/')}" target="_blank" rel="noopener">دانشگاه صنعتی اراک ↗</a></b></div></div>${socials}</div><div class="contact-card"><h3>ارسال پیام</h3><p>فرم زیر برنامه ایمیل شما را باز می‌کند تا پیام را برای انجمن بفرستید.</p><form id="contact-form"><label class="form-field"><span>نام شما</span><input name="name" required placeholder="نام و نام خانوادگی"></label><label class="form-field"><span>ایمیل</span><input name="reply" type="email" required placeholder="you@example.com" dir="ltr"></label><label class="form-field"><span>موضوع</span><input name="subject" required placeholder="موضوع پیام"></label><label class="form-field"><span>متن پیام</span><textarea name="message" rows="4" required placeholder="پیامت را بنویس…"></textarea></label><button class="btn btn-primary" type="submit">آماده‌سازی ایمیل <span>←</span></button></form></div></section>`;
      document.getElementById('contact-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const subject = encodeURIComponent(`[وب‌سایت انجمن] ${form.get('subject')}`);
        const body = encodeURIComponent(`نام: ${form.get('name')}\nایمیل پاسخ: ${form.get('reply')}\n\n${form.get('message')}`);
        location.href = `mailto:${email}?subject=${subject}&body=${body}`;
      });
    }
  }

  render();
})();
