document.addEventListener('DOMContentLoaded', async () => {
    // 1. Mobile Navigation Toggle
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => navMenu.classList.toggle('open'));
        navMenu.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => navMenu.classList.remove('open'));
        });
    }

    // 2. Hero Banner Slider
    const track = document.getElementById('heroTrack');
    const dots = document.querySelectorAll('.hero-dot');
    if (track && dots.length > 1) {
        let currentSlide = 0;
        const totalSlides = dots.length;
        let autoTimer = null;

        const goToSlide = (idx) => {
            currentSlide = (idx + totalSlides) % totalSlides;
            track.style.transform = `translateX(-${currentSlide * 100}%)`;
            dots.forEach((d, i) => d.classList.toggle('active', i === currentSlide));
        };
        const startAuto = () => {
            if (autoTimer) clearInterval(autoTimer);
            autoTimer = setInterval(() => goToSlide(currentSlide + 1), 5000);
        };
        const stopAuto = () => {
            if (autoTimer) clearInterval(autoTimer);
        };

        dots.forEach((dot, i) => {
            dot.addEventListener('click', () => {
                goToSlide(i);
                startAuto();
            });
        });

        const sliderEl = document.querySelector('.hero-slider');
        if (sliderEl) {
            sliderEl.addEventListener('mouseenter', stopAuto);
            sliderEl.addEventListener('mouseleave', startAuto);
        }
        startAuto();
    }

    // 3. Service Card Accordions ("Detail Layanan")
    document.querySelectorAll('.service-acc-trigger').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.closest('.service-accordion')?.classList.toggle('open');
        });
    });

    // 4. Lightbox Helper
    const lightbox = document.getElementById('lightboxModal');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const lightboxClose = document.getElementById('lightboxClose');

    const bindLightboxTriggers = (root = document) => {
        if (!lightbox || !lightboxImg) return;
        root.querySelectorAll('[data-lightbox]').forEach(item => {
            if (item._lbBound) return;
            item._lbBound = true;
            item.addEventListener('click', () => {
                lightboxImg.src = item.dataset.lightbox;
                if (lightboxCaption) lightboxCaption.textContent = item.dataset.caption || '';
                lightbox.classList.add('active');
            });
        });
    };

    if (lightbox && lightboxImg) {
        const closeLb = () => {
            lightbox.classList.remove('active');
            lightboxImg.src = '';
        };
        lightboxClose?.addEventListener('click', closeLb);
        lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLb(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLb(); });
        bindLightboxTriggers();
    }

    // 5. Hydrate Dynamic JSON Data (Settings, Projects, Gallery, Articles, Article Detail)
    if (!window.BPStore) return;
    const { esc, formatIndoDate, waUrl, telUrl, statusMeta, resolveImgSrc, loadAll } = window.BPStore;
    const data = await loadAll('');
    const settings = data.settings || {};
    const projects = Array.isArray(data.projects) ? data.projects : [];
    const articles = Array.isArray(data.articles) ? data.articles : [];
    const gallery  = Array.isArray(data.gallery) ? data.gallery : [];

    // Hydrate dynamic settings placeholders if edited via Admin
    if (settings.site_name) {
        document.querySelectorAll('[data-bind="site_name"]').forEach(el => el.textContent = settings.site_name);
    }
    if (settings.tagline) {
        document.querySelectorAll('[data-bind="tagline"]').forEach(el => el.textContent = settings.tagline);
    }
    if (settings.phone_display) {
        document.querySelectorAll('[data-bind="phone_display"]').forEach(el => el.textContent = settings.phone_display);
    }
    if (settings.email) {
        document.querySelectorAll('[data-bind="email"]').forEach(el => el.textContent = settings.email);
        document.querySelectorAll('[data-bind-href="mailto"]').forEach(el => el.href = `mailto:${settings.email}`);
    }
    if (settings.address) {
        document.querySelectorAll('[data-bind="address"]').forEach(el => el.textContent = settings.address);
    }
    if (settings.coverage) {
        document.querySelectorAll('[data-bind="coverage"]').forEach(el => el.textContent = settings.coverage);
    }
    if (settings.about_text) {
        document.querySelectorAll('[data-bind="about_text"]').forEach(el => el.textContent = settings.about_text);
    }
    if (settings.mission_text) {
        document.querySelectorAll('[data-bind="mission_text"]').forEach(el => el.textContent = settings.mission_text);
    }
    document.querySelectorAll('[data-bind-href="wa"]').forEach(el => {
        const custom = el.dataset.waText || null;
        el.href = waUrl(settings, custom);
    });
    document.querySelectorAll('[data-bind-href="tel"]').forEach(el => {
        el.href = telUrl(settings);
    });

    // Hydrate Stats
    const statsRow = document.getElementById('statsRow');
    if (statsRow && Array.isArray(settings.stats) && settings.stats.length) {
        statsRow.innerHTML = settings.stats.map(st => `
            <div class="stat-box">
                <div class="stat-number">${esc((st.number || '') + (st.suffix || ''))}</div>
                <div class="stat-label">${esc(st.label || '')}</div>
            </div>
        `).join('');
    }

    // Hydrate Projects Grid & Filter Counts on index.html
    const projectsGrid = document.getElementById('projectsGrid');
    if (projectsGrid) {
        const upCount = projects.filter(p => p.status === 'upcoming').length;
        const onCount = projects.filter(p => p.status === 'ongoing').length;
        const coCount = projects.filter(p => p.status === 'completed').length;

        const setCount = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = n; };
        setCount('countAll', projects.length);
        setCount('countUpcoming', upCount);
        setCount('countOngoing', onCount);
        setCount('countCompleted', coCount);

        projectsGrid.innerHTML = projects.map(prj => {
            const meta = statusMeta(prj.status);
            const imgSrc = resolveImgSrc(prj.image);
            const waLink = waUrl(settings, `Halo BongkaranPro, saya tertarik konsultasi proyek serupa: ${prj.title || ''}`);
            return `
                <article class="project-card" data-status="${esc(prj.status || 'completed')}">
                    <div class="project-thumb" data-lightbox="${esc(imgSrc)}" data-caption="${esc(prj.title || '')}">
                        <img src="${esc(imgSrc)}" alt="${esc(prj.title || '')}" loading="lazy">
                        <span class="project-badge ${esc(meta.cls)}">
                            <i class="fas ${esc(meta.icon)}"></i> ${esc(meta.label)}
                        </span>
                        <span class="project-cat-tag">${esc(prj.category || 'Proyek Bongkaran')}</span>
                    </div>
                    <div class="project-body">
                        <div class="project-meta">
                            <span><i class="fas fa-location-dot"></i> ${esc(prj.location || '-')}</span>
                            <span><i class="far fa-clock"></i> ${esc(prj.schedule_date || '-')}</span>
                        </div>
                        <h3>${esc(prj.title || '')}</h3>
                        <p>${esc(prj.description || '')}</p>
                        <div class="project-footer">
                            <span class="project-client">
                                <i class="fas fa-building"></i> ${esc(prj.client || 'Klien BongkaranPro')}
                            </span>
                            <a href="${esc(waLink)}" target="_blank" rel="noopener" class="project-wa-link">
                                Konsultasi <i class="fas fa-arrow-right"></i>
                            </a>
                        </div>
                    </div>
                </article>
            `;
        }).join('');

        bindLightboxTriggers(projectsGrid);

        // Bind Filter Buttons
        const filterBtns = document.querySelectorAll('.filter-btn');
        const emptyProjectsMsg = document.getElementById('emptyProjectsMsg');
        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const filter = btn.dataset.filter || 'all';
                let visible = 0;
                projectsGrid.querySelectorAll('.project-card').forEach(card => {
                    const match = filter === 'all' || card.dataset.status === filter;
                    card.style.display = match ? 'flex' : 'none';
                    if (match) visible++;
                });
                if (emptyProjectsMsg) emptyProjectsMsg.style.display = visible === 0 ? 'block' : 'none';
            });
        });
    }

    // Hydrate Gallery Grid on index.html
    const galleryGrid = document.getElementById('galleryGrid');
    if (galleryGrid && gallery.length) {
        galleryGrid.innerHTML = gallery.map(g => {
            const imgSrc = resolveImgSrc(g.image);
            return `
                <div class="gallery-item" data-lightbox="${esc(imgSrc)}" data-caption="${esc(g.title || '')}">
                    <img src="${esc(imgSrc)}" alt="${esc(g.title || 'Dokumentasi BongkaranPro')}" loading="lazy">
                    <div class="gallery-overlay">
                        <span>${esc(g.category || 'Dokumentasi')}</span>
                        <strong>${esc(g.title || '')}</strong>
                    </div>
                </div>
            `;
        }).join('');
        bindLightboxTriggers(galleryGrid);
    }

    // Hydrate Articles Grid & Footer Mini Posts
    const articlesGrid = document.getElementById('articlesGrid');
    if (articlesGrid && articles.length) {
        articlesGrid.innerHTML = articles.map(art => {
            const artUrl = `artikel.html?slug=${encodeURIComponent(art.slug || art.id || '')}`;
            const imgSrc = resolveImgSrc(art.image);
            const searchHay = `${art.title || ''} ${art.category || ''} ${art.excerpt || ''}`;
            return `
                <article class="article-card" data-search="${esc(searchHay)}">
                    <a href="${esc(artUrl)}" class="article-thumb">
                        <img src="${esc(imgSrc)}" alt="${esc(art.title || '')}" loading="lazy">
                        <span class="article-badge">${esc(art.category || 'Berita')}</span>
                    </a>
                    <div class="article-body">
                        <h3><a href="${esc(artUrl)}">${esc(art.title || '')}</a></h3>
                        <p>${esc(art.excerpt || '')}</p>
                        <a href="${esc(artUrl)}" class="read-more-link">Baca Selengkapnya »</a>
                    </div>
                    <div class="article-meta">
                        <span><i class="far fa-user"></i> ${esc(art.author || 'Admin')}</span>
                        <span>•</span>
                        <span>${esc(formatIndoDate(art.date || ''))}</span>
                    </div>
                </article>
            `;
        }).join('');

        const articleSearch = document.getElementById('articleSearchInput');
        const emptyArticlesMsg = document.getElementById('emptyArticlesMsg');
        if (articleSearch) {
            articleSearch.addEventListener('input', () => {
                const q = articleSearch.value.trim().toLowerCase();
                let shown = 0;
                articlesGrid.querySelectorAll('.article-card').forEach(card => {
                    const match = q === '' || (card.dataset.search || '').toLowerCase().includes(q);
                    card.style.display = match ? 'flex' : 'none';
                    if (match) shown++;
                });
                if (emptyArticlesMsg) emptyArticlesMsg.style.display = shown === 0 ? 'block' : 'none';
            });
        }
    }

    const footerMiniPosts = document.getElementById('footerMiniPosts');
    if (footerMiniPosts && articles.length) {
        footerMiniPosts.innerHTML = articles.slice(0, 3).map(art => {
            const artUrl = `artikel.html?slug=${encodeURIComponent(art.slug || art.id || '')}`;
            const imgSrc = resolveImgSrc(art.image);
            return `
                <li>
                    <img src="${esc(imgSrc)}" alt="${esc(art.title || '')}" loading="lazy">
                    <div>
                        <a href="${esc(artUrl)}">${esc(art.title || '')}</a>
                        <small>${esc(formatIndoDate(art.date || ''))}</small>
                    </div>
                </li>
            `;
        }).join('');
    }

    // 6. Hydrate Single Article Detail Page (artikel.html)
    const articleDetailRoot = document.getElementById('articleDetailRoot');
    if (articleDetailRoot && articles.length) {
        const params = new URLSearchParams(window.location.search);
        const slug = params.get('slug') || '';
        const current = articles.find(a => a.slug === slug || a.id === slug) || articles[0];

        if (current) {
            document.title = `${current.title} — ${settings.site_name || 'BongkaranPro'}`;
            const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
            setEl('artDetailCategory', current.category || 'Berita');
            setEl('artDetailTitle', current.title || '');
            setEl('artDetailAuthor', current.author || 'Admin BongkaranPro');
            setEl('artDetailDate', formatIndoDate(current.date || ''));

            const imgEl = document.getElementById('artDetailImage');
            if (imgEl && current.image) {
                imgEl.src = resolveImgSrc(current.image);
                imgEl.alt = current.title || '';
            }
            const contentEl = document.getElementById('artDetailContent');
            if (contentEl) {
                contentEl.innerHTML = current.content || '';
            }
            const ctaBtn = document.getElementById('artDetailWaBtn');
            if (ctaBtn) {
                ctaBtn.href = waUrl(settings, `Halo BongkaranPro, saya membaca artikel "${current.title}" dan ingin berkonsultasi.`);
            }
        }

        const sidebarPosts = document.getElementById('sidebarOtherPosts');
        if (sidebarPosts) {
            sidebarPosts.innerHTML = articles.map(item => `
                <li style="margin-bottom:14px;">
                    <img src="${esc(resolveImgSrc(item.image))}" alt="${esc(item.title || '')}">
                    <div>
                        <a href="artikel.html?slug=${encodeURIComponent(item.slug || item.id || '')}" style="color:#002363;">
                            ${esc(item.title || '')}
                        </a>
                        <small style="color:#666;">${esc(formatIndoDate(item.date || ''))}</small>
                    </div>
                </li>
            `).join('');
        }

        const sidebarUpcoming = document.getElementById('sidebarUpcomingList');
        if (sidebarUpcoming) {
            let upList = projects.filter(p => p.status === 'upcoming');
            if (!upList.length) upList = projects.slice(0, 3);
            sidebarUpcoming.innerHTML = upList.slice(0, 3).map(up => `
                <div style="padding-bottom:12px; margin-bottom:12px; border-bottom:1px solid #E2E6EE;">
                    <span style="display:inline-block; background:#EB8900; color:#111; font-size:10.5px; font-weight:800; padding:2px 8px; text-transform:uppercase; margin-bottom:4px;">
                        ${esc(up.schedule_date || 'Segera')}
                    </span>
                    <div style="font-size:13.5px; font-weight:700; color:#002363; line-height:1.35;">
                        ${esc(up.title || '')}
                    </div>
                    <div style="font-size:12px; color:#666; margin-top:3px;">
                        <i class="fas fa-location-dot" style="color:#EB8900;"></i> ${esc(up.location || '')}
                    </div>
                </div>
            `).join('');
        }
    }
});
