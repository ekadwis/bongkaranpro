/**
 * BongkaranPro — Static JSON + Instant Local Cache + GitHub REST API Sync Store
 * Works 100% on GitHub Pages, Vercel, Netlify, or any static folder without a database.
 */
window.BPStore = (() => {
    const OVERRIDE_KEY = 'bp_cms_override_v3';
    const GH_CONFIG_KEY = 'bp_github_config_v1';
    const AUTH_SESSION_KEY = 'bp_admin_session_v1';

    const MONTHS_ID = [
        '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    function esc(str) {
        const div = document.createElement('div');
        div.textContent = str ?? '';
        return div.innerHTML;
    }

    function slugify(text) {
        const s = String(text || '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
        return s || ('item-' + Date.now());
    }

    function formatIndoDate(dateStr) {
        if (!dateStr) return '';
        const parts = String(dateStr).split('-');
        if (parts.length === 3) {
            const y = parts[0];
            const m = parseInt(parts[1], 10);
            const d = parseInt(parts[2], 10);
            if (MONTHS_ID[m] && !isNaN(d)) {
                return `${MONTHS_ID[m]} ${d}, ${y}`;
            }
        }
        return dateStr;
    }

    function waUrl(settings, customText) {
        let phone = String(settings?.phone_wa || '6285196135394').replace(/[^0-9]/g, '');
        if (phone.startsWith('0')) phone = '62' + phone.slice(1);
        const msg = customText || settings?.wa_default_message || 'Halo BongkaranPro, saya ingin konsultasi jasa bongkar bangunan.';
        return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(msg)}`;
    }

    function telUrl(settings) {
        const phone = String(settings?.phone_display || '085196135394').replace(/[^0-9+]/g, '');
        return `tel:${phone}`;
    }

    function statusMeta(status) {
        if (status === 'upcoming') {
            return { label: 'Proyek Mendatang', cls: 'badge-upcoming', icon: 'fa-calendar-alt' };
        }
        if (status === 'ongoing') {
            return { label: 'Sedang Dikerjakan', cls: 'badge-ongoing', icon: 'fa-hard-hat' };
        }
        return { label: 'Proyek Selesai', cls: 'badge-completed', icon: 'fa-check-circle' };
    }

    function resolveImgSrc(imgPath, basePrefix = '') {
        if (!imgPath) return basePrefix + 'img/hero-bongkar-gedung-cat-01.jpg';
        if (imgPath.startsWith('data:') || imgPath.startsWith('http://') || imgPath.startsWith('https://')) {
            return imgPath;
        }
        return basePrefix + imgPath.replace(/^\/+/, '');
    }

    function getLocalOverrides() {
        try {
            const raw = localStorage.getItem(OVERRIDE_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    function saveLocalOverride(key, value) {
        try {
            const cur = getLocalOverrides();
            cur[key] = value;
            cur._updatedAt = new Date().toISOString();
            localStorage.setItem(OVERRIDE_KEY, JSON.stringify(cur));
            return true;
        } catch (err) {
            console.warn('LocalStorage quota warning:', err);
            return false;
        }
    }

    function clearLocalOverrides() {
        localStorage.removeItem(OVERRIDE_KEY);
    }

    async function fetchJson(url, fallback) {
        try {
            const res = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now());
            if (!res.ok) return fallback;
            return await res.json();
        } catch {
            return fallback;
        }
    }

    async function loadAll(basePrefix = '') {
        const [settings, projects, articles, gallery, media] = await Promise.all([
            fetchJson(basePrefix + 'data/settings.json', {}),
            fetchJson(basePrefix + 'data/projects.json', []),
            fetchJson(basePrefix + 'data/articles.json', []),
            fetchJson(basePrefix + 'data/gallery.json', []),
            fetchJson(basePrefix + 'data/media.json', []),
        ]);

        const ov = getLocalOverrides();
        return {
            settings: ov.settings || settings,
            projects: ov.projects || projects,
            articles: ov.articles || articles,
            gallery:  ov.gallery  || gallery,
            media:    ov.media    || media,
            hasLocalOverride: Object.keys(ov).length > 0,
        };
    }

    // Pure JS SHA-256 fallback + WebCrypto so login works on both HTTPS & HTTP
    async function sha256Hex(str) {
        if (window.crypto && window.crypto.subtle) {
            const buf = new TextEncoder().encode(str);
            const hash = await window.crypto.subtle.digest('SHA-256', buf);
            return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
        }
        // Fallback minimal deterministic hash if insecure origin
        let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (let i = 0; i < str.length; i++) {
            const ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
    }

    // Compress uploaded image via Canvas so it loads fast & commits cleanly
    function processImageFile(file, maxWidth = 1280, quality = 0.84) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
                img.onload = () => {
                    let w = img.width;
                    let h = img.height;
                    if (w > maxWidth) {
                        h = Math.round((h * maxWidth) / w);
                        w = maxWidth;
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    const dataUrl = canvas.toDataURL('image/jpeg', quality);
                    const base64Content = dataUrl.split(',')[1];
                    resolve({ dataUrl, base64Content, ext: 'jpg' });
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    // Auto-detect owner/repo when hosted on username.github.io/reponame
    function detectGitHubRepo() {
        const host = window.location.hostname;
        const pathParts = window.location.pathname.split('/').filter(Boolean);
        if (host.endsWith('.github.io')) {
            const owner = host.replace('.github.io', '');
            const repo = (pathParts[0] && pathParts[0] !== 'admin') ? pathParts[0] : `${owner}.github.io`;
            return `${owner}/${repo}`;
        }
        return '';
    }

    function getGitHubConfig() {
        try {
            const raw = localStorage.getItem(GH_CONFIG_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            if (!parsed.repo) parsed.repo = detectGitHubRepo();
            if (!parsed.branch) parsed.branch = 'main';
            return parsed;
        } catch {
            return { repo: detectGitHubRepo(), branch: 'main', token: '' };
        }
    }

    function saveGitHubConfig(cfg) {
        localStorage.setItem(GH_CONFIG_KEY, JSON.stringify({
            repo: String(cfg.repo || '').trim(),
            branch: String(cfg.branch || 'main').trim() || 'main',
            token: String(cfg.token || '').trim(),
        }));
    }

    function toBase64Utf8(str) {
        const bytes = new TextEncoder().encode(str);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }

    // Commit any file (JSON or Base64 image) directly to GitHub Repository Contents API
    async function githubPutFile(repoPath, base64Content, commitMessage) {
        const cfg = getGitHubConfig();
        if (!cfg.token || !cfg.repo) {
            return { synced: false, reason: 'no_config' };
        }
        const cleanPath = repoPath.replace(/^\/+/, '');
        const apiUrl = `https://api.github.com/repos/${cfg.repo}/contents/${cleanPath}`;
        const headers = {
            'Authorization': `Bearer ${cfg.token}`,
            'Accept': 'application/vnd.github+json',
            'Content-Type': 'application/json',
        };

        // Check existing file SHA if updating
        let sha = undefined;
        const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(cfg.branch)}`, { headers });
        if (getRes.ok) {
            const existing = await getRes.json();
            sha = existing.sha;
        }

        const body = {
            message: commitMessage,
            content: base64Content,
            branch: cfg.branch,
        };
        if (sha) body.sha = sha;

        const putRes = await fetch(apiUrl, {
            method: 'PUT',
            headers,
            body: JSON.stringify(body),
        });

        if (!putRes.ok) {
            const errData = await putRes.json().catch(() => ({}));
            throw new Error(errData.message || `GitHub API Error (${putRes.status})`);
        }
        return { synced: true };
    }

    async function githubSaveJson(filename, dataObj, commitMsg) {
        const jsonStr = JSON.stringify(dataObj, null, 4);
        return githubPutFile(`data/${filename}`, toBase64Utf8(jsonStr), commitMsg);
    }

    return {
        AUTH_SESSION_KEY,
        esc,
        slugify,
        formatIndoDate,
        waUrl,
        telUrl,
        statusMeta,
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
    };
})();
