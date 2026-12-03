// ============================================================================
// Alpine components
// ============================================================================
document.addEventListener('alpine:init', () => {

    // ------------------------------------------------------------------------
    // Teaserkacheln (Case Studies) – card slider              → index.html
    // ------------------------------------------------------------------------
    Alpine.data('dragSlider', () => ({
        drag: false,
        moved: false,
        x0: 0,
        s0: 0,

        // scroll-padding must equal the (calc-based) padding-left so snapping lines up with the first card
        init() { this.sync(); },
        sync() {
            const t = this.$refs.track;
            t.style.scrollPaddingLeft = getComputedStyle(t).paddingLeft;
        },

        down(e) {
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            this.drag = true;
            this.moved = false;
            this.x0 = e.clientX;
            this.s0 = this.$refs.track.scrollLeft;
        },
        move(e) {
            if (!this.drag) return;
            const dx = e.clientX - this.x0;
            if (!this.moved && Math.abs(dx) > 5) {
                this.moved = true;
                this.$refs.track.setPointerCapture(e.pointerId);
            }
            if (this.moved) this.$refs.track.scrollLeft = this.s0 - dx;
        },
        up() { this.drag = false; },
    }));

    // ------------------------------------------------------------------------
    // Video block in free text (.ctm_video)
    // ------------------------------------------------------------------------
    Alpine.data('ctmVideo', () => ({
        started: false,
        playing: false,
        current: 0,
        duration: 0,

        get progress() {
            return this.duration ? (this.current / this.duration) * 100 : 0;
        },

        toggle() {
            const video = this.$refs.video;
            video.paused ? video.play() : video.pause();
        },

        skip(seconds) {
            const video = this.$refs.video;
            video.currentTime = Math.min(Math.max(video.currentTime + seconds, 0), video.duration || 0);
        },

        seek(event) {
            const video = this.$refs.video;
            if (video.duration) video.currentTime = (event.target.value / 100) * video.duration;
        },

        format(seconds) {
            const s = Math.floor(seconds || 0);
            return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        },
    }));


});


// ============================================================================
// 20 Videoübersicht 
// ============================================================================
(() => {
    const BLUR = ['blur-[10px]', 'pointer-events-none', 'select-none'];

    // --- Lightbox
    let lightbox, lightboxVideo, lightboxClose, lightboxTitle, lightboxCount, lightboxNav, lastFocus;
    let playlist = [];   
    let index = 0;

    const buildLightbox = () => {
        lightbox = document.createElement('div');
        lightbox.className = 'fixed inset-0 z-200 hidden items-center justify-center p-23 md:p-60 bg-[rgba(0,0,0,0.85)]';
        lightbox.setAttribute('role', 'dialog');
        lightbox.setAttribute('aria-modal', 'true');
        lightbox.setAttribute('aria-label', 'Video');
        lightbox.innerHTML = `
            <button type="button" class="absolute top-20 right-20 icon-btn size-65" data-lb="close" aria-label="Video schließen">
                <svg class="size-20 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg>
            </button>
            <div class="w-full max-w-1100">
                <div class="aspect-video bg-lul-blau">
                    <video class="size-full" controls playsinline></video>
                </div>
                <div class="mt-20 flex items-center justify-center sm:justify-between gap-20 not-sm:flex-wrap">
                    <span class="t-h4 text-lul-weiss" data-lb="title" aria-live="polite"></span>
                    <div class="flex flex-none items-center gap-10" data-lb="nav">
                        <span class="t-caption mr-10 tabular-nums text-lul-weiss" data-lb="count"></span>
                        <button type="button" class="icon-btn size-48 px-0" data-lb="prev" aria-label="Vorheriges Video">
                            <span class="arrow arrow--left size-16" aria-hidden="true"></span>
                        </button>
                        <button type="button" class="icon-btn size-48 px-0" data-lb="next" aria-label="Nächstes Video">
                            <span class="arrow arrow--right size-16" aria-hidden="true"></span>
                        </button>
                    </div>
                </div>
            </div>`;
        document.body.appendChild(lightbox);

        const part = (name) => lightbox.querySelector(`[data-lb="${name}"]`);
        lightboxVideo = lightbox.querySelector('video');
        lightboxClose = part('close');
        lightboxTitle = part('title');
        lightboxCount = part('count');
        lightboxNav = part('nav');

        lightboxClose.addEventListener('click', closeLightbox);
        part('prev').addEventListener('click', () => step(-1));
        part('next').addEventListener('click', () => step(1));
        lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });   // backdrop
        document.addEventListener('keydown', (e) => {
            if (lightbox.classList.contains('hidden')) return;
            if (e.key === 'Escape') closeLightbox();
            // Arrow keys switch videos, except while the video controls have focus (they use them to seek)
            if (e.target === lightboxVideo) return;
            if (e.key === 'ArrowLeft') step(-1);
            if (e.key === 'ArrowRight') step(1);
        });
    };

    // Load the video of playlist[i] (title from the tile's .t-h4)
    const show = (i) => {
        index = (i + playlist.length) % playlist.length;
        const btn = playlist[index];
        const title = btn.querySelector('.t-h4');

        lightboxVideo.src = btn.dataset.video;
        lightboxTitle.textContent = title ? title.textContent.trim() : '';
        lightboxCount.textContent = `${index + 1} / ${playlist.length}`;
        lightboxVideo.play().catch(() => {});   // browser may block autoplay → controls stay
    };

    const step = (dir) => {
        if (playlist.length > 1) show(index + dir);
    };

    const openLightbox = (btn, list) => {
        if (!btn.dataset.video) return;
        if (!lightbox) buildLightbox();
        lastFocus = document.activeElement;
        playlist = list.filter((b) => b.dataset.video);
        lightboxNav.hidden = playlist.length < 2;   // single video: no arrows
        lightbox.classList.replace('hidden', 'flex');
        document.documentElement.classList.add('overflow-hidden');   // no page scroll behind
        lightboxClose.focus();
        show(playlist.indexOf(btn));
    };

    function closeLightbox() {
        lightboxVideo.pause();
        lightboxVideo.removeAttribute('src');   // stop loading / free the file
        lightboxVideo.load();
        lightbox.classList.replace('flex', 'hidden');
        document.documentElement.classList.remove('overflow-hidden');
        if (lastFocus) lastFocus.focus();
    }

    // --- Each video overview on the page -------------------------------------
    const initOverview = (root) => {
        const grid = root.querySelector('.video_grid');
        const box = root.querySelector('.video_consent_box');
        const consentBtn = box && box.querySelector('.video_btn');
        if (!grid) return;

        // Consent: remove blur, hide the box, make tiles clickable
        const unlock = () => {
            grid.classList.remove(...BLUR);
            grid.inert = false;
            if (box) box.hidden = true;
        };
        if (consentBtn) consentBtn.addEventListener('click', () => {
            // All video overviews on the page become playable
            document.querySelectorAll('.video_overview').forEach((o) => o._unlock && o._unlock());
        });
        root._unlock = unlock;

        // Tile click → lightbox. Delegated on the grid, so tiles the backend adds later ("load more") work too;
        // playlist = all tiles in the grid at the moment of the click
        grid.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-video]');
            if (btn) openLightbox(btn, [...grid.querySelectorAll('[data-video]')]);
        });
    };

    const init = () => document.querySelectorAll('.video_overview').forEach(initOverview);
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();


// ============================================================================
// 04 Bild-Text 
// ============================================================================
(() => {
    const initSlider = (el) => {
        const figure = el.closest('figure');
        const controls = figure && figure.querySelector('.bild_text_controls');
        const slides = el.querySelectorAll('.swiper-slide');

        // One image: plain image, no arrows / dots
        if (slides.length < 2 || typeof Swiper === 'undefined') {
            if (controls) controls.hidden = true;
            return;
        }

        new Swiper(el, {
            speed: 500,
            grabCursor: true,
            rewind: true,   // › on the last image goes back to the first
            navigation: controls && {
                prevEl: controls.querySelector('.bild_text_prev'),
                nextEl: controls.querySelector('.bild_text_next'),
            },
            pagination: controls && {
                el: controls.querySelector('.bild_text_dots'),
                clickable: true,
            },
            a11y: {
                prevSlideMessage: 'Vorheriges Bild',
                nextSlideMessage: 'Nächstes Bild',
                paginationBulletMessage: 'Bild {{index}} anzeigen',
            },
        });
    };

    const init = () => document.querySelectorAll('.bild_text_slider').forEach(initSlider);
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();


// ============================================================================
// Blog-Übersicht
// ============================================================================
(() => {
    const PER_PAGE = 3;
    const LINK = 'inline-flex items-center justify-center min-w-24 h-24 px-4 t-small transition-colors duration-(--lul-dur) hover:text-lul-cyan';
    const NEXT = '<svg class="size-12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>';
    const LAST = '<svg class="size-12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2.5 2.5L6 6 2.5 9.5M6.5 2.5L10 6l-3.5 3.5"/></svg>';

    const initBlog = (root) => {
        const grid = root.querySelector('.blog_grid');
        const pager = root.querySelector('.blog_pager');
        if (!grid || !pager) return;

        const cards = [...grid.children];
        const pages = Math.ceil(cards.length / PER_PAGE);
        if (pages <= 1) { pager.hidden = true; return; }
        let current = 1;

        const button = (html, page, label, active = false) => {
            const disabled = page === current && !active;
            return `<li><button type="button" data-page="${page}" class="${LINK} ${active ? 'fw-600 text-lul-blau' : (/^\d+$/.test(html) ? 'text-lul-text-2' : 'text-lul-blau')} ${disabled ? 'opacity-40 pointer-events-none' : 'cursor-pointer'}"`
                + `${label ? ` aria-label="${label}"` : ''}${active ? ' aria-current="page"' : ''}${disabled ? ' disabled' : ''}>${html}</button></li>`;
        };

        const render = () => {
            let html = '<ul class="flex items-center gap-10 text-lul-blau">';
            for (let p = 1; p <= pages; p++) html += button(String(p), p, '', p === current);
            html += button(NEXT, Math.min(current + 1, pages), 'Nächste Seite');
            html += button(LAST, pages, 'Letzte Seite');
            pager.innerHTML = html + '</ul>';
        };

        const show = (page, scroll) => {
            current = page;
            cards.forEach((card, i) => card.classList.toggle('max-md:hidden', Math.floor(i / PER_PAGE) + 1 !== current));
            render();
            if (scroll) {
                // Scroll back to the top of the grid, below the fixed mobile header (80px)
                window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' });
            }
        };

        pager.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-page]');
            if (btn) show(Number(btn.dataset.page), true);
        });

        show(1, false);
    };

    const init = () => document.querySelectorAll('.blog_overview').forEach(initBlog);
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
