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
  const feedback = $('#admin-feedback');

  const say = (message, isError = false) => {
    feedback.replaceChildren();
    const node = document.createElement('div');
    node.className = `feedback-message${isError ? ' error' : ''}`;
    node.textContent = message;
    feedback.appendChild(node);
    clearTimeout(say.timer);
    say.timer = setTimeout(() => feedback.replaceChildren(), 8000);
  };

  const config = () => ({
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
    const c = config();
    return `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}${path}`;
  };

  const apiPath = (path) => {
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    return `${repoApi(`/contents/${encoded}`)}?ref=${encodeURIComponent(config().branch)}`;
  };

  const encodeText = (text) => {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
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
    const body = {
      message,
      content: isBase64 ? content : encodeText(content),
      branch: config().branch
    };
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
      method: 'DELETE',
      headers: headers(),
      body: JSON.stringify({ message, sha: file.sha, branch: config().branch })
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

  const slug = (value) => String(value || 'file')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\u0600-\u06FF-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'file';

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

  const mediaPath = (item) => item?.type === 'video' || item?.video
    ? (item.video || item.path || '')
    : (item?.image || item?.path || '');

  const articleCover = (article) => article?.cover || '';

  async function cleanupUnusedAsset(path, description) {
    if (!path || !path.startsWith('assets/uploads/')) return '';
    try {
      const [gallery, articles, team] = await Promise.all([
        readJson('data/gallery.json'), readJson('data/articles.json'), readJson('data/team.json')
      ]);
      const stillUsed = gallery.some((item) => mediaPath(item) === path)
        || articles.some((item) => articleCover(item) === path)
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
      mp4: 'video/mp4', webm: 'video/webm',
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
      webp: 'image/webp', gif: 'image/gif'
    };
    return types[extension] || (type === 'video' ? 'video/mp4' : 'image/jpeg');
  }

  async function saveAsset(file, prefix, type) {
    if (!file) return '';
    const isVideo = type === 'video';
    const maxSize = isVideo ? 20 * 1024 * 1024 : 8 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new Error(isVideo ? 'حجم ویدیو باید حداکثر ۲۰ مگابایت باشد.' : 'حجم تصویر باید حداکثر ۸ مگابایت باشد.');
    }

    const allowed = isVideo
      ? ['video/mp4', 'video/webm']
      : ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (file.type && !allowed.includes(file.type)) {
      throw new Error(isVideo ? 'فرمت ویدیو باید MP4 یا WebM باشد.' : 'فرمت تصویر باید PNG، JPG، WEBP یا GIF باشد.');
    }

    const fallbackExtension = isVideo ? 'mp4' : 'jpg';
    const extension = (file.name.split('.').pop() || fallbackExtension).toLowerCase().replace(/[^a-z0-9]/g, '') || fallbackExtension;
    const allowedExtensions = isVideo ? ['mp4', 'webm'] : ['png', 'jpg', 'jpeg', 'webp', 'gif'];
    if (!allowedExtensions.includes(extension)) {
      throw new Error(isVideo ? 'پسوند فایل ویدیو باید MP4 یا WebM باشد.' : 'پسوند فایل تصویر پشتیبانی نمی‌شود.');
    }
    const path = `assets/uploads/${prefix}-${Date.now()}-${slug(file.name.replace(/\.[^.]+$/, ''))}.${extension}`;
    const content = await fileBase64(file);
    await putFile(path, content, `افزودن ${isVideo ? 'ویدیو' : 'تصویر'} ${file.name}`, true);
    return path;
  }

  async function runForm(form, operation, onSuccess) {
    const button = form.querySelector('button[type="submit"]');
    const oldLabel = button.textContent;
    button.disabled = true;
    button.textContent = 'در حال ذخیره…';
    try {
      ensureConnection();
      const warning = await operation(new FormData(form));
      if (onSuccess) onSuccess();
      await refreshManagementLists();
      say(`تغییرات با موفقیت در GitHub ثبت شد.${warning || ''} پس از تکمیل انتشار GitHub Pages در سایت دیده می‌شود.`);
    } catch (error) {
      say(error.message || 'خطای نامشخص رخ داد.', true);
    } finally {
      button.disabled = false;
      button.textContent = oldLabel;
      syncGalleryFormMode();
      syncArticleFormMode();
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

  document.querySelectorAll('.admin-tab').forEach((button) => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
  });

  // اتصال به مخزن و خواندن فهرست محتوا
  $('#connect-btn').addEventListener('click', async () => {
    const c = config();
    const enteredToken = $('#github-token').value.trim();
    if (!c.owner || !c.repo || !enteredToken) {
      say('نام کاربری، نام مخزن و توکن را وارد کن.', true);
      return;
    }
    token = enteredToken;
    const button = $('#connect-btn');
    button.disabled = true;
    button.textContent = 'در حال بررسی…';
    try {
      const response = await fetch(repoApi(''), { headers: headers() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'اتصال برقرار نشد.');
      if (!$('#repo-branch').value.trim()) $('#repo-branch').value = result.default_branch || 'main';
      localStorage.setItem(configKey, JSON.stringify(config()));
      connected = true;
      $('#connection-status').textContent = 'متصل شد';
      $('#connection-status').classList.add('connected');
      await refreshManagementLists();
      say(`اتصال با مخزن ${c.owner}/${c.repo} برقرار شد و فهرست محتوا بارگذاری شد.`);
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
    token = '';
    connected = false;
    galleryItems = [];
    articleItems = [];
    $('#github-token').value = '';
    $('#connection-status').textContent = 'متصل نشده';
    $('#connection-status').classList.remove('connected');
    $('#gallery-management-list').innerHTML = '<div class="management-placeholder">برای نمایش رسانه‌ها ابتدا به GitHub متصل شو.</div>';
    $('#article-management-list').innerHTML = '<div class="management-placeholder">برای نمایش مقالات ابتدا به GitHub متصل شو.</div>';
    say('توکن از حافظه این زبانه پاک شد.');
  });

  async function refreshManagementLists() {
    ensureConnection();
    $('#gallery-management-list').innerHTML = '<div class="management-placeholder">در حال دریافت فهرست رسانه‌ها…</div>';
    $('#article-management-list').innerHTML = '<div class="management-placeholder">در حال دریافت فهرست مقالات…</div>';
    const [gallery, articles] = await Promise.all([
      readJson('data/gallery.json'), readJson('data/articles.json')
    ]);
    galleryItems = gallery;
    articleItems = articles;
    renderGalleryManagement();
    renderArticleManagement();
  }

  document.querySelectorAll('[data-refresh]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        ensureConnection();
        await refreshManagementLists();
        say('فهرست محتوا به‌روزرسانی شد.');
      } catch (error) {
        say(error.message, true);
      }
    });
  });

  function renderGalleryManagement() {
    const target = $('#gallery-management-list');
    if (!galleryItems.length) {
      target.innerHTML = '<div class="management-placeholder">هنوز رسانه‌ای در گالری ثبت نشده است.</div>';
      return;
    }
    target.innerHTML = galleryItems.slice().reverse().map((item) => {
      const isVideo = item.type === 'video' || Boolean(item.video);
      const path = mediaPath(item);
      const preview = isVideo
        ? `<video class="management-thumb" preload="metadata" muted playsinline src="${escapeHtml(path)}"></video>`
        : `<img class="management-thumb" src="${escapeHtml(path)}" alt="${escapeHtml(item.title)}" loading="lazy">`;
      return `<article class="management-item">
        ${preview}
        <div class="management-item-info"><strong>${escapeHtml(item.title || 'بدون عنوان')}</strong><span>${escapeHtml(item.category || 'انجمن')} · ${isVideo ? 'ویدیو' : 'تصویر'}</span></div>
        <div class="management-item-actions"><button class="btn btn-ghost btn-small" type="button" data-action="edit-gallery" data-id="${escapeHtml(item.id)}">ویرایش</button><button class="btn btn-danger btn-small" type="button" data-action="delete-gallery" data-id="${escapeHtml(item.id)}">حذف</button></div>
      </article>`;
    }).join('');
  }

  function renderArticleManagement() {
    const target = $('#article-management-list');
    if (!articleItems.length) {
      target.innerHTML = '<div class="management-placeholder">هنوز مقاله‌ای ثبت نشده است.</div>';
      return;
    }
    target.innerHTML = articleItems.slice().reverse().map((item) => `
      <article class="management-item article-management-item">
        ${item.cover ? `<img class="management-thumb" src="${escapeHtml(item.cover)}" alt="" loading="lazy">` : '<div class="management-thumb management-thumb-placeholder">▤</div>'}
        <div class="management-item-info"><strong>${escapeHtml(item.title || 'بدون عنوان')}</strong><span>${escapeHtml(item.author || 'تحریریه انجمن')} · ${escapeHtml(item.category || 'مقاله')}</span><small>${escapeHtml(item.excerpt || String(item.body || '').slice(0, 110))}</small></div>
        <div class="management-item-actions"><button class="btn btn-ghost btn-small" type="button" data-action="edit-article" data-id="${escapeHtml(item.id)}">ویرایش</button><button class="btn btn-danger btn-small" type="button" data-action="delete-article" data-id="${escapeHtml(item.id)}">حذف</button></div>
      </article>`).join('');
  }

  // مدیریت فرم رسانه
  const galleryForm = $('#gallery-form');
  const galleryFile = $('#gallery-file');
  const galleryType = $('#gallery-media-type');
  const galleryEditId = $('#gallery-edit-id');

  function updateGalleryFileType() {
    const video = galleryType.value === 'video';
    galleryFile.accept = video ? 'video/mp4,video/webm' : 'image/png,image/jpeg,image/webp,image/gif';
    $('#gallery-file-prompt').textContent = video ? 'انتخاب ویدیو' : 'انتخاب تصویر';
    $('#gallery-file-help').textContent = video ? 'MP4 یا WebM · حداکثر ۲۰ مگابایت' : 'PNG، JPG، WEBP یا GIF · حداکثر ۸ مگابایت';
  }

  function syncGalleryFormMode() {
    const editing = Boolean(galleryEditId.value);
    galleryFile.required = !editing;
    $('#gallery-edit-file-hint').hidden = !editing;
    $('#gallery-cancel-edit').hidden = !editing;
    $('#gallery-form-heading').textContent = editing ? 'ویرایش رسانه گالری' : 'افزودن عکس یا ویدیو به گالری';
    $('#gallery-submit').innerHTML = editing ? 'ذخیره تغییرات <span>←</span>' : 'آپلود و انتشار در گالری <span>←</span>';
    updateGalleryFileType();
  }

  function resetGalleryEditor() {
    galleryForm.reset();
    galleryEditId.value = '';
    $('#gallery-file-name').textContent = 'هنوز فایلی انتخاب نشده';
    syncGalleryFormMode();
  }

  galleryType.addEventListener('change', () => {
    galleryFile.value = '';
    $('#gallery-file-name').textContent = 'هنوز فایلی انتخاب نشده';
    updateGalleryFileType();
  });
  galleryFile.addEventListener('change', (event) => {
    $('#gallery-file-name').textContent = event.target.files[0]?.name || 'هنوز فایلی انتخاب نشده';
  });
  $('#gallery-cancel-edit').addEventListener('click', resetGalleryEditor);

  function startGalleryEdit(id) {
    const item = galleryItems.find((entry) => String(entry.id) === String(id));
    if (!item) return say('رسانه موردنظر در فهرست پیدا نشد؛ فهرست را دوباره بارگذاری کن.', true);
    switchTab('gallery');
    galleryEditId.value = item.id;
    galleryForm.elements.title.value = item.title || '';
    galleryForm.elements.category.value = item.category || '';
    galleryType.value = item.type === 'video' || item.video ? 'video' : 'image';
    galleryFile.value = '';
    $('#gallery-file-name').textContent = `فایل فعلی: ${mediaPath(item).split('/').pop() || 'ثبت شده'}`;
    syncGalleryFormMode();
    $('#gallery-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      if (!editingId && (!file || !file.size)) throw new Error('یک فایل تصویر یا ویدیو انتخاب کن.');
      const actualType = file && file.size ? selectedType : (old?.type === 'video' || old?.video ? 'video' : 'image');
      let newPath = '';
      if (file && file.size) newPath = await saveAsset(file, actualType === 'video' ? 'gallery-video' : 'gallery', actualType);

      const record = old ? { ...old } : { id: uid(), createdAt: new Date().toISOString() };
      record.title = String(form.get('title') || '').trim();
      record.category = String(form.get('category') || '').trim();
      if (newPath) {
        if (old) record._previousMediaPath = mediaPath(old);
        delete record.image;
        delete record.video;
        record.type = actualType;
        record[actualType === 'video' ? 'video' : 'image'] = newPath;
        record.mimeType = inferMimeType(file, actualType);
      } else if (!old) {
        throw new Error('فایل رسانه انتخاب نشده است.');
      }

      if (old) {
        const index = items.findIndex((item) => String(item.id) === editingId);
        const previousPath = mediaPath(old);
        delete record._previousMediaPath;
        items[index] = record;
        await putFile('data/gallery.json', JSON.stringify(items, null, 2), 'ویرایش رسانه گالری');
        if (newPath && previousPath && previousPath !== newPath) return cleanupUnusedAsset(previousPath, 'قدیمی گالری');
      } else {
        items.push(record);
        await putFile('data/gallery.json', JSON.stringify(items, null, 2), `افزودن ${actualType === 'video' ? 'ویدیو' : 'تصویر'} جدید به گالری`);
      }
      return '';
    }, resetGalleryEditor);
  });

  // مدیریت فرم مقاله
  const articleForm = $('#article-form');
  const articleEditId = $('#article-edit-id');
  const articleCoverFile = $('#article-cover');

  function syncArticleFormMode() {
    const editing = Boolean(articleEditId.value);
    $('#article-form-heading').textContent = editing ? 'ویرایش مقاله' : 'انتشار مقاله جدید';
    $('#article-submit').innerHTML = editing ? 'ذخیره تغییرات <span>←</span>' : 'انتشار مقاله <span>←</span>';
    $('#article-cancel-edit').hidden = !editing;
    $('#article-remove-cover-wrap').hidden = !editing || !articleCoverFile.dataset.hasCover;
  }

  function resetArticleEditor() {
    articleForm.reset();
    articleEditId.value = '';
    delete articleCoverFile.dataset.hasCover;
    $('#article-cover-name').textContent = 'هنوز فایلی انتخاب نشده';
    $('#article-cover-prompt').textContent = 'تصویر شاخص (اختیاری)';
    syncArticleFormMode();
  }

  articleCoverFile.addEventListener('change', (event) => {
    $('#article-cover-name').textContent = event.target.files[0]?.name || 'هنوز فایلی انتخاب نشده';
  });
  $('#article-cancel-edit').addEventListener('click', resetArticleEditor);

  function startArticleEdit(id) {
    const article = articleItems.find((entry) => String(entry.id) === String(id));
    if (!article) return say('مقاله موردنظر در فهرست پیدا نشد؛ فهرست را دوباره بارگذاری کن.', true);
    switchTab('articles');
    articleEditId.value = article.id;
    articleForm.elements.title.value = article.title || '';
    articleForm.elements.author.value = article.author || '';
    articleForm.elements.category.value = article.category || '';
    articleForm.elements.date.value = article.date || '';
    articleForm.elements.excerpt.value = article.excerpt || '';
    articleForm.elements.body.value = article.body || '';
    articleCoverFile.value = '';
    articleCoverFile.dataset.hasCover = article.cover ? 'true' : '';
    $('#article-cover-name').textContent = article.cover ? `تصویر فعلی: ${article.cover.split('/').pop()}` : 'تصویر شاخص ثبت نشده';
    $('#article-remove-cover').checked = false;
    syncArticleFormMode();
    $('#article-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      let cover = old?.cover || '';
      if (coverFile && coverFile.size) cover = await saveAsset(coverFile, 'article', 'image');
      else if (old && $('#article-remove-cover').checked) cover = '';

      const record = {
        ...(old || { id: uid() }),
        title: String(form.get('title') || '').trim(),
        author: String(form.get('author') || '').trim() || 'تحریریه انجمن',
        category: String(form.get('category') || '').trim() || 'مقاله',
        date: String(form.get('date') || '') || old?.date || new Date().toISOString().slice(0, 10),
        excerpt: String(form.get('excerpt') || '').trim() || body.slice(0, 180),
        body,
        cover
      };

      if (old) {
        const index = items.findIndex((item) => String(item.id) === editingId);
        items[index] = record;
        await putFile('data/articles.json', JSON.stringify(items, null, 2), 'ویرایش مقاله انجمن');
        if (old.cover && old.cover !== cover) return cleanupUnusedAsset(old.cover, 'تصویر شاخص قبلی مقاله');
      } else {
        items.push(record);
        await putFile('data/articles.json', JSON.stringify(items, null, 2), 'انتشار مقاله جدید');
      }
      return '';
    }, resetArticleEditor);
  });

  // افزودن عضو انجمن (همان قابلیت قبلی)
  const teamForm = $('#team-form');
  $('#team-file').addEventListener('change', (event) => {
    $('#team-file-name').textContent = event.target.files[0]?.name || 'هنوز فایلی انتخاب نشده';
  });
  teamForm.addEventListener('submit', (event) => {
    event.preventDefault();
    runForm(teamForm, async (form) => {
      const file = form.get('image');
      if (!file || !file.size) throw new Error('تصویر عضو را انتخاب کن.');
      const image = await saveAsset(file, 'member', 'image');
      const items = await readJson('data/team.json');
      items.push({
        id: uid(), name: String(form.get('name') || '').trim(),
        role: String(form.get('role') || '').trim(), bio: String(form.get('bio') || '').trim(), image
      });
      await putFile('data/team.json', JSON.stringify(items, null, 2), 'افزودن عضو جدید انجمن');
      return '';
    }, () => {
      teamForm.reset();
      $('#team-file-name').textContent = 'هنوز فایلی انتخاب نشده';
    });
  });

  // حذف محتوا: ابتدا JSON به‌روز می‌شود، سپس فایل رسانه‌ای بدون استفاده پاک می‌شود.
  async function deleteGalleryItem(id) {
    const item = galleryItems.find((entry) => String(entry.id) === String(id));
    if (!item) throw new Error('رسانه موردنظر پیدا نشد.');
    if (!window.confirm(`رسانه «${item.title || 'بدون عنوان'}» از گالری حذف شود؟`)) return;
    const next = galleryItems.filter((entry) => String(entry.id) !== String(id));
    await putFile('data/gallery.json', JSON.stringify(next, null, 2), 'حذف رسانه از گالری');
    galleryItems = next;
    const cleanupWarning = await cleanupUnusedAsset(mediaPath(item), 'گالری');
    await refreshManagementLists();
    say(`رسانه از گالری حذف شد.${cleanupWarning || ''}`);
  }

  async function deleteArticle(id) {
    const article = articleItems.find((entry) => String(entry.id) === String(id));
    if (!article) throw new Error('مقاله موردنظر پیدا نشد.');
    if (!window.confirm(`مقاله «${article.title || 'بدون عنوان'}» حذف شود؟ این کار متن مقاله را از سایت حذف می‌کند.`)) return;
    const next = articleItems.filter((entry) => String(entry.id) !== String(id));
    await putFile('data/articles.json', JSON.stringify(next, null, 2), 'حذف مقاله از سایت');
    articleItems = next;
    const cleanupWarning = await cleanupUnusedAsset(article.cover, 'مقاله');
    if (articleEditId.value === String(id)) resetArticleEditor();
    await refreshManagementLists();
    say(`مقاله از سایت حذف شد.${cleanupWarning || ''}`);
  }

  $('#gallery-management-list').addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    try {
      ensureConnection();
      if (button.dataset.action === 'edit-gallery') startGalleryEdit(button.dataset.id);
      if (button.dataset.action === 'delete-gallery') await deleteGalleryItem(button.dataset.id);
    } catch (error) {
      say(error.message, true);
    }
  });

  $('#article-management-list').addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    try {
      ensureConnection();
      if (button.dataset.action === 'edit-article') startArticleEdit(button.dataset.id);
      if (button.dataset.action === 'delete-article') await deleteArticle(button.dataset.id);
    } catch (error) {
      say(error.message, true);
    }
  });

  syncGalleryFormMode();
  syncArticleFormMode();
})();
