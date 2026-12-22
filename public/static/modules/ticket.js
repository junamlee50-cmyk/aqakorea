// ============================================================
// TICKET PAGE — 탑승권 QR 확인 페이지
// URL: /ticket/{예약번호}
// SMS로 전송된 링크를 고객이 열면 이 페이지가 표시됨
// ============================================================

const TicketPage = {

  show: async (reservationNo) => {
    if (!reservationNo) {
      return TicketPage._error('예약번호가 없습니다.');
    }

    // API에서 예약 정보 조회
    const res = await CustomerPages.ticketLookup(reservationNo);

    if (!res.success || !res.data) {
      return CustomerPages.bookingCheck({reservationNo});
    }

    const r = res.data;
    const statusMap = {
      confirmed: { label: '예약확정', color: 'bg-green-500', icon: '✅' },
      checkedin: { label: '발권완료', color: 'bg-blue-500',  icon: '🎫' },
      boarded:   { label: '탑승완료', color: 'bg-indigo-500',icon: '🚌' },
      cancelled: { label: '취소됨',   color: 'bg-red-500',   icon: '❌' },
    };
    if (r.paymentStatus === 'pending' && r.status === 'confirmed') {
      statusMap.confirmed = { label: '예약접수 · 결제 대기', color: 'bg-amber-600', icon: '⏳' };
    }
    const st = statusMap[r.status] || { label: r.status, color: 'bg-gray-500', icon: '📋' };

    // 캔버스 QR 생성용 데이터
    const qrData = BookingState.number(r);
    const canIssue = BookingState.canIssue(r);

    const adminContext = new URLSearchParams(location.search).get('from') === 'admin'
      && ['super','regional','staff'].includes((Store.get('adminUser') || {}).role);
    const adminReturn = '/admin/reservations?detail=' + encodeURIComponent(qrData);
    const printRoute = '/field/issuance?reservation=' + encodeURIComponent(qrData);
    // qrcodejs는 DOM 컨테이너를 받는다. toCanvas API와 혼용하지 않는다.
    setTimeout(() => {
      const host = document.getElementById('ticket-qr-canvas');
      if (host && host.dataset.reservation === qrData) Utils.generateQR('ticket-qr-canvas', qrData);
    }, 150);

    return `
${BookingState.testBanner()}
<div class="min-h-screen bg-gradient-to-br from-navy-900 via-ocean-700 to-navy-800 flex items-center justify-center p-4">
  <div class="w-full max-w-sm">

    <!-- 상단 로고 -->
    <div class="text-center mb-6">
      <div class="text-white text-2xl font-black tracking-tight">🌊 아쿠아모빌리티코리아</div>
      <div class="text-white/60 text-sm mt-1">수륙양용 투어 탑승권</div>
    </div>

    <!-- 탑승권 카드 -->
    <div class="bg-white rounded-3xl shadow-2xl overflow-hidden">

      <!-- 상태 헤더 -->
      <div class="${st.color} px-6 py-4 text-white text-center">
        <div class="text-3xl mb-1">${st.icon}</div>
        <div class="text-xl font-black">${Utils.escHtml(st.label)}</div>
        <div class="text-white/80 text-xs mt-1">${Utils.escHtml(r.reservationNo)}</div>
      </div>

      <!-- QR 코드 영역 -->
      <div class="flex justify-center items-center py-6 bg-gray-50 border-b-2 border-dashed border-gray-200">
        ${!canIssue
          ? `<div class="text-center text-gray-400"><div class="text-5xl mb-2">🚫</div><div class="text-sm">현재 상태에서는 탑승권을 사용할 수 없습니다</div></div>`
          : `<div class="flex flex-col items-center">
               <div id="ticket-qr-canvas" data-reservation="${qrData}" style="padding:16px;background:white" class="rounded-xl shadow"></div>
               <div class="text-xs text-gray-400 mt-2">매표소에서 스캔</div>
             </div>`
        }
      </div>

      <!-- 예약 정보 -->
      <div class="px-6 py-4 space-y-3">
        <div class="flex justify-between items-center py-2 border-b border-gray-100">
          <span class="text-gray-500 text-sm">지역</span>
          <span class="font-bold text-navy-800">${Utils.escHtml(r.regionName || r.regionId)}</span>
        </div>
        <div class="flex justify-between items-center py-2 border-b border-gray-100">
          <span class="text-gray-500 text-sm">탑승일</span>
          <span class="font-bold text-navy-800">${Utils.escHtml(r.date)}</span>
        </div>
        <div class="flex justify-between items-center py-2 border-b border-gray-100">
          <span class="text-gray-500 text-sm">회차</span>
          <span class="font-bold text-navy-800">${Utils.escHtml(r.scheduleLabel || ((r.scheduleTime || r.time) ? (r.scheduleTime || r.time) + ' 출발' : '회차 시간 확인 필요'))}</span>
        </div>
        <div class="flex justify-between items-center py-2 border-b border-gray-100">
          <span class="text-gray-500 text-sm">예약자</span>
          <span class="font-bold text-navy-800">${Utils.escHtml(r.name)}</span>
        </div>
        <div class="flex justify-between items-center py-2 border-b border-gray-100">
          <span class="text-gray-500 text-sm">인원</span>
          <span class="font-bold text-navy-800">${r.pax}명</span>
        </div>
        <div class="flex justify-between items-center py-2 border-b border-gray-100">
          <span class="text-gray-500 text-sm">탑승인원</span>
          <span class="font-bold text-navy-800">${
            (() => {
              const pd = r.paxDetail || [];
              if (pd.length > 0) return pd.map(p=>{
                const l=Utils.fareLabel(p.type);
                return l+' '+p.count+'명';
              }).join(' / ');
              return (r.pax||1)+'명';
            })()
          }</span>
        </div>
        <div class="flex justify-between items-center py-2">
          <span class="text-gray-500 text-sm">결제금액</span>
          <span class="font-bold text-ocean-600">${(() => {
            const isTestRes = /^\[테스트\]/.test(String(r.name || ''));
            if (isTestRes && Number(r.totalPrice || 0) === 0 && Number(r.originalPrice || 0) > 0) {
              return '₩' + Math.max(0, Number(r.originalPrice) - Number(r.groupDiscountAmount || 0) - Number(r.specialDiscountAmount || 0)).toLocaleString() + ' <small style="font-weight:400;color:#6b7280">(테스트 · 미청구)</small>';
            }
            return '₩' + Number(r.totalPrice || 0).toLocaleString();
          })()}</span>
        </div>
      </div>

      <!-- 탑승자 명단 -->
      ${r.passengers && r.passengers.length > 0 ? `
      <div class="mx-4 mb-0 border-t border-dashed border-gray-200 pt-3 pb-1">
        <div class="text-xs font-bold text-gray-500 mb-2 flex items-center gap-1">
          <i class="fas fa-users text-blue-400"></i> 탑승자 명단
        </div>
        <div class="space-y-1.5">
          ${r.passengers.map((p,i) => `
            <div class="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
              <div class="flex items-center gap-2">
                <span class="w-5 h-5 bg-blue-500 text-white text-xs rounded-full flex items-center justify-center font-bold">${i+1}</span>
                <span class="font-semibold text-sm text-navy-800">${Utils.escHtml(p.name||'미입력')}</span>
              </div>
              <div class="text-right text-xs text-gray-400">
                <div>${Utils.escHtml(p.birth||'')} ${p.gender==='M'?'남성':p.gender==='F'?'여성':''}</div>
                <div>${p.nationality&&p.nationality!=='KR'?'('+Utils.escHtml(p.nationality)+')':''}</div>
              </div>
            </div>`).join('')}
        </div>
      </div>` : ''}

      <!-- 특이사항 배너 -->
      ${r.notes ? `
      <div class="mx-4 mb-3 bg-red-50 border-2 border-red-300 rounded-xl p-3 flex items-start gap-3">
        <div class="text-xl flex-shrink-0">⚠️</div>
        <div>
          <div class="font-bold text-red-700 text-xs mb-0.5">현장 직원 확인 필요 — 특이사항</div>
          <div class="text-red-600 text-sm font-semibold">${Utils.escHtml(r.notes)}</div>
        </div>
      </div>` : ''}

      <!-- 안내사항 -->
      ${canIssue ? `
      <div class="mx-4 mb-4 bg-blue-50 rounded-xl p-3 text-xs text-blue-700 space-y-1">
        <div class="font-bold mb-1">📌 탑승 안내</div>
        <div>• 탑승 30분 전까지 매표소에서 QR 제시</div>
        <div>• 손목밴드 착용 후 탑승구로 이동</div>
        <div>• 구명조끼는 탑승 후 착용 안내 드립니다</div>
      </div>` : ''}

      <!-- 하단 버튼 -->
      <div class="px-4 pb-4 flex gap-2">
        <button onclick="Router.go('${adminContext ? adminReturn : '/reservation/check'}')"
          class="flex-1 border border-gray-300 text-gray-600 py-3 rounded-xl text-sm font-medium hover:bg-gray-50">
          ${adminContext ? '← 예약 상세로' : '← 예약 조회로'}
        </button>
        ${adminContext && canIssue ? `<button onclick="Router.go('${printRoute}')"
          class="flex-1 bg-navy-800 text-white py-3 rounded-xl text-sm font-bold hover:bg-navy-700">
          팔찌 발권·출력
        </button>` : ''}
      </div>
    </div>

    <!-- 고객센터 -->
    <div class="text-center mt-4 text-white/60 text-xs">
      ${(r.contactName && r.contactPhone) ? `예약문의: ${Utils.escHtml(r.contactName)} ☎ ${Utils.escHtml(r.contactPhone)}<br>` : ''}문의: aquamobility.co.kr | 예약번호: ${Utils.escHtml(r.reservationNo)}
    </div>
  </div>
</div>

<style>
  @media print {
    nav, button, .no-print { display: none !important; }
    body { background: white !important; }
    .bg-gradient-to-br { background: white !important; }
  }
</style>`;
  },

  _error: (msg) => `
<div class="min-h-screen bg-gradient-to-br from-navy-900 to-ocean-700 flex items-center justify-center p-4">
  <div class="bg-white rounded-3xl shadow-xl p-8 max-w-sm w-full text-center">
    <div class="text-5xl mb-4">😕</div>
    <h2 class="text-xl font-black text-navy-800 mb-2">탑승권을 찾을 수 없습니다</h2>
    <p class="text-gray-500 text-sm mb-6">${msg}</p>
    <a href="/" class="block bg-navy-800 text-white py-3 rounded-xl font-bold text-sm hover:bg-navy-700">
      홈으로 이동
    </a>
  </div>
</div>`,
};
