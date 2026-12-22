import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture() {
  const input = {value:'', setAttribute(key,value){this[key]=value;}, focus(){this.focused=true;}};
  const picker = {value:''}, error = {hidden:true};
  const elements = {'chk-alt-date':input, 'chk-alt-date-picker':picker,'chk-alt-date-error':error,
    'chk-alt-phone':{value:'01000000000'}, 'booking-result':{innerHTML:''}};
  const calls = [];
  const context = {window:{}, document:{getElementById:key=>elements[key]},
    API:{post:async (...args)=>{calls.push(args);return {success:true,data:[]};}}};
  vm.runInNewContext(readFileSync(new URL('../public/static/modules/customer.js',import.meta.url),'utf8'),context);
  return {pages:context.window.CustomerPages,input,picker,error,calls};
}

test('탑승일은 여덟 자리 입력과 ISO 붙여넣기를 같은 날짜로 해석한다', () => {
  const {pages} = fixture();
  for (const [raw, day] of [
    ['20261222','2026-12-22'], [' 2026-12-22 ','2026-12-22'],
    ['20000229','2000-02-29'], ['20240229','2024-02-29'], ['', '']
  ]) assert.equal(pages.normalizeLookupDate(raw), day);
  for (const raw of ['202612-02-02','20261-02-02','0000-01-01','19000229','20260229',
    '2026-02-30','2026-13-01','2026-00-01','20260431','2026122','2026-1-1','2026-01-01T00:00:00Z']) {
    assert.equal(pages.normalizeLookupDate(raw), null, raw);
  }
});

test('직접 입력·달력 선택·지우기를 동기화하고 잘못된 날짜로는 조회하지 않는다', async () => {
  const {pages,input,picker,error,calls} = fixture();
  for (const digit of '20261222') {
    input.value += digit;
    pages.lookupRideDate('edit');
  }
  assert.equal(input.value,'2026-12-22');
  assert.equal(picker.value,input.value);
  picker.value = '2027-01-02';
  assert.equal(pages.lookupRideDate('pick'),'2027-01-02');
  assert.equal(input.value,picker.value);
  input.value = '20260229';
  await pages.checkBooking('alt');
  assert.equal(error.hidden,false);
  assert.equal(input['aria-invalid'],'true');
  assert.equal(input.focused,true);
  assert.equal(calls.length,0);
  input.value = '';
  assert.equal(pages.lookupRideDate('edit'),'');
  assert.equal(picker.value,'');
  assert.equal(input['aria-invalid'],'false');
  assert.equal(error.hidden,true);
});

test('휴대전화 조회 요청에는 정규화된 탑승일을 보내고 공란이면 날짜 필터를 비운다', async () => {
  const {pages,input,calls} = fixture();
  pages._tabReceipts = () => [{reservationNo:'TEST-LOOKUP-1',token:'test-receipt'}];
  for (const [raw, expected] of [['20261222','2026-12-22'], ['2026-12-23','2026-12-23'], ['', '']]) {
    input.value = raw;
    await pages.checkBooking('alt');
    assert.equal(calls.at(-1)[0],'/api/reservations/lookup');
    assert.equal(calls.at(-1)[1].date,expected);
  }
});
