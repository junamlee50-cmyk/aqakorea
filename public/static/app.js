// ============================================================
// APP.JS - 아쿠아모빌리티코리아 통합 플랫폼 진입점
// 모든 모듈 로드 후 라우터 등록 및 앱 초기화
// ============================================================

(function () {
  'use strict';

  // ── 앱 초기화 가드 ─────────────────────────────────────────
  let _initialized = false;

  // ── 서버 주입 페이지 데이터 ────────────────────────────────
  // index.tsx가 window.__PAGE_DATA__를 주입
  const PAGE = window.__PAGE_DATA__ || {};

  // ── 전역 데이터 확인 헬퍼 ─────────────────────────────────
  const waitForModules = (names, timeout = 5000) => {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const check = () => {
        const missing = names.filter(n => !window[n]);
        if (missing.length === 0) { resolve(); return; }
        if (Date.now() - start > timeout) {
          console.warn('[App] 모듈 로드 타임아웃:', missing);
          resolve(); // 타임아웃 후에도 진행
          return;
        }
        requestAnimationFrame(check);
      };
      check();
    });
  };

  // ── 라우트 등록 ────────────────────────────────────────────
  const registerRoutes = () => {
    // ── 고객 페이지 ───────────────────────────────────────
    Router.add('/', async () => {
      const html = await CustomerPages.home();
      setTimeout(() => PopupManager.show(), 300);
      return html;
    });

    Router.add('/reservation', CustomerPages.reservationHub);

    Router.add('/reservation/:regionId', async (params) => {
      return CustomerPages.regionPage(params.regionId);
    });

    // ── 결제 플로우 ───────────────────────────────────────
    Router.add('/payment', PaymentModule.page);
    Router.add('/payment/complete', PaymentModule.complete);
    Router.add('/payment/waitlist', async (params) => {
      const regionId = new URLSearchParams(window.location.search).get('region') || 'tongyeong';
      return PaymentModule.waitlist(regionId);
    });
    Router.add('/payment/waitlist/:regionId', async (params) => {
      return PaymentModule.waitlist(params.regionId);
    });

    // ── 고객 서비스 ───────────────────────────────────────
    Router.add('/booking-check', CustomerPages.bookingCheck);
    Router.add('/reservation/check', CustomerPages.bookingCheck); // 서버 라우트와 동일 경로
    Router.add('/inquiry',       CustomerPages.inquiry);
    Router.add('/notice',        CustomerPages.notice);

    // ── SEO / 콘텐츠 ──────────────────────────────────────
    Router.add('/faq', async () => {
      const html = await SeoModule.faqPage();
      setTimeout(SeoModule.afterFaqPage, 100);
      return html;
    });

    Router.add('/guide/:guideId', async (params) => CustomerPages.guideDetail(params));
    Router.add('/content', SeoModule.contentListPage);

    Router.add('/content/:slug', async (params) => {
      const html = await SeoModule.contentDetailPage(params);
      setTimeout(() => SeoModule.afterContentPage(params.slug), 100);
      return html;
    });

    Router.add('/sitemap', SeoModule.sitemapPage);

    // 약관 페이지들
    Router.add('/terms',              async () => SeoModule.termsPage({ type: 'service' }));
    Router.add('/terms/:type',        async (params) => SeoModule.termsPage(params));
    Router.add('/terms/service',      async () => SeoModule.termsPage({ type: 'service' }));
    Router.add('/terms/privacy',      async () => SeoModule.termsPage({ type: 'privacy' }));
    Router.add('/terms/refund',       async () => SeoModule.termsPage({ type: 'refund' }));
    Router.add('/terms/safety',       async () => SeoModule.termsPage({ type: 'safety' }));

    // ── 통계 페이지 ───────────────────────────────────────
    Router.add('/stats', StatsModule.page);

    // ── 현장 매표소 ───────────────────────────────────────
    Router.add('/field',              FieldModule.dashboard);
    Router.add('/field/dashboard',    FieldModule.dashboard);
    Router.add('/field/issuance',     _adminGuard(() => WristbandDesk.page()));

    // ── 관리자 페이지 ─────────────────────────────────────
    Router.add('/admin', _adminGuard(async (params) => {
      const u = Store.get('adminUser') || {};
      if (u.role === 'regional') return AdminModule.regionDashboard(params);
      if (u.role === 'staff')    return AdminModule.regionDashboard(params);
      return AdminModule.hqDashboard(params);
    }));
    Router.add('/admin/login',        AdminModule.loginPage);
    Router.add('/admin/dashboard', _adminGuard(async (params) => {
      const u = Store.get('adminUser') || {};
      if (u.role === 'regional' || u.role === 'staff') return AdminModule.regionDashboard(params);
      return AdminModule.hqDashboard(params);
    }));
    Router.add('/admin/hq-dashboard', _adminGuard(AdminModule.hqDashboard));
    Router.add('/admin/region-dashboard', _adminGuard(AdminModule.regionDashboard));
    Router.add('/admin/region-dashboard/:regionId', _adminGuard(async (params) => AdminModule.regionDashboard(params)));
    Router.add('/admin/vehicles',     _adminGuard(AdminModule.vehiclesPage));
    Router.add('/admin/schedules',    _adminGuard(AdminModule.schedulesPage));
    Router.add('/admin/fares',        _adminGuard(AdminModule.faresPage));
    Router.add('/admin/seats',        _adminGuard(AdminModule.seatsPage));
    Router.add('/admin/reservations', _adminGuard(AdminModule.reservationsPage));
    Router.add('/admin/wristbands',   _adminGuard(AdminModule.wristbandsPage));
    Router.add('/admin/popups',       _adminGuard(AdminModule.popupsPage));
    Router.add('/admin/terms',        _adminGuard(AdminModule.termsPage));
    Router.add('/admin/seo',          _adminGuard(AdminModule.seoManagePage));
    Router.add('/admin/sms',          _adminGuard(AdminModule.smsPage));
    Router.add('/admin/regions',      _adminGuard(AdminModule.regionsPage));
    Router.add('/admin/settlement',   _adminGuard(AdminModule.settlementPage));
    Router.add('/admin/admins',       _adminGuard(AdminModule.adminsPage));
    Router.add('/admin/settings-admin', _adminGuard(AdminModule.settingsAdminPage));
    Router.add('/admin/backup',       _adminGuard(AdminModule.backupPage));
    Router.add('/admin/stats-admin',  _adminGuard(AdminModule.statsAdminPage));
    Router.add('/admin/tourism',        _adminGuard(AdminModule.tourismManagePage));
    Router.add('/admin/travel-guides',  _adminGuard(() => AdminModule.travelGuidesPage()));
    Router.add('/admin/partners',       _adminGuard(() => AdminModule.partnersPage()));
    Router.add('/admin/inquiries',      _adminGuard(() => AdminModule.inquiriesPage()));
    Router.add('/admin/reports',      _adminGuard(AdminModule.statsAdminPage));  // 보고서 → statsAdminPage
    Router.add('/admin/staff',        _adminGuard(AdminModule.staffPage));
    Router.add('/admin/work-log',     _adminGuard(() => AdminModule.workLogPage()));
    Router.add('/admin/manifest',     _adminGuard(() => AdminModule.manifestPage()));
    Router.add('/admin/customers',    _adminGuard(AdminModule.customersPage));
    Router.add('/admin/sms-campaign', _adminGuard(AdminModule.smsCampaignPage));
    Router.add('/admin/mailing',      _adminGuard(AdminModule.mailingPage));

    // ── 예약 상세 (고객) ──────────────────────────────────
    Router.add('/reservation/detail/:reservationNo', async (params) => {
      return CustomerPages.bookingCheck ? CustomerPages.bookingCheck(params) : CustomerPages._404();
    });

    // ── 탑승권 QR 확인 페이지 ─────────────────────────────────
    Router.add('/ticket/:reservationNo', async (params) => TicketPage.show(params.reservationNo));

    // SEO 랜딩 페이지: SPA 라우터가 잡지 않도록 서버 렌더 페이지로 직접 이동
    // (내부 링크 클릭 시 SPA 대신 서버 HTML을 직접 요청)
    const _seoRedirect = (slug) => () => { window.location.href = '/' + slug; };
    Router.add('/amphibious-bus',          _seoRedirect('amphibious-bus'));
    Router.add('/buyeo-amphibious-bus',     _seoRedirect('buyeo-amphibious-bus'));
    Router.add('/tongyeong-amphibious-bus', _seoRedirect('tongyeong-amphibious-bus'));
    Router.add('/busan-amphibious-bus',     _seoRedirect('busan-amphibious-bus'));

    // ── 404 ───────────────────────────────────────────────
    Router.add('*', CustomerPages._404);
  };

  // ── 관리자 가드 래퍼 ───────────────────────────────────────
  const _adminGuard = (handler) => async (params) => {
    const user = Store.get('adminUser');
    if (!user) {
      // 미인증 시 로그인 페이지로 리다이렉트
      console.warn('[AdminGuard] 미인증 접근 차단 → /admin/login');
      Router.go('/admin/login');
      return AdminModule.loginPage();
    }
    // 세션 타임아웃 검사 (8시간)
    const loginTime = Store.get('adminLoginTime');
    if (loginTime && (Date.now() - loginTime) > 8 * 60 * 60 * 1000) {
      Store.set('adminUser', null);
      Store.set('adminLoginTime', null);
      Utils.toast('세션이 만료되었습니다. 다시 로그인해주세요.', 'warning');
      Router.go('/admin/login');
      return AdminModule.loginPage();
    }
    return handler(params);
  };

  // ── 서비스 워커 등록 (PWA 오프라인 지원) ──────────────────
  const registerSW = () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // 개발 환경에서는 무시
      });
    }
  };

  // ── 페이지별 추가 초기화 ───────────────────────────────────
  const initPageSpecific = () => {
    const path = window.location.pathname;

    // 관리자 사이드바 키보드 단축키
    if (path.startsWith('/admin')) {
      document.addEventListener('keydown', (e) => {
        if (e.key === '[' && e.metaKey) AdminModule.toggleSidebar();
      });
    }

    // 현장 매표소 - 풀스크린 권장
    if (path.startsWith('/field')) {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        // 자동 풀스크린은 사용자 제스처 필요 → 안내만
      }
    }
  };

  // ── 전역 에러 핸들러 ───────────────────────────────────────
  const setupErrorHandlers = () => {
    window.addEventListener('error', (e) => {
      console.error('[App] Uncaught error:', e.error);
    });
    window.addEventListener('unhandledrejection', (e) => {
      console.error('[App] Unhandled promise rejection:', e.reason);
    });
  };

  // ── 네비게이션 이벤트 처리 ─────────────────────────────────
  const setupNavigation = () => {
    // 브라우저 뒤로가기/앞으로가기
    window.addEventListener('popstate', () => {
      Router.go(window.location.pathname + window.location.search, false);
    });

    // 앵커 링크 클릭 인터셉트
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('http') || href.startsWith('//') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) return;
      e.preventDefault();
      Router.go(href);
    });
  };

  // ── 스크롤 복원 ────────────────────────────────────────────
  const setupScrollBehavior = () => {
    // 라우트 변경 시 스크롤 상단으로
    const origGo = Router.go;
    if (origGo) {
      // Router.go는 이미 window.scrollTo(0,0)을 처리함
    }
  };

  // ── 글로벌 유틸 함수 노출 ──────────────────────────────────
  // 인라인 onclick 핸들러에서 접근할 수 있도록 window에 노출
  const exposeGlobals = () => {
    // 이미 각 모듈이 window.ModuleName = Module 형식으로 자기 자신을 등록함
    // 추가적인 편의 함수만 여기서 등록
    window.goto = (path) => Router.go(path);
    window.goBack = () => history.back();
  };

  // ── 초기 페이지 결정 ───────────────────────────────────────
  const getInitialPage = () => {
    const path = window.location.pathname + window.location.search;

    // 서버에서 주입된 페이지 타입이 있으면 우선
    if (PAGE.page) {
      switch (PAGE.page) {
        case 'home':        return '/';
        case 'reservation': return `/reservation/${PAGE.regionId || ''}`;
        case 'admin':       return path;
        case 'field':       return path;
        case 'faq':         return '/faq';
        default:            return path;
      }
    }
    return path;
  };

  // ── 앱 메인 초기화 ─────────────────────────────────────────
  const init = async () => {
    // ── 관리자 페이지 접속 시에만 세션 복원 (일반 고객 페이지는 복원 안 함) ──
    try {
      const path = window.location.pathname;
      const isAdminTicket = path.startsWith('/ticket/') && new URLSearchParams(window.location.search).get('from') === 'admin';
      const isAdminPath = path.startsWith('/admin') || path.startsWith('/stats') || path.startsWith('/field') || isAdminTicket;
      if (isAdminPath) {
        const savedUser = localStorage.getItem('amk_admin_user');
        const savedTime = localStorage.getItem('amk_admin_login_time');
        if (savedUser) {
          const u = JSON.parse(savedUser);
          const t = savedTime ? parseInt(savedTime) : Date.now();
          // 8시간 이내이면 복원
          if (u && u.id && (Date.now() - t) < 8 * 60 * 60 * 1000) {
            Store.set('adminUser', u);
            Store.set('adminLoginTime', t);
          } else {
            localStorage.removeItem('amk_admin_user');
            localStorage.removeItem('amk_admin_login_time');
          }
        }
      }
    } catch(e) {}
    // 시험환경 표시: 시험 쿠키가 있고 서버가 시험환경일 때만, 모든 화면 위쪽에 항상 표시
    try {
      if (window.AMK_SANDBOX_ENV && window.AMK_SANDBOX_ENV.active) {
        fetch('/api/admin/dev-login/status').then(r => {
          if (r.status !== 200 || document.getElementById('amk-sandbox-bar')) return;
          const d = document.createElement('div');
          d.id = 'amk-sandbox-bar';
          d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#b45309;color:#fff;font-size:12px;font-weight:700;text-align:center;padding:3px 8px';
          d.innerHTML = '⚠ 시험환경 — 실제 예약·결제·고객 문자와 분리된 시험 데이터입니다 &nbsp;<a href="#" id="amk-sbx-leave" style="color:#fff;text-decoration:underline">운영 화면으로 돌아가기</a>';
          document.body.appendChild(d);
          document.body.style.paddingTop = '22px';
          document.getElementById('amk-sbx-leave').onclick = (ev) => { ev.preventDefault(); window.AMK_SANDBOX_ENV.leave(); location.href = '/admin/login'; };
        }).catch(() => {});
      }
    } catch(e) {}
    if (_initialized) return;
    _initialized = true;

    console.log('[App] 아쿠아모빌리티코리아 플랫폼 초기화...');

    // 에러 핸들러 먼저
    setupErrorHandlers();

    // 필수 모듈 로드 대기
    await waitForModules([
      'Store', 'Router', 'API', 'Utils', 'Settings',
      'Navbar', 'Footer', 'PopupManager',
      'CustomerPages', 'PaymentModule', 'FieldModule',
      'AdminModule', 'StatsModule', 'SeoModule',
    ]);

    // 전역 데이터 로드 (서버 주입 또는 API)
    await loadGlobalData();

    // 라우트 등록
    registerRoutes();

    // 네비게이션 이벤트
    setupNavigation();
    setupScrollBehavior();

    // 전역 함수 노출
    exposeGlobals();

    // 현장 매표소 연결 확인
    if (window.location.pathname.startsWith('/field')) {
      FieldModule.initRealtime && FieldModule.initRealtime();
    }

    // PWA 서비스워커
    registerSW();

    // 페이지 첫 로드
    const initialPath = getInitialPage();
    Router.go(initialPath, false);

    // 페이지별 추가 초기화
    setTimeout(initPageSpecific, 200);

    console.log('[App] 초기화 완료 ✓', { path: initialPath });
  };

  // ── 전역 데이터 로드 ───────────────────────────────────────
  const loadGlobalData = async () => {
    // DB API에서 지역 데이터 로드 (window.REGIONS 전역 데이터 설정)
    try {
      const regRes = await API.get('/api/regions');
      if (regRes.success && regRes.data && regRes.data.length > 0) {
        window.REGIONS = regRes.data;
        Store.set('regions', regRes.data);
      }
    } catch(e) {
      // 폴백: 서버 주입 데이터 또는 window.REGIONS
      if (PAGE.regions) { window.REGIONS = PAGE.regions; Store.set('regions', PAGE.regions); }
      else if (window.REGIONS) { Store.set('regions', window.REGIONS); }
    }

    // SEO 설정 초기화
    const savedSeoSettings = Settings.get('seoSettings');
    if (savedSeoSettings && window.REGION_SEO) {
      // 관리자가 저장한 SEO 설정을 REGION_SEO에 병합
      Object.entries(savedSeoSettings).forEach(([regionId, seo]) => {
        if (window.REGION_SEO[regionId]) {
          Object.assign(window.REGION_SEO[regionId], seo);
        }
      });
    }
  };

  // ── DOM 준비 시 시작 ───────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
