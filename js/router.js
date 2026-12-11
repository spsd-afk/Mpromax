(function () {
  const BASE_PATH = window.location.pathname.toLowerCase().startsWith('/mpromax') ? '/Mpromax' : '';

  const TAB_TO_SLUG = {
    HOME: '/home',
    DOCS: '/dokumen',
    OUTLETS: '/outlet',
    ACCOUNT: '/akun'
  };

  const TAB_TITLES = {
    LOGIN: 'MPromax – Masuk Aplikasi',
    HOME: 'MPromax – Beranda',
    DOCS: 'MPromax – Dokumen SPSD',
    OUTLETS: 'MPromax – Daftar Outlet',
    ACCOUNT: 'MPromax – Profil Akun'
  };

  function slugToTab(pathname) {
    let rel = pathname;
    if (BASE_PATH && rel.toLowerCase().startsWith(BASE_PATH.toLowerCase())) {
      rel = rel.slice(BASE_PATH.length);
    }
    rel = rel.replace(/\/+$/, '').toLowerCase();
    if (rel === '/login') return 'LOGIN';
    if (rel === '/dokumen' || rel === '/docs') return 'DOCS';
    if (rel === '/outlet' || rel === '/outlets') return 'OUTLETS';
    if (rel === '/akun' || rel === '/account') return 'ACCOUNT';
    return 'HOME';
  }

  function setCleanUrl(routeKey, replace = false) {
    const slug = routeKey === 'LOGIN' ? '/login' : (TAB_TO_SLUG[routeKey] || '/home');
    const fullPath = BASE_PATH + slug;
    document.title = TAB_TITLES[routeKey] || 'MPromax – Mayora Promo & Agreement Execution';
    if (window.location.pathname !== fullPath) {
      if (replace) {
        window.history.replaceState({ routeKey }, '', fullPath);
      } else {
        window.history.pushState({ routeKey }, '', fullPath);
      }
    }
  }

  // Tangkap rute awal (baik dari direct URL maupun redirect 404.html)
  const savedRedirect = sessionStorage.getItem('mpromax_spa_redirect');
  if (savedRedirect) sessionStorage.removeItem('mpromax_spa_redirect');
  const initialPath = savedRedirect ? savedRedirect.split('?')[0] : window.location.pathname;
  let pendingTab = slugToTab(initialPath);
  if (pendingTab === 'LOGIN') pendingTab = 'HOME';

  function syncRouteWithAuthState(replace = true) {
    const appEl = document.getElementById('appScreen');
    const isLoggedIn = appEl && !appEl.classList.contains('hidden');
    if (!isLoggedIn) {
      setCleanUrl('LOGIN', replace);
    } else {
      const activeTab = (typeof appState !== 'undefined' && appState.currentBottomTab) || pendingTab || 'HOME';
      setCleanUrl(activeTab, replace);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    // Bungkus switchBottomTab agar setiap klik tab memperbarui URL
    if (typeof window.switchBottomTab === 'function' && !window.switchBottomTab.__routed) {
      const origSwitch = window.switchBottomTab;
      window.switchBottomTab = function (tab, options = {}) {
        const res = origSwitch.call(this, tab);
        if (!options.skipHistory) {
          setCleanUrl(tab, Boolean(options.replace));
        }
        return res;
      };
      window.switchBottomTab.__routed = true;
    }

    // Bungkus handleLogout agar URL langsung berubah ke /login
    if (typeof window.handleLogout === 'function' && !window.handleLogout.__routed) {
      const origLogout = window.handleLogout;
      window.handleLogout = function (...args) {
        const res = origLogout.apply(this, args);
        pendingTab = 'HOME';
        setCleanUrl('LOGIN', false);
        return res;
      };
      window.handleLogout.__routed = true;
    }

    // Pantau perubahan status login (#appScreen tampil / sembunyi)
    const appEl = document.getElementById('appScreen');
    if (appEl) {
      let wasLoggedIn = !appEl.classList.contains('hidden');
      const observer = new MutationObserver(() => {
        const nowLoggedIn = !appEl.classList.contains('hidden');
        if (nowLoggedIn && !wasLoggedIn) {
          wasLoggedIn = true;
          if (typeof window.switchBottomTab === 'function') {
            window.switchBottomTab(pendingTab, { replace: true });
          } else {
            setCleanUrl(pendingTab, true);
          }
        } else if (!nowLoggedIn && wasLoggedIn) {
          wasLoggedIn = false;
          setCleanUrl('LOGIN', false);
        }
      });
      observer.observe(appEl, { attributes: true, attributeFilter: ['class'] });
    }

    // Terapkan URL awal sesuai status login saat halaman dimuat
    syncRouteWithAuthState(true);
    const isLoggedInNow = appEl && !appEl.classList.contains('hidden');
    if (isLoggedInNow && pendingTab !== 'HOME' && typeof window.switchBottomTab === 'function') {
      window.switchBottomTab(pendingTab, { replace: true });
    }
  });

  // Dukung tombol Back / Forward pada HP dan Browser
  window.addEventListener('popstate', () => {
    const appEl = document.getElementById('appScreen');
    const isLoggedIn = appEl && !appEl.classList.contains('hidden');
    if (!isLoggedIn) {
      setCleanUrl('LOGIN', true);
      return;
    }
    const targetTab = slugToTab(window.location.pathname);
    if (targetTab === 'LOGIN') {
      setCleanUrl('HOME', true);
      return;
    }
    if (typeof window.switchBottomTab === 'function') {
      window.switchBottomTab(targetTab, { skipHistory: true });
      document.title = TAB_TITLES[targetTab] || document.title;
    }
  });
})();
