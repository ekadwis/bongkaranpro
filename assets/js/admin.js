document.addEventListener('DOMContentLoaded', async () => {
    const {
        AUTH_SESSION_KEY,
        esc,
        slugify,
        resolveImgSrc,
        loadAll,
        saveLocalOverride,
        clearLocalOverrides,
        sha256Hex,
        processImageFile,
        getGitHubConfig,
        saveGitHubConfig,
        githubPutFile,
        githubSaveJson,
    } = window.BPStore;

    const showToast = (msg, isError = false) => {
        const el = document.getElementById('toastMsg');
        if (!el) return;
        el.textContent = msg;
        el.style.borderLeftColor = isError ? '#DC2626' : '#EB8900';
        el.classList.add('show');
        clearTimeout(el._timer);
        el._timer = setTimeout(() => el.classList.remove('show'), 4200);
    };

    let state = {
        settings: {},
        projects: [],
        articles: [],
        gallery: [],
        media: [],
    };

    const reloadData = async () => {
        const loaded = await loadAll('../');
        state.settings = loaded.settings || {};
        state.projects = Array.isArray(loaded.projects) ? loaded.projects : [];
        state.articles = Array.isArray(loaded.articles) ? loaded.articles : [];
        state.gallery  = Array.isArray(loaded.gallery) ? loaded.gallery : [];
        state.media    = Array.isArray(loaded.media) ? loaded.media : [];
    };

    await reloadData();

    // ================= AUTHENTICATION CHECK =================
    const loginScreen = document.getElementById('loginScreen');
    const dashboardShell = document.getElementById('dashboardShell');
    const isLogged = sessionStorage.getItem(AUTH_SESSION_KEY) === '1';

    if (!isLogged) {
        loginScreen.style.display = 'flex';
        dashboardShell.style.display = 'none';

        document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const user = document.getElementById('loginUser').value.trim();
            const pass = document.getElementById('loginPass').value;
            const errEl = document.getElementById('loginError');
            errEl.style.display = 'none';

            const validUser = state.settings.admin_username || 'admin';
            const inputHash = await sha256Hex('bp_salt_2026:' + pass);
            const expectedHash = state.settings.admin_pass_sha256 || '';

            if (user === validUser && (inputHash === expectedHash || (!expectedHash && pass === 'admin123'))) {
                sessionStorage.setItem(AUTH_SESSION_KEY, '1');
                window.location.reload();
            } else {
                errEl.textContent = 'Username atau password tidak sesuai.';
                errEl.style.display = 'block';
            }
        });
        return;
    }

    loginScreen.style.display = 'none';
    dashboardShell.style.display = 'grid';

    document.getElementById('logoutBtn')?.addEventListener('click', () => {
        sessionStorage.removeItem(AUTH_SESSION_KEY);
        window.location.reload();
    });

    // ================= TABS & MODALS =================
    const switchTab = (tabId) => {
        document.querySelectorAll('.nav-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === tabId));
    };

    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('syncStatusBadge')?.addEventListener('click', () => switchTab('tab-github'));

    const openModal = (id) => document.getElementById(id)?.classList.add('open');
    const closeModal = (id) => document.getElementById(id)?.classList.remove('open');

    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
    document.querySelectorAll('.modal-backdrop').forEach(bd => {
        bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.remove('open'); });
    });

    // ================= UPLOAD & PERSIST HELPER =================
    /**
     * Handles image upload:
     * - If GitHub Sync is active: uploads real .jpg into `img/uploads/...` in repo & returns `img/uploads/...`
     * - If Preview Mode (no token): returns compressed JPEG DataURL so instant preview works immediately!
     */
    async function resolveImageUpload(fileInputEl, fallbackPath, prefix = 'upload') {
        if (!fileInputEl || !fileInputEl.files || !fileInputEl.files[0]) {
            return fallbackPath;
        }
        const file = fileInputEl.files[0];
        const processed = await processImageFile(file, 1280, 0.84);
        const cfg = getGitHubConfig();

        if (cfg.token && cfg.repo) {
            const cleanName = slugify(file.name.replace(/\.[^.]+$/, '')).slice(0, 32);
            const filename = `${prefix}-${cleanName}-${Date.now()}.${processed.ext}`;
            const repoPath = `img/uploads/${filename}`;
            await githubPutFile(repoPath, processed.base64Content, `Upload gambar: ${filename}`);

            state.media.unshift({ path: repoPath, name: filename, source: 'Upload Admin' });
            saveLocalOverride('media', state.media);
            await githubSaveJson('media.json', state.media, `Update daftar media (${filename})`);
            return repoPath;
        }

        // Instant Browser Preview Mode (no GitHub token needed to demo!)
        return processed.dataUrl;
    }

    async function persistCollection(key, jsonFilename, dataValue, commitMessage) {
        saveLocalOverride(key, dataValue);
        const cfg = getGitHubConfig();
        if (cfg.token && cfg.repo) {
            await githubSaveJson(jsonFilename, dataValue, commitMessage);
            return 'github';
        }
        return 'local';
    }

    // ================= RENDER UI =================
    const updateSyncBadge = () => {
        const badge = document.getElementById('syncStatusBadge');
        if (!badge) return;
        const cfg = getGitHubConfig();
        if (cfg.token && cfg.repo) {
            badge.style.background = '#DCFCE7';
            badge.style.color = '#166534';
            badge.style.borderColor = '#86EFAC';
            badge.innerHTML = `<i class="fab fa-github"></i> GitHub Sync Aktif: ${esc(cfg.repo)}`;
        } else {
            badge.style.background = '#FEF3C7';
            badge.style.color = '#92400E';
            badge.style.borderColor = '#FCD34D';
            badge.innerHTML = `<i class="fas fa-bolt"></i> Mode Preview Instan (Klik untuk Hubungkan GitHub)`;
        }
    };

    const updateKpis = () => {
        document.getElementById('kpiUpcoming').textContent = state.projects.filter(p => p.status === 'upcoming').length;
        document.getElementById('kpiOngoing').textContent = state.projects.filter(p => p.status === 'ongoing').length;
        document.getElementById('kpiCompleted').textContent = state.projects.filter(p => p.status === 'completed').length;
        document.getElementById('kpiArticles').textContent = state.articles.length;
    };

    const statusPillHtml = (st) => {
        if (st === 'upcoming') return '<span class="status-pill upcoming">Proyek Mendatang</span>';
        if (st === 'ongoing') return '<span class="status-pill ongoing">Sedang Dikerjakan</span>';
        return '<span class="status-pill completed">Proyek Selesai</span>';
    };

    const renderProjects = () => {
        const tbody = document.getElementById('projectsTableBody');
        if (!tbody) return;
        if (!state.projects.length) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:24px;">Belum ada proyek. Klik "Tambah Proyek Baru".</td></tr>';
            return;
        }
        tbody.innerHTML = state.projects.map(p => `
            <tr>
                <td><img src="${esc(resolveImgSrc(p.image, '../'))}" class="table-thumb" alt=""></td>
                <td>
                    <strong style="color:#002363; display:block;">${esc(p.title)}</strong>
                    <small style="color:#647084;"><i class="fas fa-location-dot"></i> ${esc(p.location)} ${p.client ? ' • ' + esc(p.client) : ''}</small>
                </td>
                <td>${esc(p.category || '-')}</td>
                <td>
                    ${statusPillHtml(p.status)}
                    <div style="font-size:11.5px; color:#647084; margin-top:4px;">${esc(p.schedule_date || '')}</div>
                </td>
                <td style="white-space:nowrap;">
                    <button type="button" class="btn btn-sm btn-outline" data-edit-prj="${esc(p.id)}"><i class="fas fa-pen"></i> Edit</button>
                    <button type="button" class="btn btn-sm btn-danger" data-del-prj="${esc(p.id)}"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('[data-edit-prj]').forEach(b => b.addEventListener('click', () => openEditProject(b.dataset.editPrj)));
        tbody.querySelectorAll('[data-del-prj]').forEach(b => b.addEventListener('click', () => deleteProject(b.dataset.delPrj)));
    };

    const renderArticles = () => {
        const tbody = document.getElementById('articlesTableBody');
        if (!tbody) return;
        if (!state.articles.length) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:24px;">Belum ada berita/artikel.</td></tr>';
            return;
        }
        tbody.innerHTML = state.articles.map(a => `
            <tr>
                <td><img src="${esc(resolveImgSrc(a.image, '../'))}" class="table-thumb" alt=""></td>
                <td>
                    <strong style="color:#002363; display:block;">${esc(a.title)}</strong>
                    <small style="color:#647084;">${esc((a.excerpt || '').slice(0, 90))}...</small>
                </td>
                <td>${esc(a.category || '-')}</td>
                <td>${esc(a.date || '-')}</td>
                <td style="white-space:nowrap;">
                    <a href="../artikel.html?slug=${encodeURIComponent(a.slug || a.id || '')}" target="_blank" class="btn btn-sm btn-outline" title="Lihat"><i class="fas fa-eye"></i></a>
                    <button type="button" class="btn btn-sm btn-outline" data-edit-art="${esc(a.id)}"><i class="fas fa-pen"></i> Edit</button>
                    <button type="button" class="btn btn-sm btn-danger" data-del-art="${esc(a.id)}"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('[data-edit-art]').forEach(b => b.addEventListener('click', () => openEditArticle(b.dataset.editArt)));
        tbody.querySelectorAll('[data-del-art]').forEach(b => b.addEventListener('click', () => deleteArticle(b.dataset.delArt)));
    };

    const renderGallery = () => {
        const grid = document.getElementById('adminGalleryGrid');
        if (!grid) return;
        grid.innerHTML = state.gallery.map(g => `
            <div class="admin-gal-card">
                <img src="${esc(resolveImgSrc(g.image, '../'))}" alt="${esc(g.title)}">
                <div class="admin-gal-info">
                    <div>
                        <small style="color:#EB8900; font-weight:700; display:block; font-size:10.5px;">${esc(g.category || '')}</small>
                        <span>${esc(g.title || '')}</span>
                    </div>
                    <button type="button" class="btn btn-sm btn-danger" data-del-gal="${esc(g.id)}" title="Hapus"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `).join('');

        grid.querySelectorAll('[data-del-gal]').forEach(b => b.addEventListener('click', () => deleteGallery(b.dataset.delGal)));
    };

    const renderSettings = () => {
        const s = state.settings || {};
        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
        setVal('set_site_name', s.site_name);
        setVal('set_tagline', s.tagline);
        setVal('set_phone_display', s.phone_display);
        setVal('set_phone_wa', s.phone_wa);
        setVal('set_email', s.email);
        setVal('set_address', s.address);
        setVal('set_coverage', s.coverage);
        setVal('set_wa_msg', s.wa_default_message);
        setVal('set_about_text', s.about_text);
        setVal('set_mission_text', s.mission_text);
        setVal('set_admin_user', s.admin_username || 'admin');

        const statsWrap = document.getElementById('statsInputsContainer');
        if (statsWrap) {
            const stats = Array.isArray(s.stats) ? s.stats : [];
            statsWrap.innerHTML = stats.map((st, idx) => `
                <div class="form-group" style="background:#F8FAFC; border:1px solid #DCE2EC; padding:12px;">
                    <label>Kotak Statistik #${idx + 1}</label>
                    <div style="display:flex; gap:8px; margin-bottom:6px;">
                        <input type="text" class="form-control stat-num" data-idx="${idx}" value="${esc(st.number)}" placeholder="Angka">
                        <input type="text" class="form-control stat-suf" data-idx="${idx}" value="${esc(st.suffix)}" placeholder="Akhiran" style="max-width:110px;">
                    </div>
                    <input type="text" class="form-control stat-lbl" data-idx="${idx}" value="${esc(st.label)}" placeholder="Keterangan">
                </div>
            `).join('');
        }

        const gh = getGitHubConfig();
        setVal('gh_repo', gh.repo);
        setVal('gh_branch', gh.branch || 'main');
        setVal('gh_token', gh.token || '');
    };

    const renderMediaPicker = (gridId, hiddenInputId, previewImgId, fileInputId) => {
        const grid = document.getElementById(gridId);
        if (!grid) return;
        const currentSelected = document.getElementById(hiddenInputId)?.value || '';
        grid.innerHTML = state.media.map(m => `
            <div class="media-item ${m.path === currentSelected ? 'selected' : ''}" data-path="${esc(m.path)}">
                <img src="${esc(resolveImgSrc(m.path, '../'))}" alt="${esc(m.name)}" loading="lazy">
                <small title="${esc(m.name)}">${esc(m.name)}</small>
            </div>
        `).join('');

        grid.querySelectorAll('.media-item').forEach(item => {
            item.addEventListener('click', () => {
                grid.querySelectorAll('.media-item').forEach(x => x.classList.remove('selected'));
                item.classList.add('selected');
                const path = item.dataset.path;
                document.getElementById(hiddenInputId).value = path;
                document.getElementById(previewImgId).src = resolveImgSrc(path, '../');
                const fi = document.getElementById(fileInputId);
                if (fi) fi.value = '';
            });
        });
    };

    const renderAll = () => {
        updateSyncBadge();
        updateKpis();
        renderProjects();
        renderArticles();
        renderGallery();
        renderSettings();
        renderMediaPicker('prjMediaGrid', 'prj_existing_image', 'prj_preview', 'prj_file');
        renderMediaPicker('artMediaGrid', 'art_existing_image', 'art_preview', 'art_file');
    };

    renderAll();

    // ================= MEDIA TOGGLES & PREVIEWS =================
    document.getElementById('btnTogglePrjMedia')?.addEventListener('click', () => {
        document.getElementById('prjMediaDrawer')?.classList.toggle('open');
    });
    document.getElementById('btnToggleArtMedia')?.addEventListener('click', () => {
        document.getElementById('artMediaDrawer')?.classList.toggle('open');
    });

    const wirePreview = (fileId, imgId) => {
        const fi = document.getElementById(fileId);
        const im = document.getElementById(imgId);
        fi?.addEventListener('change', () => {
            if (fi.files && fi.files[0]) im.src = URL.createObjectURL(fi.files[0]);
        });
    };
    wirePreview('prj_file', 'prj_preview');
    wirePreview('art_file', 'art_preview');

    // ================= PROJECTS CRUD =================
    document.getElementById('btnAddProject')?.addEventListener('click', () => {
        document.getElementById('projectForm').reset();
        document.getElementById('prj_id').value = '';
        document.getElementById('prj_status').value = 'upcoming';
        document.getElementById('prj_existing_image').value = 'img/hero-bongkar-gedung-cat-01.jpg';
        document.getElementById('prj_preview').src = '../img/hero-bongkar-gedung-cat-01.jpg';
        document.getElementById('projectModalTitle').textContent = 'Tambah Proyek Baru';
        renderMediaPicker('prjMediaGrid', 'prj_existing_image', 'prj_preview', 'prj_file');
        openModal('projectModal');
    });

    const openEditProject = (id) => {
        const p = state.projects.find(x => x.id === id);
        if (!p) return;
        document.getElementById('projectForm').reset();
        document.getElementById('prj_id').value = p.id;
        document.getElementById('prj_title').value = p.title || '';
        document.getElementById('prj_status').value = p.status || 'upcoming';
        document.getElementById('prj_schedule').value = p.schedule_date || '';
        document.getElementById('prj_location').value = p.location || '';
        document.getElementById('prj_category').value = p.category || 'Jasa Bongkar Gedung';
        document.getElementById('prj_client').value = p.client || '';
        document.getElementById('prj_description').value = p.description || '';
        document.getElementById('prj_existing_image').value = p.image || 'img/hero-bongkar-gedung-cat-01.jpg';
        document.getElementById('prj_preview').src = resolveImgSrc(p.image, '../');
        document.getElementById('projectModalTitle').textContent = 'Edit Data Proyek';
        renderMediaPicker('prjMediaGrid', 'prj_existing_image', 'prj_preview', 'prj_file');
        openModal('projectModal');
    };

    document.getElementById('projectForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btnSaveProject');
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';

        try {
            const id = document.getElementById('prj_id').value.trim();
            const title = document.getElementById('prj_title').value.trim();
            const status = document.getElementById('prj_status').value;
            const schedule = document.getElementById('prj_schedule').value.trim() || (status === 'ongoing' ? 'Sedang Berjalan' : 'Terjadwal');
            const location = document.getElementById('prj_location').value.trim();
            const category = document.getElementById('prj_category').value;
            const client = document.getElementById('prj_client').value.trim();
            const description = document.getElementById('prj_description').value.trim();
            const existingImg = document.getElementById('prj_existing_image').value || 'img/hero-bongkar-gedung-cat-01.jpg';

            const finalImg = await resolveImageUpload(document.getElementById('prj_file'), existingImg, 'proyek');

            if (id) {
                state.projects = state.projects.map(p => p.id === id ? {
                    ...p, title, status, schedule_date: schedule, location, category, client, description, image: finalImg
                } : p);
            } else {
                state.projects.unshift({
                    id: 'prj-' + Date.now(),
                    title, status, schedule_date: schedule, location, category, client, description, image: finalImg,
                    featured: true,
                    created_at: new Date().toISOString().slice(0, 10),
                });
            }

            const mode = await persistCollection('projects', 'projects.json', state.projects, `Update proyek: ${title}`);
            renderAll();
            closeModal('projectModal');
            showToast(mode === 'github'
                ? 'Proyek disimpan & ter-commit ke GitHub Repository!'
                : 'Proyek berhasil disimpan (Langsung aktif di Landing Page)!');
        } catch (err) {
            showToast(err.message || 'Gagal menyimpan proyek.', true);
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-check"></i> Simpan Proyek';
        }
    });

    const deleteProject = async (id) => {
        if (!confirm('Hapus proyek ini dari daftar?')) return;
        try {
            state.projects = state.projects.filter(p => p.id !== id);
            await persistCollection('projects', 'projects.json', state.projects, `Hapus proyek ${id}`);
            renderAll();
            showToast('Proyek dihapus.');
        } catch (err) {
            showToast(err.message || 'Gagal menghapus proyek.', true);
        }
    };

    // ================= ARTICLES CRUD =================
    document.querySelectorAll('[data-insert]').forEach(btn => {
        btn.addEventListener('click', () => {
            const ta = document.getElementById('art_content');
            if (!ta) return;
            const snippet = btn.dataset.insert;
            const start = ta.selectionStart || 0;
            const end = ta.selectionEnd || 0;
            ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
            ta.focus();
        });
    });

    document.getElementById('btnAddArticle')?.addEventListener('click', () => {
        document.getElementById('articleForm').reset();
        document.getElementById('art_id').value = '';
        document.getElementById('art_date').value = new Date().toISOString().slice(0, 10);
        document.getElementById('art_existing_image').value = 'img/proyek-bongkar-gedung-01.jpg';
        document.getElementById('art_preview').src = '../img/proyek-bongkar-gedung-01.jpg';
        document.getElementById('articleModalTitle').textContent = 'Tulis Berita / Artikel Baru';
        renderMediaPicker('artMediaGrid', 'art_existing_image', 'art_preview', 'art_file');
        openModal('articleModal');
    });

    const openEditArticle = (id) => {
        const a = state.articles.find(x => x.id === id);
        if (!a) return;
        document.getElementById('articleForm').reset();
        document.getElementById('art_id').value = a.id;
        document.getElementById('art_title').value = a.title || '';
        document.getElementById('art_category').value = a.category || 'Berita Proyek';
        document.getElementById('art_date').value = a.date || '';
        document.getElementById('art_author').value = a.author || 'Admin BongkaranPro';
        document.getElementById('art_excerpt').value = a.excerpt || '';
        document.getElementById('art_content').value = a.content || '';
        document.getElementById('art_existing_image').value = a.image || 'img/proyek-bongkar-gedung-01.jpg';
        document.getElementById('art_preview').src = resolveImgSrc(a.image, '../');
        document.getElementById('articleModalTitle').textContent = 'Edit Berita / Artikel';
        renderMediaPicker('artMediaGrid', 'art_existing_image', 'art_preview', 'art_file');
        openModal('articleModal');
    };

    document.getElementById('articleForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btnSaveArticle');
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';

        try {
            const id = document.getElementById('art_id').value.trim();
            const title = document.getElementById('art_title').value.trim();
            const category = document.getElementById('art_category').value.trim() || 'Berita Proyek';
            const date = document.getElementById('art_date').value || new Date().toISOString().slice(0, 10);
            const author = document.getElementById('art_author').value.trim() || 'Admin BongkaranPro';
            let content = document.getElementById('art_content').value.trim();
            let excerpt = document.getElementById('art_excerpt').value.trim();

            if (!/<[a-z][\s\S]*>/i.test(content)) {
                content = content.split(/\n{2,}/).filter(Boolean).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('\n');
            }
            if (!excerpt) {
                const tmp = document.createElement('div');
                tmp.innerHTML = content;
                const plain = (tmp.textContent || '').replace(/\s+/g, ' ').trim();
                excerpt = plain.slice(0, 165) + (plain.length > 165 ? '...' : '');
            }

            let slug = slugify(title);
            if (state.articles.some(x => x.slug === slug && x.id !== id)) {
                slug += '-' + String(Date.now()).slice(-4);
            }

            const existingImg = document.getElementById('art_existing_image').value || 'img/proyek-bongkar-gedung-01.jpg';
            const finalImg = await resolveImageUpload(document.getElementById('art_file'), existingImg, 'artikel');

            if (id) {
                state.articles = state.articles.map(a => a.id === id ? {
                    ...a, title, slug, category, date, author, excerpt, content, image: finalImg
                } : a);
            } else {
                state.articles.unshift({
                    id: 'art-' + Date.now(),
                    title, slug, category, date, author, excerpt, content, image: finalImg
                });
            }

            const mode = await persistCollection('articles', 'articles.json', state.articles, `Update artikel: ${title}`);
            renderAll();
            closeModal('articleModal');
            showToast(mode === 'github'
                ? 'Artikel diterbitkan & ter-commit ke GitHub!'
                : 'Artikel berhasil diterbitkan!');
        } catch (err) {
            showToast(err.message || 'Gagal menyimpan artikel.', true);
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-paper-plane"></i> Simpan & Terbitkan';
        }
    });

    const deleteArticle = async (id) => {
        if (!confirm('Hapus artikel ini?')) return;
        try {
            state.articles = state.articles.filter(a => a.id !== id);
            await persistCollection('articles', 'articles.json', state.articles, `Hapus artikel ${id}`);
            renderAll();
            showToast('Artikel dihapus.');
        } catch (err) {
            showToast(err.message || 'Gagal menghapus artikel.', true);
        }
    };

    // ================= GALLERY CRUD =================
    document.getElementById('galleryForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btnUploadGal');
        btn.disabled = true;
        btn.textContent = 'Mengunggah...';
        try {
            const title = document.getElementById('gal_title').value.trim();
            const category = document.getElementById('gal_category').value.trim();
            const imgPath = await resolveImageUpload(document.getElementById('gal_file'), '', 'galeri');
            if (!imgPath) throw new Error('Pilih file gambar terlebih dahulu.');

            state.gallery.unshift({
                id: 'gal-' + Date.now(),
                title, category, image: imgPath
            });
            await persistCollection('gallery', 'gallery.json', state.gallery, `Tambah galeri: ${title}`);
            e.target.reset();
            document.getElementById('gal_category').value = 'Dokumentasi Proyek';
            renderAll();
            showToast('Foto berhasil ditambahkan ke Galeri!');
        } catch (err) {
            showToast(err.message || 'Gagal upload foto.', true);
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-upload"></i> Upload ke Galeri';
        }
    });

    const deleteGallery = async (id) => {
        if (!confirm('Hapus foto ini dari tampilan Galeri?')) return;
        try {
            state.gallery = state.gallery.filter(g => g.id !== id);
            await persistCollection('gallery', 'gallery.json', state.gallery, `Hapus galeri ${id}`);
            renderAll();
            showToast('Foto dihapus dari Galeri.');
        } catch (err) {
            showToast(err.message || 'Gagal menghapus foto.', true);
        }
    };

    // ================= GITHUB SYNC CONFIG & BACKUP =================
    document.getElementById('githubConfigForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        saveGitHubConfig({
            repo: document.getElementById('gh_repo').value,
            branch: document.getElementById('gh_branch').value,
            token: document.getElementById('gh_token').value,
        });
        updateSyncBadge();
        showToast('Konfigurasi GitHub berhasil disimpan di perangkat ini!');
    });

    document.getElementById('btnPushAllToGithub')?.addEventListener('click', async () => {
        const cfg = getGitHubConfig();
        if (!cfg.token || !cfg.repo) {
            showToast('Isi nama repository dan Personal Access Token lalu klik Simpan Koneksi terlebih dahulu.', true);
            return;
        }
        try {
            showToast('Sedang mengunggah seluruh data ke GitHub...');
            await githubSaveJson('settings.json', state.settings, 'Sync settings via Admin');
            await githubSaveJson('projects.json', state.projects, 'Sync projects via Admin');
            await githubSaveJson('articles.json', state.articles, 'Sync articles via Admin');
            await githubSaveJson('gallery.json', state.gallery, 'Sync gallery via Admin');
            await githubSaveJson('media.json', state.media, 'Sync media via Admin');
            showToast('Berhasil! Seluruh data sudah masuk ke repository GitHub.');
        } catch (err) {
            showToast(err.message || 'Gagal push ke GitHub.', true);
        }
    });

    document.getElementById('btnExportJson')?.addEventListener('click', () => {
        const payload = {
            exported_at: new Date().toISOString(),
            settings: state.settings,
            projects: state.projects,
            articles: state.articles,
            gallery: state.gallery,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `bongkaranpro-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
    });

    document.getElementById('btnResetLocalPreview')?.addEventListener('click', async () => {
        if (!confirm('Reset cache perubahan lokal browser dan muat ulang data murni dari file repository?')) return;
        clearLocalOverrides();
        await reloadData();
        renderAll();
        showToast('Data berhasil dikembalikan sesuai isi repository.');
    });

    // ================= SETTINGS SAVE =================
    document.getElementById('settingsForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            state.settings.site_name = document.getElementById('set_site_name').value.trim();
            state.settings.tagline = document.getElementById('set_tagline').value.trim();
            state.settings.phone_display = document.getElementById('set_phone_display').value.trim();
            state.settings.phone_wa = document.getElementById('set_phone_wa').value.replace(/[^0-9]/g, '');
            state.settings.email = document.getElementById('set_email').value.trim();
            state.settings.address = document.getElementById('set_address').value.trim();
            state.settings.coverage = document.getElementById('set_coverage').value.trim();
            state.settings.wa_default_message = document.getElementById('set_wa_msg').value.trim();
            state.settings.about_text = document.getElementById('set_about_text').value.trim();
            state.settings.mission_text = document.getElementById('set_mission_text').value.trim();
            state.settings.admin_username = document.getElementById('set_admin_user').value.trim() || 'admin';

            const stats = [];
            document.querySelectorAll('.stat-num').forEach((numEl, idx) => {
                stats.push({
                    number: numEl.value.trim(),
                    suffix: document.querySelector(`.stat-suf[data-idx="${idx}"]`)?.value || '',
                    label: document.querySelector(`.stat-lbl[data-idx="${idx}"]`)?.value.trim() || '',
                });
            });
            state.settings.stats = stats;

            const newPass = document.getElementById('set_new_password').value;
            if (newPass) {
                if (newPass.length < 6) throw new Error('Password baru minimal 6 karakter.');
                state.settings.admin_pass_sha256 = await sha256Hex('bp_salt_2026:' + newPass);
                document.getElementById('set_new_password').value = '';
            }

            await persistCollection('settings', 'settings.json', state.settings, 'Update pengaturan website');
            renderAll();
            showToast('Pengaturan website berhasil disimpan!');
        } catch (err) {
            showToast(err.message || 'Gagal menyimpan pengaturan.', true);
        }
    });
});
