(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const configKey = 'arakCsRepoConfig';
  let savedConfig = {};
  try { savedConfig = JSON.parse(localStorage.getItem(configKey) || '{}'); } catch (_) { savedConfig = {}; }

  $('#repo-owner').value = savedConfig.owner || '';
  $('#repo-name').value = savedConfig.repo || '';
  $('#repo-branch').value = savedConfig.branch || 'main';

  let token = '';
  let connected = false;
  let galleryItems = [];
  let articleItems = [];
  let teamItems = [];
  let landingData = {};
  let imageOptimizationMessages = [];
  const feedback = $('#admin-feedback');

  const defaultLanding = () => ({
    heroEyebrow: 'LEARN · BUILD · CONNECT',
    heroTitleLine1: 'کد بزن،',
    heroTitleAccent: 'مرزها رو جابه‌جا کن.',
    heroDescription: 'اینجا خانه‌ی ایده‌هایی است که به کد تبدیل می‌شوند؛ انجمن علمی کامپیوتر دانشگاه صنعتی اراک، کنار هم یاد می‌گیریم، تجربه می‌کنیم و آینده را می‌سازیم.',
    heroButton1Text: 'مطالعه مقالات', heroButton1Href: 'articles.html',
    heroButton2Text: 'ارتباط با انجمن', heroButton2Href: 'contact.html',
    heroNote: 'یک جامعه دانشجویی برای کنجکاوها، سازنده‌ها و عاشقان تکنولوژی.',
    featuresEyebrow: 'WHAT WE DO', featuresTitle: 'از علاقه تا', featuresAccent: 'اتفاق‌های واقعی',
    featuresDescription: 'مسیرهایی برای یادگیری، تجربه و ساختن ارتباط‌های تازه.',
    feature1Icon: '⌘', feature1Title: 'یادگیری و دانش', feature1Description: 'مقاله‌ها، تجربه‌ها و منابعی برای عمیق‌تر شدن در دنیای کامپیوتر.', feature1Href: 'articles.html',
    feature2Icon: '▧', feature2Title: 'رویداد و تجربه', feature2Description: 'مرور لحظه‌ها و فعالیت‌هایی که با همراهی جامعه دانشجویی شکل می‌گیرند.', feature2Href: 'gallery.html',
    feature3Icon: '◉', feature3Title: 'جامعه و همکاری', feature3Description: 'با اعضای انجمن آشنا شو و برای ساختن تجربه‌های تازه به ما بپیوند.', feature3Href: 'team.html',
    latestEyebrow: 'LATEST STORIES', latestTitle: 'تازه‌ترین', latestAccent: 'مقاله‌ها',
    ctaEyebrow: 'LET’S CONNECT', ctaTitle: 'ایده‌ای داری؟ جاش اینجاست.',
    ctaDescription: 'برای همکاری، پیشنهاد برنامه یا ارتباط با انجمن پیام بده.', ctaButtonText: 'با ما در ارتباط باش', ctaButtonHref: 'contact.html'
  });

  const say = (message, isError = false) => {
    feedback.replaceChildren();
    const node = document.createElement('div');
    node.className = `feedback-message${isError ? ' error' : ''}`;
    node.textContent = message;
    feedback.appendChild(node);
    clearTimeout(say.timer);
    say.timer = setTimeout(() => feedback.replaceChildren(), 9000);
  };

  const repoConfig = () => ({
    owner: $('#repo-owner').value.trim(),
    repo: $('#repo-name').value.trim(),
    branch: $('#repo-branch').value.trim() || 'main'
  });

  const headers = () => ({
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json'
  });

  const repoApi = (path = '') => {
    const c = repoConfig();
    return `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}${path}`;
  };

  const apiPath = (path) => {
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    return `${repoApi(`/contents/${encoded}`)}?ref=${encodeURIComponent(repoConfig().branch)}`;
  };

  const encodeText = (text) => {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  };

  const decodeText = (base64) => {
    const raw = atob(base64.replace(/\n/g, ''));
    const bytes = Uint8Array.from(raw, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  };

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  async function getFile(path) {
    const response = await fetch(apiPath(path), { headers: headers() });
    if (response.status === 404) return null;
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || `خطا در خواندن ${path}`);
    return result;
  }

  async function putFile(path, content, message, isBase64 = false) {
    const previous = await getFile(path);
    const body = { message, content: isBase64 ? content : encodeText(content), branch: repoConfig().branch };
    if (previous?.sha) body.sha = previous.sha;
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(repoApi(`/contents/${encoded}`), {
      method: 'PUT', headers: headers(), body: JSON.stringify(body)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || `خطا در ذخیره ${path}`);
    return result;
  }

  async function deleteRepoFile(path, message) {
    if (!path || !path.startsWith('assets/uploads/')) return false;
    const file = await getFile(path);
    if (!file) return false;
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(repoApi(`/contents/${encoded}`), {
      method: 'DELETE', headers: headers(),
      body: JSON.stringify({ message, sha: file.sha, branch: repoConfig().branch })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || `حذف فایل ${path} انجام نشد.`);
    return true;
  }

  async function readJson(path) {
    const file = await getFile(path);
    if (!file) return [];
    if (!file.content) throw new Error(`محتوای ${path} قابل خواندن نیست؛ فایل باید JSON کوچک و متنی باشد.`);
    const parsed = JSON.parse(decodeText(file.content));
    if (!Array.isArray(parsed)) throw new Error(`ساختار ${path} معتبر نیست.`);
    return parsed;
  }

  const slug = (value) => String(value || 'file').normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^\w\u0600-\u06FF-]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 48) || 'file';
  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const fileBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('خواندن فایل ممکن نشد.'));
    reader.readAsDataURL(file);
  });

  function ensureConnection() {
    if (!connected || !token) throw new Error('ابتدا اتصال GitHub را از بخش بالای پنل بررسی کن.');
  }

  const mediaPath = (item) => item?.image || item?.video || item?.pdf || item?.path || item?.file || '';
  const articleCover = (article) => article?.cover || '';
  const articlePdf = (article) => article?.pdf || article?.attachment || '';

  async function cleanupUnusedAsset(path, description) {
    if (!path || !path.startsWith('assets/uploads/')) return '';
    try {
      const [gallery, articles, team] = await Promise.all([
        readJson('data/gallery.json'), readJson('data/articles.json'), readJson('data/team.json')
      ]);
      const stillUsed = gallery.some((item) => mediaPath(item) === path)
        || articles.some((item) => articleCover(item) === path || articlePdf(item) === path)
        || team.some((item) => item.image === path);
      if (stillUsed) return '';
      await deleteRepoFile(path, `حذف فایل رسانه‌ای ${description || ''}`.trim());
      return '';
    } catch (error) {
      return ` اطلاعات در سایت به‌روز شد، اما پاک‌کردن فایل قدیمی کامل نشد (${error.message}).`;
    }
  }

  function inferMimeType(file, type) {
    if (file.type) return file.type;
    const extension = (file.name.split('.').pop() || '').toLowerCase();
    const types = {
      mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf',
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif'
    };
    return types[extension] || (type === 'video' ? 'video/mp4' : type === 'pdf' ? 'application/pdf' : 'image/jpeg');
  }

  async function optimizeImageFile(file, prefix) {
    // GIFهای متحرک را بدون تغییر نگه می‌داریم تا انیمیشن حذف نشود.
    if (!file || file.type === 'image/gif' || /\.gif$/i.test(file.name)) return file;
    let bitmap = null;
    try {
      if ('createImageBitmap' in window) {
        try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
        catch (_) { bitmap = await createImageBitmap(file); }
      } else {
        bitmap = await new Promise((resolve, reject) => {
          const image = new Image();
          const objectUrl = URL.createObjectURL(file);
          image.onload = () => { URL.revokeObjectURL(objectUrl); resolve(image); };
          image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('خواندن تصویر برای بهینه‌سازی ممکن نشد.')); };
          image.src = objectUrl;
        });
      }
      const maxDimension = prefix === 'member' ? 720 : 1800;
      const sourceWidth = bitmap.width || bitmap.naturalWidth;
      const sourceHeight = bitmap.height || bitmap.naturalHeight;
      if (!sourceWidth || !sourceHeight) return file;
      const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d', { alpha: true });
      if (!context) return file;
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
      if (!blob || !blob.size || blob.size >= file.size) return file;
      const optimized = new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', {
        type: 'image/webp', lastModified: Date.now()
      });
      const saved = Math.max(0, Math.round((1 - optimized.size / file.size) * 100));
      imageOptimizationMessages.push(`${file.name}: ${formatBytes(file.size)} ← ${formatBytes(optimized.size)} (${saved}٪ کاهش)`);
      return optimized;
    } catch (_) {
      // در مرورگرهایی که تبدیل تصویر را پشتیبانی نکنند، فایل اصلی بارگذاری می‌شود.
      return file;
    } finally {
      if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    }
  }

  function formatBytes(bytes) {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} مگابایت`;
  }

  async function saveAsset(file, prefix, type) {
    if (!file) return '';
    const limits = { image: 8 * 1024 * 1024, video: 20 * 1024 * 1024, pdf: 20 * 1024 * 1024 };
    const labels = { image: 'تصویر', video: 'ویدیو', pdf: 'فایل PDF' };
    const maxSize = limits[type] || limits.image;
    if (file.size > maxSize) throw new Error(`حجم ${labels[type]} باید حداکثر ${type === 'image' ? '۸' : '۲۰'} مگابایت باشد.`);

    const allowed = {
      image: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      video: ['video/mp4', 'video/webm'],
      pdf: ['application/pdf']
    }[type] || [];
    if (file.type && !allowed.includes(file.type)) throw new Error(`فرمت ${labels[type]} پشتیبانی نمی‌شود.`);

    const fallbackExtension = { image: 'jpg', video: 'mp4', pdf: 'pdf' }[type] || 'bin';
    const originalExtension = (file.name.split('.').pop() || fallbackExtension).toLowerCase().replace(/[^a-z0-9]/g, '') || fallbackExtension;
    const allowedExtensions = {
      image: ['png', 'jpg', 'jpeg', 'webp', 'gif'], video: ['mp4', 'webm'], pdf: ['pdf']
    }[type] || [];
    if (!allowedExtensions.includes(originalExtension)) throw new Error(`پسوند فایل ${labels[type]} معتبر نیست.`);

    const uploadFile = type === 'image' ? await optimizeImageFile(file, prefix) : file;
    const extension = uploadFile.type === 'image/webp' ? 'webp' : originalExtension;
    const path = `assets/uploads/${prefix}-${Date.now()}-${slug(file.name.replace(/\.[^.]+$/, ''))}.${extension}`;
    const content = await fileBase64(uploadFile);
    await putFile(path, content, `افزودن ${labels[type]} ${file.name}${uploadFile !== file ? ' (بهینه‌شده)' : ''}`, true);
    return path;
  }

  async function runForm(form, operation, onSuccess) {
    const button = form.querySelector('button[type="submit"]');
    const oldLabel = button.innerHTML;
    button.disabled = true;
    button.textContent = 'در حال ذخیره…';
    try {
      ensureConnection();
      imageOptimizationMessages = [];
      const warning = await operation(new FormData(form));
      if (onSuccess) onSuccess();
      await refreshManagementLists();
      const optimizationNote = imageOptimizationMessages.length ? ` بهینه‌سازی تصویر: ${imageOptimizationMessages.join('؛ ')}.` : '';
      say(`تغییرات با موفقیت در GitHub ثبت شد.${optimizationNote}${warning || ''} پس از تکمیل انتشار GitHub Pages در سایت دیده می‌شود.`);
    } catch (error) {
      say(error.message || 'خطای نامشخص رخ داد.', true);
    } finally {
      button.disabled = false;
      button.innerHTML = oldLabel;
      syncGalleryFormMode();
      syncArticleFormMode();
      syncTeamFormMode();
    }
  }

  function switchTab(name) {
    document.querySelectorAll('.admin-tab').forEach((button) => {
      const active = button.dataset.tab === name;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.editor-panel').forEach((panel) => {
      const active = panel.id === `tab-${name}`;
      panel.hidden = !active;
      panel.classList.toggle('active', active);
    });
  }

  document.querySelectorAll('.admin-tab').forEach((button) => button.addEventListener('click', () => switchTab(button.dataset.tab)));

  // اتصال GitHub
  $('#connect-btn').addEventListener('click', async () => {
    const c = repoConfig();
    const enteredToken = $('#github-token').value.trim();
    if (!c.owner || !c.repo || !enteredToken) return say('نام کاربری، نام مخزن و توکن را وارد کن.', true);
    token = enteredToken;
    const button = $('#connect-btn');
    button.disabled = true;
    button.textContent = 'در حال بررسی…';
    try {
      const response = await fetch(repoApi(''), { headers: headers() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'اتصال برقرار نشد.');
      if (!$('#repo-branch').value.trim()) $('#repo-branch').value = result.default_branch || 'main';
      localStorage.setItem(configKey, JSON.stringify(repoConfig()));
      connected = true;
      $('#connection-status').textContent = 'متصل شد';
      $('#connection-status').classList.add('connected');
      await refreshManagementLists();
      say(`اتصال با مخزن ${c.owner}/${c.repo} برقرار شد و محتوای سایت بارگذاری شد.`);
    } catch (error) {
      token = '';
      connected = false;
      $('#connection-status').textContent = 'اتصال ناموفق';
      $('#connection-status').classList.remove('connected');
      say(error.message, true);
    } finally {
      button.disabled = false;
      button.textContent = 'بررسی اتصال';
    }
  });

  $('#disconnect-btn').addEventListener('click', () => {
    token = ''; connected = false;
    galleryItems = []; articleItems = []; teamItems = [];
    $('#github-token').value = '';
    $('#connection-status').textContent = 'متصل نشده';
    $('#connection-status').classList.remove('connected');
    ['gallery', 'articles', 'team'].forEach((name) => $(`#${name}-management-list`).innerHTML = '<div class="management-placeholder">برای نمایش محتوا ابتدا به GitHub متصل شو.</div>');
    say('توکن از حافظه این زبانه پاک شد.');
  });

  async function refreshManagementLists() {
    ensureConnection();
    $('#gallery-management-list').innerHTML = '<div class="management-placeholder">در حال دریافت فهرست رسانه‌ها…</div>';
    $('#article-management-list').innerHTML = '<div class="management-placeholder">در حال دریافت فهرست مقالات…</div>';
    $('#team-management-list').innerHTML = '<div class="management-placeholder">در حال دریافت فهرست اعضا…</div>';
    const [gallery, articles, team, landing] = await Promise.all([
      readJson('data/gallery.json'), readJson('data/articles.json'), readJson('data/team.json'), readJson('data/landing.json')
    ]);
    galleryItems = gallery;
    articleItems = articles;
    teamItems = team;
    landingData = { ...defaultLanding(), ...(landing[0] || {}) };
    fillLandingForm(landingData);
    renderGalleryManagement();
    renderArticleManagement();
    renderTeamManagement();
  }

  document.querySelectorAll('[data-refresh]').forEach((button) => button.addEventListener('click', async () => {
    try { ensureConnection(); await refreshManagementLists(); say('فهرست محتوا به‌روزرسانی شد.'); }
    catch (error) { say(error.message, true); }
  }));

  // صفحه اصلی / لندینگ
  const landingForm = $('#landing-form');
  function fillLandingForm(data) {
    Object.entries(defaultLanding()).forEach(([key, fallback]) => {
      if (landingForm.elements[key]) landingForm.elements[key].value = data[key] ?? fallback;
    });
  }
  function validPageLink(value, fieldLabel) {
    const url = String(value || '').trim();
    if (!url) throw new Error(`لینک «${fieldLabel}» را وارد کن.`);
    if (/^(https?:\/\/|mailto:|\/|#)/i.test(url)) return url;
    if (/^[\w.-]+\.html(?:[?#].*)?$/i.test(url)) return url;
    throw new Error(`لینک «${fieldLabel}» باید یک صفحه داخلی مانند articles.html یا آدرس https معتبر باشد.`);
  }
  landingForm.addEventListener('submit', (event) => {
    event.preventDefault();
    runForm(landingForm, async (form) => {
      const next = {};
      Object.keys(defaultLanding()).forEach((key) => { next[key] = String(form.get(key) ?? '').trim(); });
      next.heroButton1Href = validPageLink(next.heroButton1Href, 'دکمه اول');
      next.heroButton2Href = validPageLink(next.heroButton2Href, 'دکمه دوم');
      next.ctaButtonHref = validPageLink(next.ctaButtonHref, 'دعوت به همکاری');
      ['feature1Href', 'feature2Href', 'feature3Href'].forEach((key, index) => {
        next[key] = validPageLink(next[key], `کارت ${index + 1}`);
      });
      await putFile('data/landing.json', JSON.stringify([next], null, 2), 'ویرایش محتوای صفحه اصلی انجمن');
      landingData = next;
      return '';
    });
  });

  // گالری: تصویر، ویدیو و PDF
  function renderGalleryManagement() {
    const target = $('#gallery-management-list');
    if (!galleryItems.length) { target.innerHTML = '<div class="management-placeholder">هنوز رسانه‌ای در گالری ثبت نشده است.</div>'; return; }
    target.innerHTML = galleryItems.slice().reverse().map((item) => {
      const type = item.type || (item.video ? 'video' : item.pdf ? 'pdf' : 'image');
      const path = mediaPath(item);
      const preview = type === 'video'
        ? `<video class="management-thumb" preload="metadata" muted playsinline src="${escapeHtml(path)}"></video>`
        : type === 'pdf'
          ? '<div class="management-thumb management-thumb-placeholder">PDF</div>'
          : `<img class="management-thumb" src="${escapeHtml(path)}" alt="${escapeHtml(item.title)}" loading="lazy">`;
      const typeLabel = type === 'video' ? 'ویدیو' : type === 'pdf' ? 'فایل PDF' : 'تصویر';
      return `<article class="management-item">${preview}<div class="management-item-info"><strong>${escapeHtml(item.title || 'بدون عنوان')}</strong><span>${escapeHtml(item.category || 'انجمن')} · ${typeLabel}</span>${type === 'pdf' ? `<small>${escapeHtml(path.split('/').pop())}</small>` : ''}</div><div class="management-item-actions"><button class="btn btn-ghost btn-small" type="button" data-action="edit-gallery" data-id="${escapeHtml(item.id)}">ویرایش</button><button class="btn btn-danger btn-small" type="button" data-action="delete-gallery" data-id="${escapeHtml(item.id)}">حذف</button></div></article>`;
    }).join('');
  }

  const galleryForm = $('#gallery-form');
  const galleryFile = $('#gallery-file');
  const galleryType = $('#gallery-media-type');
  const galleryEditId = $('#gallery-edit-id');

  function updateGalleryFileType() {
    const type = galleryType.value;
    const options = {
      image: { accept: 'image/png,image/jpeg,image/webp,image/gif', prompt: 'انتخاب تصویر', help: 'PNG، JPG، WEBP یا GIF · حداکثر ۸ مگابایت' },
      video: { accept: 'video/mp4,video/webm,.mp4,.webm', prompt: 'انتخاب ویدیو', help: 'MP4 یا WebM · حداکثر ۲۰ مگابایت' },
      pdf: { accept: 'application/pdf,.pdf', prompt: 'انتخاب فایل PDF', help: 'PDF · حداکثر ۲۰ مگابایت' }
    }[type];
    galleryFile.accept = options.accept;
    $('#gallery-file-prompt').textContent = options.prompt;
    $('#gallery-file-help').textContent = options.help;
  }
  function syncGalleryFormMode() {
    const editing = Boolean(galleryEditId.value);
    galleryFile.required = !editing;
    $('#gallery-edit-file-hint').hidden = !editing;
    $('#gallery-cancel-edit').hidden = !editing;
    $('#gallery-form-heading').textContent = editing ? 'ویرایش رسانه گالری' : 'افزودن رسانه به گالری';
    $('#gallery-submit').innerHTML = editing ? 'ذخیره تغییرات <span>←</span>' : 'آپلود و انتشار در گالری <span>←</span>';
    updateGalleryFileType();
  }
  function resetGalleryEditor() {
    galleryForm.reset(); galleryEditId.value = '';
    $('#gallery-file-name').textContent = 'هنوز فایلی انتخاب نشده';
    syncGalleryFormMode();
  }
  galleryType.addEventListener('change', () => {
    galleryFile.value = ''; $('#gallery-file-name').textContent = 'هنوز فایلی انتخاب نشده'; updateGalleryFileType();
  });
  galleryFile.addEventListener('change', (event) => { $('#gallery-file-name').textContent = event.target.files[0]?.name || 'هنوز فایلی انتخاب نشده'; });
  $('#gallery-cancel-edit').addEventListener('click', resetGalleryEditor);

  function startGalleryEdit(id) {
    const item = galleryItems.find((entry) => String(entry.id) === String(id));
    if (!item) return say('رسانه موردنظر در فهرست پیدا نشد؛ فهرست را دوباره بارگذاری کن.', true);
    const type = item.type || (item.video ? 'video' : item.pdf ? 'pdf' : 'image');
    switchTab('gallery'); galleryEditId.value = item.id;
    galleryForm.elements.title.value = item.title || '';
    galleryForm.elements.category.value = item.category || '';
    galleryType.value = type; galleryFile.value = '';
    $('#gallery-file-name').textContent = `فایل فعلی: ${mediaPath(item).split('/').pop() || 'ثبت شده'}`;
    syncGalleryFormMode(); galleryForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  galleryForm.addEventListener('submit', (event) => {
    event.preventDefault();
    runForm(galleryForm, async (form) => {
      const editingId = String(form.get('editId') || '');
      const items = await readJson('data/gallery.json');
      const old = editingId ? items.find((item) => String(item.id) === editingId) : null;
      if (editingId && !old) throw new Error('رسانه برای ویرایش پیدا نشد. فهرست را دوباره بارگذاری کن.');
      const file = form.get('media');
      const selectedType = String(form.get('mediaType') || 'image');
      if (!editingId && (!file || !file.size)) throw new Error('یک فایل تصویر، ویدیو یا PDF انتخاب کن.');
      const actualType = file && file.size ? selectedType : (old?.type || (old?.video ? 'video' : old?.pdf ? 'pdf' : 'image'));
      let newPath = '';
      if (file && file.size) newPath = await saveAsset(file, actualType === 'video' ? 'gallery-video' : actualType === 'pdf' ? 'gallery-pdf' : 'gallery', actualType);
      const record = old ? { ...old } : { id: uid(), createdAt: new Date().toISOString() };
      record.title = String(form.get('title') || '').trim();
      record.category = String(form.get('category') || '').trim();
      if (newPath) {
        const previousPath = mediaPath(old);
        delete record.image; delete record.video; delete record.pdf; delete record.path; delete record.file;
        record.type = actualType;
        record[actualType] = newPath;
        record.mimeType = inferMimeType(file, actualType);
        record._previousMediaPath = previousPath;
      } else if (!old) throw new Error('فایل رسانه انتخاب نشده است.');

      if (old) {
        const index = items.findIndex((item) => String(item.id) === editingId);
        const previousPath = mediaPath(old);
        delete record._previousMediaPath;
        items[index] = record;
        await putFile('data/gallery.json', JSON.stringify(items, null, 2), 'ویرایش رسانه گالری');
        if (newPath && previousPath && previousPath !== newPath) return cleanupUnusedAsset(previousPath, 'فایل قبلی گالری');
      } else {
        delete record._previousMediaPath;
        items.push(record);
        await putFile('data/gallery.json', JSON.stringify(items, null, 2), `افزودن ${actualType} جدید به گالری`);
      }
      return '';
    }, resetGalleryEditor);
  });

  // مقالات، با تصویر شاخص و ضمیمه PDF
  function renderArticleManagement() {
    const target = $('#article-management-list');
    if (!articleItems.length) { target.innerHTML = '<div class="management-placeholder">هنوز مقاله‌ای ثبت نشده است.</div>'; return; }
    target.innerHTML = articleItems.slice().reverse().map((item) => `
      <article class="management-item article-management-item">
        ${item.cover ? `<img class="management-thumb" src="${escapeHtml(item.cover)}" alt="" loading="lazy">` : '<div class="management-thumb management-thumb-placeholder">▤</div>'}
        <div class="management-item-info"><strong>${escapeHtml(item.title || 'بدون عنوان')}</strong><span>${escapeHtml(item.author || 'تحریریه انجمن')} · ${escapeHtml(item.category || 'مقاله')}</span><small>${escapeHtml(item.excerpt || String(item.body || '').slice(0, 110))}${articlePdf(item) ? ' · دارای PDF' : ''}</small></div>
        <div class="management-item-actions"><button class="btn btn-ghost btn-small" type="button" data-action="edit-article" data-id="${escapeHtml(item.id)}">ویرایش</button><button class="btn btn-danger btn-small" type="button" data-action="delete-article" data-id="${escapeHtml(item.id)}">حذف</button></div>
      </article>`).join('');
  }

  const articleForm = $('#article-form');
  const articleEditId = $('#article-edit-id');
  const articleCoverFile = $('#article-cover');
  const articlePdfFile = $('#article-pdf');

  function syncArticleFormMode() {
    const editing = Boolean(articleEditId.value);
    $('#article-form-heading').textContent = editing ? 'ویرایش مقاله' : 'انتشار مقاله جدید';
    $('#article-submit').innerHTML = editing ? 'ذخیره تغییرات <span>←</span>' : 'انتشار مقاله <span>←</span>';
    $('#article-cancel-edit').hidden = !editing;
    $('#article-remove-cover-wrap').hidden = !editing || !articleCoverFile.dataset.hasCover;
    $('#article-remove-pdf-wrap').hidden = !editing || !articlePdfFile.dataset.hasPdf;
    articleCoverFile.required = false;
    articlePdfFile.required = false;
  }
  function resetArticleEditor() {
    articleForm.reset(); articleEditId.value = '';
    delete articleCoverFile.dataset.hasCover; delete articlePdfFile.dataset.hasPdf;
    $('#article-cover-name').textContent = 'هنوز فایلی انتخاب نشده';
    $('#article-cover-prompt').textContent = 'تصویر شاخص (اختیاری)';
    $('#article-pdf-name').textContent = 'هنوز فایلی انتخاب نشده';
    $('#article-remove-cover').checked = false; $('#article-remove-pdf').checked = false;
    syncArticleFormMode();
  }
  articleCoverFile.addEventListener('change', (event) => { $('#article-cover-name').textContent = event.target.files[0]?.name || 'هنوز فایلی انتخاب نشده'; });
  articlePdfFile.addEventListener('change', (event) => { $('#article-pdf-name').textContent = event.target.files[0]?.name || 'هنوز فایلی انتخاب نشده'; });
  $('#article-cancel-edit').addEventListener('click', resetArticleEditor);

  function startArticleEdit(id) {
    const article = articleItems.find((entry) => String(entry.id) === String(id));
    if (!article) return say('مقاله موردنظر در فهرست پیدا نشد؛ فهرست را دوباره بارگذاری کن.', true);
    switchTab('articles'); articleEditId.value = article.id;
    articleForm.elements.title.value = article.title || '';
    articleForm.elements.author.value = article.author || '';
    articleForm.elements.category.value = article.category || '';
    articleForm.elements.date.value = article.date || '';
    articleForm.elements.excerpt.value = article.excerpt || '';
    articleForm.elements.body.value = article.body || '';
    articleCoverFile.value = ''; articlePdfFile.value = '';
    articleCoverFile.dataset.hasCover = article.cover ? 'true' : '';
    articlePdfFile.dataset.hasPdf = articlePdf(article) ? 'true' : '';
    $('#article-cover-name').textContent = article.cover ? `تصویر فعلی: ${article.cover.split('/').pop()}` : 'تصویر شاخص ثبت نشده';
    $('#article-pdf-name').textContent = articlePdf(article) ? `PDF فعلی: ${articlePdf(article).split('/').pop()}` : 'ضمیمه PDF ثبت نشده';
    $('#article-remove-cover').checked = false; $('#article-remove-pdf').checked = false;
    syncArticleFormMode(); articleForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  articleForm.addEventListener('submit', (event) => {
    event.preventDefault();
    runForm(articleForm, async (form) => {
      const editingId = String(form.get('editId') || '');
      const items = await readJson('data/articles.json');
      const old = editingId ? items.find((item) => String(item.id) === editingId) : null;
      if (editingId && !old) throw new Error('مقاله برای ویرایش پیدا نشد. فهرست را دوباره بارگذاری کن.');
      const body = String(form.get('body') || '').trim();
      const coverFile = form.get('cover');
      const pdfFile = form.get('pdf');
      let cover = old?.cover || '';
      let pdf = articlePdf(old);
      if (coverFile && coverFile.size) cover = await saveAsset(coverFile, 'article-cover', 'image');
      else if (old && $('#article-remove-cover').checked) cover = '';
      if (pdfFile && pdfFile.size) pdf = await saveAsset(pdfFile, 'article-pdf', 'pdf');
      else if (old && $('#article-remove-pdf').checked) pdf = '';

      const record = {
        ...(old || { id: uid() }),
        title: String(form.get('title') || '').trim(), author: String(form.get('author') || '').trim() || 'تحریریه انجمن',
        category: String(form.get('category') || '').trim() || 'مقاله',
        date: String(form.get('date') || '') || old?.date || new Date().toISOString().slice(0, 10),
        excerpt: String(form.get('excerpt') || '').trim() || body.slice(0, 180), body, cover, pdf
      };
      if (old) {
        const index = items.findIndex((item) => String(item.id) === editingId);
        items[index] = record;
        await putFile('data/articles.json', JSON.stringify(items, null, 2), 'ویرایش مقاله انجمن');
        let warning = '';
        if (old.cover && old.cover !== cover) warning += await cleanupUnusedAsset(old.cover, 'تصویر شاخص قبلی مقاله');
        if (articlePdf(old) && articlePdf(old) !== pdf) warning += await cleanupUnusedAsset(articlePdf(old), 'PDF قبلی مقاله');
        return warning;
      }
      items.push(record);
      await putFile('data/articles.json', JSON.stringify(items, null, 2), 'انتشار مقاله جدید');
      return '';
    }, resetArticleEditor);
  });

  // اعضای انجمن: افزودن، ویرایش، جایگزینی عکس و حذف
  function renderTeamManagement() {
    const target = $('#team-management-list');
    if (!teamItems.length) { target.innerHTML = '<div class="management-placeholder">هنوز عضوی در سایت معرفی نشده است.</div>'; return; }
    target.innerHTML = teamItems.slice().reverse().map((member) => `
      <article class="management-item team-management-item">
        ${member.image ? `<img class="management-thumb member-management-thumb" src="${escapeHtml(member.image)}" alt="${escapeHtml(member.name)}" loading="lazy">` : '<div class="management-thumb management-thumb-placeholder">◉</div>'}
        <div class="management-item-info"><strong>${escapeHtml(member.name || 'بدون نام')}</strong><span>${escapeHtml(member.role || 'بدون سمت')}</span><small>${escapeHtml(member.bio || 'بدون توضیح')}</small></div>
        <div class="management-item-actions"><button class="btn btn-ghost btn-small" type="button" data-action="edit-team" data-id="${escapeHtml(member.id)}">ویرایش</button><button class="btn btn-danger btn-small" type="button" data-action="delete-team" data-id="${escapeHtml(member.id)}">حذف</button></div>
      </article>`).join('');
  }

  const teamForm = $('#team-form');
  const teamEditId = $('#team-edit-id');
  const teamFile = $('#team-file');
  function syncTeamFormMode() {
    const editing = Boolean(teamEditId.value);
    teamFile.required = !editing;
    $('#team-form-heading').textContent = editing ? 'ویرایش عضو انجمن' : 'افزودن عضو انجمن';
    $('#team-submit').innerHTML = editing ? 'ذخیره تغییرات <span>←</span>' : 'افزودن عضو <span>←</span>';
    $('#team-cancel-edit').hidden = !editing;
    $('#team-remove-image-wrap').hidden = !editing || !teamFile.dataset.hasImage;
  }
  function resetTeamEditor() {
    teamForm.reset(); teamEditId.value = ''; delete teamFile.dataset.hasImage;
    $('#team-file-name').textContent = 'هنوز فایلی انتخاب نشده';
    $('#team-file-prompt').textContent = 'تصویر عضو را انتخاب کن';
    $('#team-remove-image').checked = false; syncTeamFormMode();
  }
  teamFile.addEventListener('change', (event) => { $('#team-file-name').textContent = event.target.files[0]?.name || 'هنوز فایلی انتخاب نشده'; });
  $('#team-cancel-edit').addEventListener('click', resetTeamEditor);

  function startTeamEdit(id) {
    const member = teamItems.find((entry) => String(entry.id) === String(id));
    if (!member) return say('عضو موردنظر در فهرست پیدا نشد؛ فهرست را دوباره بارگذاری کن.', true);
    switchTab('team'); teamEditId.value = member.id;
    teamForm.elements.name.value = member.name || '';
    teamForm.elements.role.value = member.role || '';
    teamForm.elements.bio.value = member.bio || '';
    teamFile.value = ''; teamFile.dataset.hasImage = member.image ? 'true' : '';
    $('#team-file-name').textContent = member.image ? `تصویر فعلی: ${member.image.split('/').pop()}` : 'تصویر ثبت نشده';
    $('#team-remove-image').checked = false;
    syncTeamFormMode(); teamForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  teamForm.addEventListener('submit', (event) => {
    event.preventDefault();
    runForm(teamForm, async (form) => {
      const editingId = String(form.get('editId') || '');
      const items = await readJson('data/team.json');
      const old = editingId ? items.find((item) => String(item.id) === editingId) : null;
      if (editingId && !old) throw new Error('عضو برای ویرایش پیدا نشد. فهرست را دوباره بارگذاری کن.');
      const selectedFile = form.get('image');
      let image = old?.image || '';
      if (selectedFile && selectedFile.size) image = await saveAsset(selectedFile, 'member', 'image');
      else if (old && $('#team-remove-image').checked) image = '';
      if (!editingId && !image) throw new Error('برای عضو جدید، تصویر انتخاب کن.');
      const record = {
        ...(old || { id: uid() }),
        name: String(form.get('name') || '').trim(), role: String(form.get('role') || '').trim(),
        bio: String(form.get('bio') || '').trim(), image
      };
      if (old) {
        const index = items.findIndex((item) => String(item.id) === editingId);
        items[index] = record;
        await putFile('data/team.json', JSON.stringify(items, null, 2), 'ویرایش اطلاعات عضو انجمن');
        if (old.image && old.image !== image) return cleanupUnusedAsset(old.image, 'عکس قبلی عضو انجمن');
      } else {
        items.push(record);
        await putFile('data/team.json', JSON.stringify(items, null, 2), 'افزودن عضو جدید انجمن');
      }
      return '';
    }, resetTeamEditor);
  });

  // حذف محتوا: اول داده‌ی JSON تغییر می‌کند، سپس فایل بلااستفاده پاک می‌شود.
  async function deleteGalleryItem(id) {
    const item = galleryItems.find((entry) => String(entry.id) === String(id));
    if (!item) throw new Error('رسانه موردنظر پیدا نشد.');
    if (!window.confirm(`رسانه «${item.title || 'بدون عنوان'}» از گالری حذف شود؟`)) return;
    const next = galleryItems.filter((entry) => String(entry.id) !== String(id));
    await putFile('data/gallery.json', JSON.stringify(next, null, 2), 'حذف رسانه از گالری');
    galleryItems = next;
    const warning = await cleanupUnusedAsset(mediaPath(item), 'گالری');
    await refreshManagementLists(); say(`رسانه از گالری حذف شد.${warning || ''}`);
  }

  async function deleteArticle(id) {
    const article = articleItems.find((entry) => String(entry.id) === String(id));
    if (!article) throw new Error('مقاله موردنظر پیدا نشد.');
    if (!window.confirm(`مقاله «${article.title || 'بدون عنوان'}» حذف شود؟`)) return;
    const next = articleItems.filter((entry) => String(entry.id) !== String(id));
    await putFile('data/articles.json', JSON.stringify(next, null, 2), 'حذف مقاله از سایت');
    articleItems = next;
    let warning = await cleanupUnusedAsset(article.cover, 'مقاله');
    warning += await cleanupUnusedAsset(articlePdf(article), 'PDF مقاله');
    if (articleEditId.value === String(id)) resetArticleEditor();
    await refreshManagementLists(); say(`مقاله از سایت حذف شد.${warning || ''}`);
  }

  async function deleteTeamMember(id) {
    const member = teamItems.find((entry) => String(entry.id) === String(id));
    if (!member) throw new Error('عضو موردنظر پیدا نشد.');
    if (!window.confirm(`عضو «${member.name || 'بدون نام'}» از فهرست انجمن حذف شود؟`)) return;
    const next = teamItems.filter((entry) => String(entry.id) !== String(id));
    await putFile('data/team.json', JSON.stringify(next, null, 2), 'حذف عضو از انجمن');
    teamItems = next;
    const warning = await cleanupUnusedAsset(member.image, 'عکس عضو انجمن');
    if (teamEditId.value === String(id)) resetTeamEditor();
    await refreshManagementLists(); say(`عضو از فهرست انجمن حذف شد.${warning || ''}`);
  }

  $('#gallery-management-list').addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]'); if (!button) return;
    try { ensureConnection(); if (button.dataset.action === 'edit-gallery') startGalleryEdit(button.dataset.id); if (button.dataset.action === 'delete-gallery') await deleteGalleryItem(button.dataset.id); }
    catch (error) { say(error.message, true); }
  });
  $('#article-management-list').addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]'); if (!button) return;
    try { ensureConnection(); if (button.dataset.action === 'edit-article') startArticleEdit(button.dataset.id); if (button.dataset.action === 'delete-article') await deleteArticle(button.dataset.id); }
    catch (error) { say(error.message, true); }
  });
  $('#team-management-list').addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]'); if (!button) return;
    try { ensureConnection(); if (button.dataset.action === 'edit-team') startTeamEdit(button.dataset.id); if (button.dataset.action === 'delete-team') await deleteTeamMember(button.dataset.id); }
    catch (error) { say(error.message, true); }
  });

  fillLandingForm(defaultLanding());
  syncGalleryFormMode(); syncArticleFormMode(); syncTeamFormMode();
})();
