// NODE_PATH pointing to jsdom: node tests/booking-session.check.cjs
const {JSDOM} = require('jsdom');
const {readFileSync} = require('node:fs');
const assert = require('node:assert/strict');
const errors = [];
const region = {id:'buyeo',name:'시험 지역',status:'open',company:{},fares:[{id:'adult',type:'adult',label:'성인',price:10000,status:'active'}]};
const slot = {id:'s1',time:'10:00',status:'active',available:5,onlineAvailable:5,onlineCapacity:5};
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
let w, posts = 0, uncertain = false, ticket;
function boot(path,previous={}) {
  w?.close();
  w = new JSDOM('<div id="app"></div><div id="toast-container"></div>', {
    url:'https://example.test'+path,runScripts:'dangerously',pretendToBeVisual:true,
  }).window;
  Object.entries(previous.storage || {}).forEach(([k,v])=>w.sessionStorage.setItem(k,v));
  if(previous.state) w.history.replaceState(previous.state,'');
  w.scrollTo=()=>{};
  w.addEventListener('error',e=>errors.push(e.message));
  const script = path => {const s=w.document.createElement('script');s.textContent=readFileSync('public/static/'+path,'utf8');w.document.head.append(s);};
  for(const m of ['core','customer','payment','admin','field','stats','seo','wristband-layout','wristband-engine','wristband-desk','ticket'])script('modules/'+m+'.js');
  w.fetch=async()=>({json:async()=>({success:true,isGroupDiscount:false})});
  w.API.get=async url=>({success:true,data:url==='/api/regions'?[region]:url.includes('/regions/')?region:url.includes('/schedules/')?[slot]:url.includes('/settings/terms')?{refundPolicy:'시험 약관'}:[]});
  w.API.post=async(url,body)=>{
    if(url==='/api/reservations') {
      posts++;
      ticket={...body,regionName:'시험 지역',reservationNo:'BOOK-1',status:'confirmed'};
      return uncertain ? {success:false,uncertain:true} : {success:true,cancellationToken:'test-token',data:ticket};
    }
    if(url==='/api/reservations/lookup')return {success:body.token==='test-token',data:ticket};
    return {success:false};
  };
  w.Navbar.render=w.Footer.render=()=>'';w.Navbar.init=w.PopupManager.show=()=>{};
  w.Utils.toast=m=>{w.lastToast=m;};w.Utils.loading=()=>{};
  script('app.js');
}
function reload() {
  w.dispatchEvent(new w.PageTransitionEvent('pagehide'));
  boot(w.location.pathname,{storage:{...w.sessionStorage},state:w.history.state});
}
const el = s=>w.document.querySelector(s);
const wait = async f=>{for(let n=0;n<200;n++){if(f())return;await pause(10);}throw Error('Timeout '+f+' '+w.location.pathname+' '+w.lastToast);};
const ready=()=>el('#booking-editor')?.saveBookingDraft && !w.CustomerPages._state.restoring;
function enter(s,value) {
  const node=el(s);assert.ok(node,s);node.value=value;node.dispatchEvent(new w.Event('input',{bubbles:true}));
}
async function fill() {
  el('.cal-day.today').click();await wait(()=>el('[data-schedule-id="s1"]'));el('[data-schedule-id="s1"]').click();
  el('#fare-adult button:last-child').click();await wait(()=>el('.pax-name'));
  enter('#inp-name','예약자 시험');enter('#inp-phone','01011112222');
  enter('.pax-name','시험 탑승자');enter('.pax-birth','2000-01-02');
  for(const id of ['agree1','agree2','agree3','agree4'])el('#'+id).click();
  await wait(()=>!w.CustomerPages._state.quotePending);
}
(async()=>{
  boot('/reservation/buyeo');await wait(ready);
  enter('#inp-name','첫 입력');reload();await wait(ready);
  assert.equal(el('#inp-name').value,'첫 입력');assert.equal(w.CustomerPages._state.date,'');
  await fill();
  w.Router.go('/inquiry');await wait(()=>!el('#booking-editor'));w.history.back();await wait(ready);
  assert.equal(el('.pax-name').value,'시험 탑승자');assert.equal(w.CustomerPages._state.scheduleId,'s1');
  reload();await wait(ready);assert.equal(el('.pax-birth').value,'2000-01-02');assert.ok(el('#agree4').checked);
  w.CustomerPages.goPayment('buyeo');await wait(()=>el('button[onclick*="editReservation"]'));
  reload();await wait(()=>el('button[onclick*="editReservation"]'));assert.ok(w.document.body.textContent.includes('예약자 시험'));
  await w.PaymentModule.completePayment('buyeo');await wait(()=>el('#ticket-qr-canvas'));
  assert.equal(posts,1);
  const persisted=w.sessionStorage.getItem('amk.booking.v2');assert.ok(!persisted.includes('2000-01-02')&&!persisted.includes('01011112222'));
  assert.equal(w.sessionStorage.getItem('amk.cancel.BOOK-1'),'test-token');
  w.history.back();await wait(()=>w.location.pathname==='/payment' && el('#ticket-qr-canvas'));assert.ok(!el('button[onclick*="processPayment"]'));
  reload();await wait(()=>el('#ticket-qr-canvas'));assert.equal(posts,1);
  el('button[onclick*="restartBooking"]').click();await wait(ready);
  assert.equal(el('#inp-name').value,'');assert.equal(w.CustomerPages._state.scheduleId,'');
  await fill();w.CustomerPages.goPayment('buyeo');await wait(()=>el('button[onclick*="editReservation"]'));
  uncertain=true;await w.PaymentModule.completePayment('buyeo');await wait(()=>w.document.body.textContent.includes('접수 결과 확인'));
  reload();await wait(()=>w.document.body.textContent.includes('접수 결과 확인'));
  await w.PaymentModule.completePayment('buyeo');assert.equal(posts,2);
  // 지역 선택 화면 이어쓰기: 작성 중이면 표시, 누르면 입력값 복원, 새 예약 시작이면 빈 양식
  w.CustomerPages.restartBooking&&0;
  boot('/reservation/buyeo');await wait(ready);await fill();
  w.Router.go('/reservation');await wait(()=>w.document.body.textContent.includes('수륙양용투어 예약'));
  await wait(()=>el('#resume-booking'));assert.ok(el('#resume-booking button[onclick*="resumeBooking"]'));
  el('#resume-booking button[onclick*="resumeBooking"]').click();await wait(ready);
  assert.equal(el('#inp-name').value,'예약자 시험');assert.equal(el('.pax-name').value,'시험 탑승자');
  const fresh=w.sessionStorage.getItem('amk.booking.v2');
  boot('/reservation');await wait(()=>w.document.body.textContent.includes('수륙양용투어 예약'));
  assert.ok(!el('#resume-booking'),'다른 탭(새 sessionStorage)에는 이어쓰기가 나타나면 안 됨');
  assert.deepEqual(errors,[]);
  console.log('PASS partial input, real browser-history API, reload before and after checkout, post-success privacy, deliberate fresh start, uncertain response replay prevention');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>w?.close());
