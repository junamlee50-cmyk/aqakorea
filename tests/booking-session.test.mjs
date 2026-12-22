import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const core = readFileSync('public/static/modules/core.js','utf8');
function tab() {
  const storage = new Map(), history = {state:{},replaceState(next){this.state=next;}};
  let now = 100;
  const context = vm.createContext({
    window:{addEventListener(){}},history,URLSearchParams,
    Date:class extends Date {static now(){return now;}},
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    document:{addEventListener(){}}, setTimeout:()=>1,clearTimeout(){},
  });
  vm.runInContext(core,context);
  return {session:vm.runInContext('BookingSession',context),history,storage,advance:ms=>{now+=ms;}};
}
test('작성 중인 개인정보는 비활성 30분 뒤 삭제하고 만료된 폼에서는 다시 저장하지 않는다',()=>{
  const {session,advance,storage} = tab();
  const row=session.create('buyeo');
  session.update(row.id,'edit',{draft:{fields:[['phone','sample-private-data']]}});
  assert.match(storage.get('amk.booking.v2'),/sample-private-data/);
  advance(30*60*1000+1);
  assert.equal(session.record(row.id),undefined);
  assert.equal(session.update(row.id,'checkout',{cart:{}}),undefined);
  assert.equal(storage.size,0);
});
test('이전 브라우저 항목은 현재 작성 중인 다른 예약으로 바뀌지 않는다',()=>{
  const {session,history,storage} = tab();
  const r1=session.create('buyeo');session.update(r1.id,'checkout',{cart:{name:'old-person'}});
  session.update(r1.id,'complete',{reservationNo:'SERVER-1'});
  const r2=session.create('tongyeong');session.update(r2.id,'edit',{draft:{fields:[]}});
  history.state={amkBooking:r1.id};
  assert.equal(session.resolve().reservationNo,'SERVER-1');
  assert.doesNotMatch(storage.get('amk.booking.v2'),/old-person/);
  assert.equal(session.receipts()[0].regionId,'buyeo');
  history.state={amkBooking:r2.id};
  assert.equal(session.resolve().regionId,'tongyeong');
});
