import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
function setup() {
  const elements = {};
  const listeners = {};
  const ctx = vm.createContext({ console, URLSearchParams, setTimeout: () => 0, clearTimeout() {},
    localStorage: {getItem: () => null}, location:{pathname:'/',search:''},
    document: {getElementById: id => elements[id] || null, querySelector: () => null, querySelectorAll: () => []},
    history: {pushState(){}}, navigator: {},
  });
  ctx.window = ctx; ctx.addEventListener = (name, fn) => { listeners[name] = fn; };
  ctx.location.origin = 'http://localhost';
  for (const name of ['core','customer','payment','ticket']) vm.runInContext(readFileSync(`public/static/modules/${name}.js`,'utf8'),ctx);
  const run = s => vm.runInContext(s, ctx);
  run(`Utils.toast = (...args) => window.message = args[0]; Utils.loading = () => {}; Navbar.render = Footer.render = () => ''; Router.go = path => window.destination = path;`);
  return {ctx, run, elements, listeners};
}
const region = {id:'buyeo',name:'부여',status:'open', fares:[], company:{}, course:[]};
test('home/hub reflect API states and omit unverified metrics', async () => {
  for (const status of ['open','preparing','closed','suspended','unexpected']) {
    const {run,ctx} = setup(); ctx.region = {...region,status};
    run(`API.get = async () => ({success:true,data:[region]});`);
    const home = await run('CustomerPages.home()');
    assert.match(home, new RegExp(run('BookingState.label(region)')));
    assert.doesNotMatch(home,/4531|4,531|4\.9|부여 예약 가능|25,000원|09:30 \/ 11:30/);
    const hub = await run('CustomerPages.reservationHub()');
    assert.equal(hub.includes("Router.go('/reservation/buyeo')"), status === 'open');
    if(status !== 'open') assert.doesNotMatch(await run(`CustomerPages.regionPage('buyeo')`), /id="schedule-list"/);
  }
});
test('API failures show unavailable state without claiming reservations open', async () => {
  const {run} = setup(); run('API.get = async () => ({success:false});');
  assert.match(await run('CustomerPages.home()'),/운영 상태를 확인할 수 없습니다/);
  assert.match(await run('CustomerPages.reservationHub()'),/운영 상태를 확인할 수 없습니다/);
});
test('availability uses server seats, closes missing/suspended rows and respects date ranges', async () => {
  const {run,ctx} = setup(); ctx.region = region;
  run(`API.get = async p => p.includes('/regions/') ? {success:true,data:region} : p.includes('/schedules/') ? {success:true,data:[{id:'s1',time:'09:00',status:'active'},{id:'s2',time:'10:00',status:'active'},{id:'s3',time:'11:00',status:'active',startDate:'2026-12-01'}]} : {success:true,data:[]};`);
  const html = await run(`CustomerPages.regionPage('buyeo')`);
  assert.match(html,/날짜 선택 후 확인/);
  run(`API.get=async()=>({success:true,data:[{id:'s1',available:5,status:'active',onlineBooked:2}]});`);
  let seats = await run(`window._getAvailableSchedules('2026-11-03')`);
  assert.equal(seats.length,2); assert.equal(seats[0].available,5); assert.equal(seats[1].available,0);
  run(`API.get=async()=>({success:true,data:[{id:'s1',available:5,status:'suspended'}]});`);
  seats=await run(`window._getAvailableSchedules('2026-11-03')`); assert.equal(seats[0].available,0);
  run('API.get = async () => ({success:false});');
  assert.equal((await run(`window._getAvailableSchedules('2026-11-03')`)).length,0);
});
test('fare counters still work independently of ticket status', () => {
  const {run} = setup(); run(`CustomerPages._state.fares={adult:{count:0}}; CustomerPages.updateSummary=CustomerPages.renderPassengersForm=()=>{}; CustomerPages.changeFare('adult',1);`);
  assert.equal(run('CustomerPages._state.fares.adult.count'),1);
});
test('QR is limited to confirmed states, including completion fresh server lookup', async () => {
  for(const status of ['confirmed','payment_done','checkedin','payment_pending','cancelled','refunded','noshow','boarded','unknown']) {
    const {run,ctx} = setup(); ctx.ticket = {reservationNo:'RES-TEST',status};
    ctx.sessionStorage={getItem:()=> 'a'.repeat(64)};
    run('API.post=async()=>({success:true,data:ticket});');
    const html=await run(`TicketPage.show('RES-TEST')`);
    assert.equal(html.includes('id="ticket-qr-canvas"'),['confirmed','payment_done','checkedin'].includes(status));
    run(`Store.set('lastReservation', {reservationId:'RES-TEST',status:'confirmed'});`);
    assert.equal(await run('PaymentModule.complete()'), html);
    assert.match(html,/Router.go\('\/reservation\/check'\)/);
  }
});
test('lookup does not invent bookings or trust local data after server failure', async () => {
  const {run,ctx,elements} = setup();
  elements['booking-result']={innerHTML:''}; elements['chk-resId']={value:'RES-2025-052668'}; elements['chk-phone']={value:'01012345678'};
  ctx.localStorage.getItem = () => JSON.stringify([{id:'RES-2025-052668',phone:'01012345678',status:'confirmed'}]);
  run('API.post=async()=>({success:false,code:"LOOKUP_MISMATCH"});');
  await run('CustomerPages.checkBooking()'); assert.match(elements['booking-result'].innerHTML,/예약 정보를 찾을 수 없습니다/);
  await run(`CustomerPages._autoCheckBooking('RES-2025-052668')`); assert.doesNotMatch(elements['booking-result'].innerHTML,/canvas|예약 확정/);
});
test('phone suffix collision rejected; full phone match accepted', async () => {
  const {run,ctx,elements} = setup();
  elements['booking-result']={innerHTML:''}; elements['chk-resId']={value:'RES-TEST'}; elements['chk-phone']={value:'01099995678'};
  ctx.ticket = {reservationNo:'RES-TEST', phone:'01012345678',status:'confirmed'};
  run('API.post=async(path,b)=>b.reservationNo===ticket.reservationNo && b.phone===ticket.phone ? {success:true,data:ticket} : {success:false,code:"LOOKUP_MISMATCH"};');
  await run('CustomerPages.checkBooking()'); assert.match(elements['booking-result'].innerHTML,/예약 정보를 찾을 수 없습니다/);
  elements['chk-phone'].value='01012345678'; await run('CustomerPages.checkBooking()'); assert.match(elements['booking-result'].innerHTML,/예약 확정/);
});
test('explicit test payment permits full booking flow but cannot run as real payment', () => {
  const {run,ctx} = setup(); run(`Utils.modal = html => window.modalHtml=html; PaymentModule.showMockPG({}, {pax:1,total:1000}, 'buyeo');`);
  assert.match(ctx.modalHtml,/PaymentModule.completePayment/); assert.match(ctx.modalHtml,/실제 금액은 청구되지 않습니다/);
  run(`BookingState.testMode=false; window.modalHtml=''; PaymentModule.showMockPG({}, {pax:1,total:1000}, 'buyeo');`);
  assert.equal(ctx.modalHtml,''); assert.match(ctx.message,/실제 결제 연동/);
});
test('submission rechecks seats, handles failure, and prevents double submit', async () => {
  for(const mode of ['closed','missing','insufficient','error','success']) {
    const {run,ctx} = setup(); ctx.mode=mode; ctx.calls=0;
    run(`Store.set('cart',{regionId:'buyeo',date:'2026-11-03',scheduleId:'s1',pax:2,total:1000});
    API.get=async p=>p.includes('/regions/')?{success:true,data:{status:mode==='closed'?'closed':'open'}}:{success:mode!=='missing',data:[{id:'s1',status:'active',available:mode==='insufficient'?1:3}]};
    API.post=async(p,body)=>{window.submitted=body; calls++; return mode==='error'?{success:false}:{success:true,data:{reservationId:'RES-TEST',status:'payment_pending'}}};`);
    await Promise.all([run(`PaymentModule.completePayment('buyeo')`),run(`PaymentModule.completePayment('buyeo')`)]);
    assert.equal(ctx.calls,['success','error'].includes(mode)?1:0);
    assert.equal(ctx.destination,mode==='success'?'/payment/complete':undefined);
    assert.equal(run('PaymentModule._submitting'),false);
    if(ctx.calls){assert.equal(ctx.submitted.isTest,true);assert.equal(ctx.submitted.paymentMethod,'test');assert.match(ctx.submitted.name,/^\[테스트\]/);}
  }
});

test('관리자 QR 화면은 해당 예약 상세로 복귀하고 팔찌 전용 화면으로 이동', async()=>{
  const {ctx,run}=setup();ctx.location.search='?from=admin';
  run("Store.set('adminUser',{role:'regional'}); API.get=async()=>({success:true,data:{reservationNo:'BYO-001',status:'confirmed',paymentStatus:'paid'}});");
  const html=await run("TicketPage.show('BYO-001')");
  assert.match(html,/\/admin\/reservations\?detail=BYO-001/);assert.match(html,/\/field\/issuance\?reservation=BYO-001/);
  assert.doesNotMatch(html,/window\.print|<canvas/);assert.match(html,/<div id="ticket-qr-canvas"/);
});
test('고객 링크는 프린터 출력 기능을 노출하지 않고 미결제를 확정으로 안내하지 않음',async()=>{
  const {ctx,run}=setup();ctx.location.search='?from=admin';
  ctx.sessionStorage={getItem:()=> 'a'.repeat(64)};
  run("API.post=async()=>({success:true,data:{reservationNo:'BYO-001',status:'confirmed',paymentStatus:'pending'}});");
  const html=await run("TicketPage.show('BYO-001')");
  assert.match(html,/예약접수 · 결제 대기/);assert.doesNotMatch(html,/window\.print|팔찌 발권·출력|\/admin\/reservations/);
});

test('공유 탑승권에는 취소 권한 없음, 실패는 성공으로 표시하지 않고 서버 취소 후에만 좌석 취소 표시',async()=>{
  const {run,ctx,elements}=setup();
  const storage=new Map(),fields={};
  ctx.sessionStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  ctx.booking={id:'AMK-1',date:'2099-12-31',status:'confirmed'};
  ctx.btn={dataset:{no:'AMK-1'},isConnected:true};
  ctx.dialog={querySelector:k=>fields[k]??={}, remove(){}};
  ctx.quote={date:'2026-12-12',paid:true,version:"manual-review",amount:29000,rate:null,fee:null,refund:null,manualReview:true};
  elements['booking-result']={innerHTML:'기존 예약'};
  assert.doesNotMatch(run('CustomerPages.cancelActions(booking)'),/cancelBooking/);
  run(`Refund.remember(booking.id,'example');Utils.modal=html=>{window.shown=html;return dialog};
       API.post=async(p,b)=>b.action==='quote'?{success:true,data:{revision:'v1',refund:quote}}:
        window.ok?{success:true,data:{status:'cancelled',refund:quote}}:{success:false,error:'다시 조회'}`);
  assert.match(run('CustomerPages.cancelActions(booking)'),/cancelBooking/);
  await run('CustomerPages.cancelBooking(btn)');
  assert.match(ctx.shown,/환불액을 안내/);
  await fields['[data-confirm]'].onclick();
  assert.equal(elements['booking-result'].innerHTML,'기존 예약');
  assert.match(fields['[data-error]'].textContent,/다시 조회/);
  ctx.ok=true;
  delete fields['[data-confirm]'];
  await run('CustomerPages.cancelBooking(btn)');
  await fields['[data-confirm]'].onclick();
  assert.match(elements['booking-result'].innerHTML,/운영사 확인 대기/);
  assert.equal(storage.size,0);
});
