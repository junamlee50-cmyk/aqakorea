import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function setup() {
  const data=new Map(), elements={},calls=[];
  const storage={get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const ctx=vm.createContext({console,URLSearchParams,sessionStorage:storage,
    localStorage:{getItem:()=>null},location:{search:''},history:{state:{}},clearTimeout(){},setTimeout:()=>0,
    document:{getElementById:k=>elements[k] || null},addEventListener(){}});
  ctx.window=ctx;
  for(const file of ['core','customer','ticket']) vm.runInContext(readFileSync('public/static/modules/'+file+'.js','utf8'),ctx);
  elements['booking-result']={innerHTML:''};
  elements['chk-alt-phone']={value:'010-0000-1234'};
  elements['chk-resId']={value:'TEST-ONE'};
  elements['chk-phone']={value:'010-0000-1234'};
  ctx.calls=calls;
  const run=s=>vm.runInContext(s,ctx);
  run(`Navbar.render=Footer.render=()=>''; CustomerPages.lookupRideDate=()=> '2099-01-03';
    window.row={reservationNo:'TEST-ONE',date:'2099-01-03',status:'confirmed',phone:'010-****-1234',name:'가상'};
    API.post=async(url,body)=>{ calls.push({url,body});return {success:true,data:Array.isArray(body.receipts)?[row]:row}; };
    API.get=async()=>{throw Error('unverified GET');};`);
  return {ctx,storage,elements,calls,run};
}
test('이전 탭 접수키로 휴대폰·탑승일 조회하고 서버 응답만 표시',async()=>{
  const f=setup();f.storage.setItem('amk.cancel.TEST-ONE','a'.repeat(64));
  await f.run("CustomerPages.checkBooking('alt')");
  assert.deepEqual(JSON.parse(JSON.stringify(f.calls[0])),{url:'/api/reservations/lookup',body:{
    receipts:[{reservationNo:'TEST-ONE',token:'a'.repeat(64)}],phone:'01000001234',date:'2099-01-03'}});
  assert.match(f.elements['booking-result'].innerHTML,/TEST-ONE/);
  assert.match(f.elements['booking-result'].innerHTML,/예약 확정/);
});
test('새 탭에는 안내를 표시하고 공유 QR은 전화번호 입력을 요구',async()=>{
  const f=setup();
  await f.run("CustomerPages.checkBooking('alt')");
  assert.match(f.elements['booking-result'].innerHTML,/이 탭에 저장된 예약 접수 기록이 없습니다/);
  const html=await f.run("TicketPage.show('TEST-ONE')");
  assert.match(html,/예약번호 \+ 휴대폰번호/);assert.doesNotMatch(html,/ticket-qr-canvas/);
  assert.equal(f.calls.length,0);
});
test('번호+전화번호는 서버에서 확인하고 서버 장애를 조회 불일치로 오인하지 않는다',async()=>{
  const f=setup();
  await f.run("CustomerPages.checkBooking('primary')");
  assert.equal(f.calls[0].body.phone,'01000001234');assert.equal(f.calls[0].body.reservationNo,'TEST-ONE');
  f.run('API.post=async()=>({success:false,error:"service unavailable"})');
  await f.run("CustomerPages.checkBooking('primary')");
  assert.match(f.elements['booking-result'].innerHTML,/서버에서 예약 조회 결과를 확인할 수 없습니다/);
});
