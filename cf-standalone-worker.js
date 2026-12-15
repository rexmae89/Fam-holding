const UPSTREAM = 'https://fam-holding-bey.pages.dev';
const enc = new TextEncoder();

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  });

const b64url = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

const fromB64url = (text) => {
  const s = text.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const getCookie = (request, name) =>
  request.headers
    .get('Cookie')
    ?.split(';')
    .map((x) => x.trim())
    .find((x) => x.startsWith(name + '='))
    ?.slice(name.length + 1) || '';

const hmacKey = (secret) =>
  crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );

async function makeSession(login, env) {
  const payload = b64url(
    enc.encode(JSON.stringify({ login, exp: Date.now() + 24 * 60 * 60 * 1000 }))
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(env.SESSION_SECRET),
    enc.encode(payload)
  );
  return payload + '.' + b64url(new Uint8Array(sig));
}

async function readSession(request, env) {
  try {
    const [payload, sig] = getCookie(request, 'fam_admin').split('.');
    if (!payload || !sig || !env.SESSION_SECRET) return null;
    const valid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(env.SESSION_SECRET),
      fromB64url(sig),
      enc.encode(payload)
    );
    if (!valid) return null;
    const value = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    if (!value.login || value.exp < Date.now()) return null;
    return String(value.login);
  } catch {
    return null;
  }
}

const sessionCookie = (value) =>
  `fam_admin=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=86400`;
const expiredSession =
  'fam_admin=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0';

function base64ToBytes(b64) {
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. Admin Session Check
    if (path === '/api/admin/session' && request.method === 'GET') {
      const login = await readSession(request, env);
      return json({
        authenticated: !!login,
        login: login || null,
        configured: true,
        mode: 'local',
      });
    }

    // 2. Admin Login (Simple Username + Password / PIN)
    if (path === '/api/admin/login' && request.method === 'POST') {
      try {
        const body = await request.json();
        const user = String(body.username || '').trim();
        const pass = String(body.password || '').trim();
        const expectedUser = (env.ADMIN_USER || 'admin').trim();
        const expectedPass = (env.ADMIN_PASS || '').trim();
        if (!expectedPass || user !== expectedUser || pass !== expectedPass) {
          return json({ error: 'نام کاربری یا رمز عبور اشتباه است.' }, 401);
        }
        const token = await makeSession(user, env);
        return json(
          { ok: true, login: user },
          200,
          { 'set-cookie': sessionCookie(token) }
        );
      } catch {
        return json({ error: 'درخواست ورود نامعتبر است.' }, 400);
      }
    }

    // 3. Admin Logout
    if (path === '/api/admin/logout' && request.method === 'POST') {
      return json({ ok: true }, 200, { 'set-cookie': expiredSession });
    }

    // 4. Admin Load Catalog
    if (path === '/api/admin/catalog' && request.method === 'GET') {
      const login = await readSession(request, env);
      if (!login) return json({ error: 'ابتدا وارد پنل شوید.' }, 401);

      let catalogText = await env.FAM_KV.get('catalog');
      let updatedAt = (await env.FAM_KV.get('catalog_updated')) || 'initial';
      if (!catalogText) {
        const upstream = await fetch(`${UPSTREAM}/catalog.json`);
        catalogText = await upstream.text();
      }
      return json({ catalog: JSON.parse(catalogText), commit: updatedAt });
    }

    // 5. Admin Publish (Saves directly to Cloudflare KV — instant, zero GitHub!)
    if (path === '/api/admin/publish' && request.method === 'POST') {
      const login = await readSession(request, env);
      if (!login) return json({ error: 'نشست شما منقضی شده است؛ دوباره وارد شوید.' }, 401);

      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) {
        return json({ error: 'درخواست از مبدأ نامعتبر رد شد.' }, 403);
      }

      try {
        const payload = await request.json();
        if (!payload?.catalog || !Array.isArray(payload.catalog.vehicles)) {
          return json({ error: 'ساختار کاتالوگ معتبر نیست.' }, 400);
        }

        const ids = new Set();
        for (const car of payload.catalog.vehicles) {
          if (!car || typeof car.id !== 'string' || !/^[a-z0-9-]{1,70}$/.test(car.id)) {
            return json({ error: 'شناسهٔ هر خودرو باید فقط حروف لاتین کوچک، عدد و خط تیره باشد.' }, 400);
          }
          if (ids.has(car.id)) {
            return json({ error: `شناسهٔ خودرو «${car.id}» تکراری است.` }, 400);
          }
          ids.add(car.id);
        }

        const uploads = Array.isArray(payload.uploads) ? payload.uploads : [];
        for (const file of uploads) {
          if (!file?.path || !file?.base64) continue;
          const filename = String(file.path).replace(/^public\/assets\//, '').replace(/[^a-zA-Z0-9._-]/g, '');
          if (!filename) continue;
          const bytes = base64ToBytes(file.base64);
          if (bytes.byteLength > 4 * 1024 * 1024) {
            return json({ error: 'حجم هر تصویر باید کمتر از ۴ مگابایت باشد.' }, 413);
          }
          await env.FAM_KV.put(`asset:${filename}`, bytes);
        }

        // Compact 11-char timestamp (MM-DD HH:MM) so admin.jsx .slice(0,12) never chops it
        const now = new Date(Date.now() + 3.5 * 3600 * 1000); // Tehran time (UTC+3:30)
        const pad = (x) => String(x).padStart(2, '0');
        const stamp = `${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())} ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`;

        await env.FAM_KV.put(
          'catalog',
          JSON.stringify(payload.catalog, null, 2)
        );
        await env.FAM_KV.put('catalog_updated', stamp);

        return json({ ok: true, commit: stamp, url: url.origin });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : 'انتشار ناموفق بود.' },
          400
        );
      }
    }

    // 6. Public Live Catalog (/catalog.json) — always fresh (no-store)
    if (path === '/catalog.json' && request.method === 'GET') {
      const kvCatalog = await env.FAM_KV.get('catalog');
      if (kvCatalog) {
        return new Response(kvCatalog, {
          status: 200,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store, no-cache, must-revalidate',
          },
        });
      }
    }

    // 7. Uploaded Images stored in KV (/assets/<filename>)
    if (path.startsWith('/assets/') && request.method === 'GET') {
      const filename = path.slice('/assets/'.length);
      const kvImg = await env.FAM_KV.get(`asset:${filename}`, 'arrayBuffer');
      if (kvImg) {
        const ct = filename.endsWith('.webp')
          ? 'image/webp'
          : filename.endsWith('.png')
          ? 'image/png'
          : 'image/jpeg';
        return new Response(kvImg, {
          status: 200,
          headers: {
            'content-type': ct,
            'cache-control': 'public, max-age=31536000, immutable',
          },
        });
      }
    }

    // 7.5 Direct Download Endpoint for Videos (/download/<filename>)
    if (path.startsWith('/download/') && (request.method === 'GET' || request.method === 'HEAD')) {
      const file = path.slice('/download/'.length);
      const videoMap = {
        'fam-film.mp4': `${UPSTREAM}/assets/fam-film.mp4`,
        'fam-film-mobile.mp4': `${UPSTREAM}/assets/fam-film-mobile.mp4`,
        'anatomy-burger-explode.webm': 'https://raw.githubusercontent.com/rexmae89/burgerguys/main/public/anatomy-burger-explode.webm',
        'hero-burger-transparent.webm': 'https://raw.githubusercontent.com/rexmae89/burgerguys/main/public/hero-burger-transparent.webm',
        'burgertehrooni-explode.webm': 'https://raw.githubusercontent.com/rexmae89/burgertehrooni/main/public/anatomy-burger-explode.webm',
      };
      const target = videoMap[file];
      if (!target) return new Response('Not found', { status: 404 });
      const vResp = await fetch(target);
      const h = new Headers(vResp.headers);
      h.set('content-disposition', `attachment; filename="${file}"`);
      return new Response(vResp.body, { status: vResp.status, headers: h });
    }

    // 8. Proxy everything else (HTML, JS, CSS, built-in assets) from Cloudflare Pages
    const upstreamUrl = new URL(url.pathname + url.search, UPSTREAM);
    const resp = await fetch(upstreamUrl.toString(), {
      method: request.method,
      headers: request.headers,
      redirect: 'manual',
    });

    // Inject audited, harmonized luxury preloader & motion polish on the public site HTML (never /admin)
    const ct = resp.headers.get('content-type') || '';
    if (ct.includes('text/html') && !path.startsWith('/admin')) {
      const html = await resp.text();
      const motionInjection = `<style id="fam-motion-plus">
@media (prefers-reduced-motion: no-preference) {
  /* 1. Snappy 3.5s Hero slideshow + hide controls cleanly while keeping timer ticking */
  .hero .timer {
    animation-duration: 3.5s !important;
    animation-play-state: running !important;
  }
  .heroText:hover ~ .heroFoot .timer,
  .heroText:focus-within ~ .heroFoot .timer {
    animation-play-state: running !important;
  }
  .hero .controls {
    opacity: 0 !important;
    pointer-events: none !important;
    position: absolute !important;
    width: 1px !important;
    height: 1px !important;
    overflow: hidden !important;
  }

  /* 2. Harmonized Hero Cinema: smooth crossfade, synced light sweeps & Ken Burns */
  .scene .heroArt {
    transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1) !important;
  }
  .scene .lit .lens {
    animation: famApproach 4.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards !important;
  }
  .scene .lit .lampPower,
  .scene .lit .railTrace {
    animation-duration: 3.6s !important;
  }
  @keyframes famApproach {
    0% { scale: 1.01; }
    100% { scale: 1.068; }
  }

  /* 3. Crisp Hero Copy Entrance */
  .heroText > * {
    animation-duration: 0.7s !important;
    animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1) !important;
  }
  .modelCopy[aria-hidden="false"] {
    animation: famModelIn 0.58s 0.06s cubic-bezier(0.16, 1, 0.3, 1) backwards !important;
  }
  .modelCopy[aria-hidden="false"] .heroCaption {
    animation: famModelIn 0.64s 0.13s cubic-bezier(0.16, 1, 0.3, 1) backwards !important;
  }
  .modelCopy[aria-hidden="true"] {
    transition: opacity 0.22s ease, translate 0.32s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s 0.24s !important;
  }
  @keyframes famModelIn {
    0% { opacity: 0; translate: 0 14px; }
    100% { opacity: 1; translate: 0 0; }
  }

  /* 4. Gold Button Luxury Light Sweep */
  .button.gold { position: relative; overflow: hidden; }
  .button.gold::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(115deg, transparent 25%, rgba(255, 250, 232, 0.38) 50%, transparent 75%);
    transform: translateX(135%);
    transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
    pointer-events: none;
  }
  .button.gold:hover::after { transform: translateX(-135%); }

  /* 5. ZERO-FLICKER One-Way Luxury Scroll Reveal System */
  .fam-wait {
    opacity: 0 !important;
    translate: 0 28px !important;
    scale: 0.975;
    will-change: opacity, translate, scale;
  }
  .fam-show {
    opacity: 1 !important;
    translate: 0 0 !important;
    scale: 1;
    transition:
      opacity 0.74s cubic-bezier(0.16, 1, 0.3, 1),
      translate 0.78s cubic-bezier(0.16, 1, 0.3, 1),
      scale 0.78s cubic-bezier(0.16, 1, 0.3, 1),
      box-shadow 0.4s ease,
      border-color 0.32s ease !important;
  }

  /* Special Luxury Choreography for Featured 3 Cars & All Vehicle Cards */
  .cards article.fam-wait {
    translate: 0 36px !important;
    scale: 0.955;
  }
  .cards article.fam-wait .cover img {
    scale: 1.08;
  }
  .cards article.fam-show .cover img {
    scale: 1;
    transition: scale 1.05s cubic-bezier(0.16, 1, 0.3, 1) !important;
  }
  .cards article::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    background: linear-gradient(115deg, transparent 30%, rgba(235, 198, 130, 0.14) 50%, transparent 70%);
    transform: translateX(130%);
  }
  .cards article.fam-show::before {
    animation: famCardSheen 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.15s 1 both;
  }
  @keyframes famCardSheen {
    0% { transform: translateX(130%); opacity: 1; }
    100% { transform: translateX(-130%); opacity: 0; }
  }

  /* RTL Section Title Slide-In */
  .sectionTitle.fam-wait {
    translate: 22px 12px !important;
    scale: 1;
  }

  /* Smooth Card Hover (Desktop) */
  @media (hover: hover) and (pointer: fine) {
    .cards article.fam-show:hover {
      translate: 0 -6px !important;
      box-shadow: 0 22px 46px rgba(0, 0, 0, 0.48), 0 0 0 1px rgba(212, 175, 105, 0.36);
    }
    .cards article.fam-show .carLink:hover .cover img {
      scale: 1.055 !important;
      transition: scale 0.6s cubic-bezier(0.22, 1, 0.36, 1) !important;
    }
  }
}
</style>
<script id="fam-motion-engine">
(function(){
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 1. Neutralize Motion.jsx's buggy flicker el.animate() (which flashed visible elements to opacity:0/black!)
  var nativeAnimate = Element.prototype.animate;
  if (nativeAnimate) {
    Element.prototype.animate = function(keyframes, options) {
      if (Array.isArray(keyframes) && keyframes.length >= 2 && keyframes[0] && keyframes[0].opacity === 0 && keyframes[0].translate) {
        return {
          finished: Promise.resolve(),
          cancel: function(){},
          finish: function(){},
          pause: function(){},
          play: function(){},
          onfinish: null
        };
      }
      return nativeAnimate.call(this, keyframes, options);
    };
  }

  // 2. Clean, Zero-Flicker One-Way Scroll Choreography Engine
  var SELECTOR = [
    '.brandList .marque',
    '.sectionTitle',
    '.cards article',
    '.catalogHelp',
    '.story > *',
    '.editorial img',
    '.journey .wrap > *',
    '.steps h2',
    '.steps > div > div',
    '.faq > div:first-child',
    '.faq details',
    '.guideCopy',
    '.request',
    '.footerLinks > div',
    '.filters',
    '.contactRow',
    '.contactPic',
    '.details dl > div'
  ].join(',');

  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if (!entry.isIntersecting) return;
      var el = entry.target;
      io.unobserve(el);
      requestAnimationFrame(function(){
        el.classList.remove('fam-wait');
        el.classList.add('fam-show');
      });
    });
  }, { threshold: 0.01, rootMargin: '0px 0px 90px 0px' });

  function prepareElement(el) {
    if (el.dataset.famAnim) return;
    el.dataset.famAnim = '1';

    // Compute clean sibling stagger (0ms, 105ms, 210ms for the 3 featured cars!)
    var isCard = el.matches('.cards article, .catalogHelp');
    var isMarque = el.matches('.brandList .marque');
    var parent = el.parentElement;
    var rank = parent ? Array.prototype.indexOf.call(parent.children, el) : 0;
    var step = isCard ? 105 : isMarque ? 60 : 75;
    var delay = Math.min(3, Math.max(0, rank % 4)) * step;
    el.style.transitionDelay = delay + 'ms';

    var rect = el.getBoundingClientRect();
    // If element is ALREADY above the viewport, show immediately without animation
    if (rect.bottom < 0) {
      el.classList.add('fam-show');
      return;
    }
    // Start in clean pre-entrance state & let observer reveal smoothly with ZERO flicker
    el.classList.add('fam-wait');
    io.observe(el);
  }

  function scan(){
    document.querySelectorAll('img[loading="lazy"]').forEach(function(img){
      img.loading = 'eager';
      img.decoding = 'async';
    });
    document.querySelectorAll(SELECTOR).forEach(prepareElement);
  }

  var mo = new MutationObserver(scan);
  window.addEventListener('DOMContentLoaded', function(){
    scan();
    mo.observe(document.body, { childList: true, subtree: true });
  });
  window.addEventListener('hashchange', function(){
    setTimeout(scan, 60);
  });
})();
</script>`;
      const preloaderHtml = `<div id="fam-preloader" aria-hidden="true" style="position:fixed;inset:0;z-index:99999;background:radial-gradient(circle at 50% 44%,#1a1713 0%,#090a0c 74%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;transition:opacity .65s cubic-bezier(.22,1,.36,1),transform .65s cubic-bezier(.22,1,.36,1);direction:rtl;">
  <div style="position:relative;width:120px;height:120px;display:grid;place-items:center;">
    <div style="position:absolute;inset:-9px;border-radius:50%;border:1px solid rgba(197,154,91,.3);animation:famSpin 8s linear infinite;"></div>
    <div style="position:absolute;inset:-2px;border-radius:50%;border-top:2px solid #f0cf92;border-right:2px solid transparent;border-bottom:2px solid rgba(197,154,91,.22);border-left:2px solid transparent;animation:famSpin 1.6s cubic-bezier(.45,.05,.55,.95) infinite;"></div>
    <img src="/assets/fam.jpg" alt="FAM HOLDING" style="width:94px;height:94px;object-fit:cover;border-radius:50%;box-shadow:0 0 42px rgba(197,154,91,.3);border:1px solid rgba(244,217,163,.38);" />
  </div>
  <div style="text-align:center;">
    <div style="font-family:system-ui,sans-serif;font-size:13px;letter-spacing:.36em;color:#deb877;margin-bottom:6px;direction:ltr;">FAM HOLDING</div>
    <div id="fam-pre-text" style="font-size:13.5px;color:#d8d1c5;opacity:.85;">در حال آماده‌سازی نمایشگاه…</div>
  </div>
  <div style="width:200px;height:2px;background:rgba(197,154,91,.18);overflow:hidden;border-radius:2px;">
    <div id="fam-pre-bar" style="width:14%;height:100%;background:linear-gradient(90deg,#b48847,#f4d9a3,#d1a569);transition:width .28s cubic-bezier(.22,1,.36,1);"></div>
  </div>
</div>
<style>@keyframes famSpin{to{transform:rotate(360deg)}}</style>
<script>
(function(){
  var el = document.getElementById('fam-preloader');
  var bar = document.getElementById('fam-pre-bar');
  if (!el) return;
  var closed = false;
  function setBar(p){ if (bar) bar.style.width = Math.min(100, Math.max(14, p)) + '%'; }
  function closeLoader(){
    if (closed) return;
    closed = true;
    window.scrollTo(0, 0);
    setBar(100);
    setTimeout(function(){
      el.style.opacity = '0';
      el.style.transform = 'scale(1.03)';
      el.style.pointerEvents = 'none';
      setTimeout(function(){ el.remove(); }, 680);
    }, 180);
  }

  // Actively preload & decode Hero + Catalog cover images BEFORE revealing the page
  fetch('/catalog.json').then(function(r){ return r.json(); }).then(function(cat){
    var urls = new Set(['/assets/hero.webp']);
    var vehicles = Array.isArray(cat.vehicles) ? cat.vehicles : [];
    vehicles.slice(0, 12).forEach(function(car){
      var first = car.images && car.images[0];
      if (!first) return;
      var pic = first.edited || first.src;
      if (pic) urls.add(pic.startsWith('http') || pic.startsWith('/') ? pic : '/assets/' + pic);
    });
    var list = Array.from(urls);
    var done = 0;
    if (!list.length) { closeLoader(); return; }
    list.forEach(function(src){
      var img = new Image();
      img.decoding = 'async';
      var finish = function(){
        done++;
        setBar(20 + Math.round((done / list.length) * 78));
        if (done >= list.length) {
          if (document.readyState === 'complete') closeLoader();
          else window.addEventListener('load', closeLoader, { once: true });
        }
      };
      img.onload = function(){
        if (img.decode) img.decode().then(finish, finish);
        else finish();
      };
      img.onerror = finish;
      img.src = src;
    });
  }).catch(function(){
    window.addEventListener('load', closeLoader, { once: true });
  });

  // Safety cap so slow networks never stall
  setTimeout(closeLoader, 4200);
})();
</script>`;
      const updated = html
        .replace('</head>', motionInjection + '\n</head>')
        .replace(/<body([^>]*)>/i, '<body$1>\n' + preloaderHtml);
      const newHeaders = new Headers(resp.headers);
      newHeaders.delete('content-length');
      return new Response(updated, {
        status: resp.status,
        statusText: resp.statusText,
        headers: newHeaders,
      });
    }

    // Admin Panel Bug Fixes & UI Polish (/admin/)
    if (ct.includes('text/html') && path.startsWith('/admin')) {
      const html = await resp.text();
      const adminPolish = `<style id="fam-admin-polish">
/* Fix #1: RTL mobile sidebar drawer was pinned to left (inset:0 auto 0 0) while translating +105% */
@media (max-width: 700px) {
  .admin-side {
    inset: 0 0 0 auto !important;
    right: 0 !important;
    left: auto !important;
    border-left: 1px solid var(--line) !important;
    border-right: 0 !important;
    transform: translateX(105%) !important;
    transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1) !important;
    box-shadow: -20px 0 50px rgba(0, 0, 0, 0.72) !important;
  }
  .admin-side.open {
    transform: translateX(0) !important;
  }

  /* Fix #2: Clean non-overflowing mobile vehicle row layout */
  .vehicle-row {
    grid-template-columns: 64px minmax(0, 1fr) auto !important;
    grid-template-rows: auto auto !important;
    gap: 8px 10px !important;
    padding: 10px 12px !important;
  }
  .vehicle-row .vehicle-thumb {
    width: 64px !important;
    height: 48px !important;
    grid-row: 1 / 3 !important;
  }
  .vehicle-row .vehicle-info {
    grid-column: 2 / 3 !important;
  }
  .vehicle-row .row-status {
    grid-column: 3 / 4 !important;
    justify-self: end !important;
    font-size: 10px !important;
    padding: 4px 8px !important;
  }
  .vehicle-row .row-actions {
    grid-column: 2 / 4 !important;
    justify-content: flex-start !important;
    gap: 8px !important;
    padding-top: 6px !important;
    border-top: 1px solid rgba(255, 255, 255, 0.06) !important;
  }
  .vehicle-row .tiny-move {
    width: 32px !important;
    height: 30px !important;
  }
  .vehicle-row .edit-text {
    font-size: 12px !important;
    padding: 5px 12px !important;
    background: rgba(200, 169, 109, 0.14) !important;
    border: 1px solid rgba(200, 169, 109, 0.32) !important;
    border-radius: 8px !important;
    margin-right: auto !important;
  }
}

/* Smooth Admin Micro-Animations & Visual Polish */
.login-card, .metric-card, .admin-card, .publish-modal {
  animation: famAdminIn 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.metric-card {
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.28s ease, box-shadow 0.3s ease;
}
.metric-card:hover {
  transform: translateY(-3px);
  border-color: rgba(200, 169, 109, 0.34);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.38);
}
.vehicle-row, .quick-row {
  transition: background 0.22s ease, border-color 0.22s ease, transform 0.22s ease;
}
.vehicle-row:hover, .quick-row:hover {
  background: rgba(255, 255, 255, 0.05) !important;
  border-color: rgba(200, 169, 109, 0.28) !important;
}
.toast {
  animation: famToastIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) both;
  z-index: 90 !important;
}
.floating-publish {
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, filter 0.2s ease !important;
}
.floating-publish:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 16px 38px rgba(196, 161, 97, 0.32);
}
@keyframes famAdminIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes famToastIn {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
<script id="fam-admin-fixes">
(function(){
  // Replace outdated GitHub/rebuild messages with accurate instant Cloudflare KV messages
  var replacements = [
    ['تغییرهای ویرایش‌شده به‌صورت یک commit در مخزن سایت ثبت می‌شوند. Cloudflare Pages پس از آن نسخهٔ جدید را می‌سازد.', 'تغییرات بلافاصله در فضای ابری کلادفلر ذخیره می‌شوند و در کمتر از ۱ ثانیه روی سایت اصلی (fam.rexm.ir) نمایش داده می‌شوند.'],
    ['سایت به‌صورت خودکار روی همین سرور بازسازی و به‌روزرسانی می‌شود.', 'تغییرات بلافاصله روی سایت اصلی فعال شده‌اند.'],
    ['انتشار Cloudflare ممکن است چند دقیقه زمان ببرد.', 'تغییرات بلافاصله روی سایت اصلی فعال شده‌اند.'],
    ['این موارد در سایت عمومی نمایش داده می‌شوند. پس از انتشار، نسخهٔ تازهٔ سایت پس از ساخت Cloudflare فعال خواهد شد.', 'این موارد در سایت عمومی نمایش داده می‌شوند و بلافاصله پس از زدن دکمهٔ «انتشار» روی سایت فعال می‌شوند.'],
    ['تصویرها در \`public/assets\` قرار می‌گیرند. تغییر ترتیب، ترتیب گالری سایت را عوض می‌کند. حذف از خودرو فایل را از مخزن پاک نمی‌کند.', 'تصویرها به‌صورت خودکار فشرده (WebP) و در حافظهٔ ابری کلادفلر ذخیره می‌شوند. تغییر ترتیب، ترتیب نمایش گالری سایت را عوض می‌کند.']
  ];
  function patchText(){
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var val = node.nodeValue;
      if (!val) continue;
      for (var i = 0; i < replacements.length; i++) {
        if (val.indexOf(replacements[i][0]) !== -1) {
          node.nodeValue = val.replace(replacements[i][0], replacements[i][1]);
        }
      }
    }
  }
  var mo = new MutationObserver(patchText);
  window.addEventListener('DOMContentLoaded', function(){
    patchText();
    mo.observe(document.body, { childList: true, subtree: true });
  });
})();
</script>`;
      const updated = html.replace('</head>', adminPolish + '\n</head>');
      const newHeaders = new Headers(resp.headers);
      newHeaders.delete('content-length');
      newHeaders.set('cache-control', 'no-store');
      return new Response(updated, {
        status: resp.status,
        statusText: resp.statusText,
        headers: newHeaders,
      });
    }

    return new Response(resp.body, {
      status: resp.status,
      statusText: resp.statusText,
      headers: resp.headers,
    });
  },
};
