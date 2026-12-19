// One disclosure for the reservation, payment, admin and structured FAQ pages.
const rates = [0, 40, 60, 80, 90];
const summary = '탑승 4일 전까지 90% · 3일 전 80% · 2일 전 60% · 1일 전 40% · 당일 일반 취소·환불 불가';
const exceptions = '운영사 운휴·기상 악화에 따른 운행 취소는 전액 환불합니다. 법정 청약철회가 인정되면 수수료 없이 전액 환불하며, 관계 법령과 적용 운송·운항약관이 우선합니다.';
const instructions = '예약한 탭의 예약 확인/취소 메뉴에서 탑승 전날 23:59까지 직접 취소할 수 있습니다(한국시간). 다른 기기, 발권 후, 운휴·청약철회 등 예외는 해당 운영사에 문의해 주세요.';
const terms = [
  '온라인 예약 취소 및 환불',
  '고객 사정으로 전체 예약을 취소할 때, 한국시간으로 접수한 날짜와 탑승일을 비교합니다. 출발 시각 기준 24시간 단위가 아닙니다.',
  ['탑승 4일 전까지','탑승 3일 전','탑승 2일 전','탑승 1일 전'].map((label,i) =>
    label+' : '+rates[4-i]+'% 환불 (수수료 '+(100-rates[4-i])+'%)').join('\n')+'\n탑승 당일 및 미탑승 : 일반 취소·환불 불가',
  '할인 후 실제 결제금액에 해당 구간의 수수료 한 번만 적용합니다. 수수료의 원 미만은 버립니다. 미결제·무료·시험 예약은 공제하지 않습니다.',
  exceptions, instructions,
  '예약 취소와 환불 지급은 별도 절차입니다. 지역 운영사가 결제 내역과 예외 여부를 확인합니다. 종전 예약은 예약 당시 조건을 따르며, 현장 구입은 해당 매표소에 문의해 주세요.'
].join('\n\n');
export const refundPolicy = {
  version:'AMK-KST-'+rates.slice().reverse().join('-')+'-v1',
  summary, exceptions, instructions, terms,
  faq:summary+'. 할인 후 결제액에서 수수료를 한 번만 공제합니다. '+exceptions+' '+instructions
};
