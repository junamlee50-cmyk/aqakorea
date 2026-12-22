const fs=require('node:fs'), assert=require('node:assert/strict');
// Optional DOM check (Node 24, jsdom available on NODE_PATH): node tests/booking-edit.check.cjs
const {JSDOM}=require('jsdom');
const w=new JSDOM('<div id="app"></div>',{url:'https://example.test/reservation/buyeo',pretendToBeVisual:true,runScripts:'dangerously'}).window;
const errors=[];w.addEventListener('error',e=>errors.push(e.message));
w.Date=class extends Date{constructor(...a){super(...(a.length?a:['2026-12-15T00:05:00Z']))}};
const d=w.document,el=id=>d.getElementById(id),$$=sel=>[...d.querySelectorAll(sel)],$=s=>d.querySelector(s);
w.scrollTo=()=>{};
const tick=(delay=0)=>new Promise(resolve=>setTimeout(resolve,delay));
const wait=async f=>{for(let i=0;i<100;i++){if(f())return;await tick(10)}throw Error('Timeout: '+f+' '+errors+' '+w.toast)};
const js=key=>fs.readFileSync('public/static/modules/'+key+'.js','utf8');
for(const m of ['core','customer','payment','admin','field','stats','seo','wristband-layout','wristband-engine','wristband-desk','ticket']){const s=d.createElement('script');s.textContent=js(m);d.head.append(s)}
const C=w.CustomerPages, S=w.Store, R=w.Router;
let available=12,posts=0,booking;
const region={id:'buyeo',name:'부여',status:'open',company:{name:'시험'},course:[],fares:['adult','youth','child','senior','local'].map((type,i)=>({id:'b'+(i+1),label:['성인','청소년','어린이','경로','지역민'][i],type,status:'active',price:[30000,25000,20000,25000,20000][i]}))};
const sds=[{id:'sd-military',name:'군인',target_type:'self'},{id:'sd-police',name:'경찰·소방',target_type:'family'}].map(x=>({...x,is_active:1,discount_type:'rate',discount_value:10}));
w.fetch=async url=>({json:async()=>({success:true,isGroupDiscount:false})});
w.API.get=async url=>({success:true,data:url==='/api/settings/terms'?{refundPolicy:'서버에 게시한 시험 약관'}:url==='/api/regions'?[region]:url.includes('/regions/')?region:url.includes('/schedules/')?[{id:'s',time:'15:00',onlineCapacity:12,available,onlineAvailable:available,status:'active'}]:url.includes('/special-discounts')?sds:url.includes('limit=200')?[booking]:[]});
w.API.post=async (path,payload)=>{if(path==='/api/reservations/lookup')return {success:payload.token==='fixture-authorisation',data:booking};assert.equal(path,'/api/reservations');posts++;booking={...payload,reservationNo:'TEST-ONLY',status:'confirmed',id:'TEST'};return {success:true,data:booking,cancellationToken:'fixture-authorisation'}};
w.Navbar.render=w.Footer.render=()=>'';w.Navbar.init=w.PopupManager.show=()=>{};
w.Utils.toast=m=>w.toast=m;w.Utils.loading=()=>{};
const app=d.createElement('script');app.textContent=fs.readFileSync('public/static/app.js','utf8');d.head.append(app);
const click=async node=>{assert.ok(node);node.click();await tick();await wait(()=>!C._state.quotePending)};
const qty=async(n,delta=1)=>click($$('#fare-b'+n+' button')[delta>0?1:0]);
const discount=id=>click($('input[value=sd-'+id+']'));
const amount=()=>C._state.specialDiscount?.amount || 0;
const snap=()=>JSON.stringify([C._state.date,C._state.scheduleId,C._state.source,$$('#form-section input,#form-section select,#form-section textarea,#multi-child-input input,#multi-child-input select,#special-section input,#discount-passenger').map(e=>[e.id||e.className,e.value,e.checked])]);
const backBtn='button[onclick*="editReservation"]';
(async()=>{

 await wait(()=>$('input[value=sd-military]'));
 await click($('.cal-day.today'));await click($('[data-schedule-id=s]'));
 await qty(5);assert.ok($('input[value=sd-military]').disabled&&$('input[value=sd-police]').disabled);
 await qty(4);assert.equal(amount(),0);assert.ok($('input[value=sd-police]').disabled);
 await qty(1);await discount('military');assert.equal(amount(),0);
 const target=el('discount-passenger');assert.equal(target.options.length,2);
 target.value='0';target.dispatchEvent(new w.Event('change'));await tick();
 assert.equal(amount(),3000);
 await qty(1,-1);assert.ok($('[name=special_discount][value=""]').checked);assert.equal(amount(),0);
 for(const n of [1,2,3])await qty(n);
 await discount('police');assert.equal(amount(),7500);
 el('inp-name').value='테스트 예약';el('inp-phone').value='test';el('inp-email').value='test@example.test';el('inp-region').value='경남';
 el('inp-memo').value='특이사항 / "예약 메모"';el('sp-mobility').checked=true;el('sp-other').checked=true;
 $$('.source-btn')[1].click();
 for(const n of [1,2,3,4,5])el('agree'+n).checked=true;
 $$('.passenger-card').forEach((c,i)=>{
   c.querySelector('.pax-name').value='시험'+(i+1);
   c.querySelector('.pax-birth').value=['1990','2010','2017','1940','2002'][i]+'-01-01';
   c.querySelector('.pax-gender').value=i%2?'F':'M';c.querySelector('.pax-nationality').value=i===1?'US':'KR';
 });
 C.goPayment('buyeo');assert.match(w.toast,/팔찌/);
 $('.pax-band').value='adult';
 const original=snap();
 C.goPayment('buyeo');await wait(()=>$$(backBtn).length===2);
 assert.equal(S.get('cart').total,112500);assert.equal(posts,0);
 assert.equal(S.get('cart').refundTermsText,'서버에 게시한 시험 약관');assert.match(d.body.textContent,/15:00/);
 await click($(backBtn));await wait(()=>C._state.scheduleId==='s'&&el('inp-name')?.value&&amount()===7500&&!C._state.quotePending);
 assert.equal(snap(),original);assert.equal(amount(),7500);
 console.log('PASS edit via top button: all fields, special, source, memo, schedule, rates, consent; no submit.');
 await discount('military');
 const self=el('discount-passenger');self.value='0';self.dispatchEvent(new w.Event('change'));await tick();
 const selfOriginal=snap(); C.goPayment('buyeo');await wait(()=>$(backBtn));
 assert.equal(S.get('cart').total,117000);
 w.history.back();await wait(()=>el('inp-name')?.value && !C._state.restoring && amount()===3000);
 assert.equal(snap(),selfOriginal);assert.equal(posts,0);
 console.log('PASS browser Back restores self target and original form, no submit');
 await discount('police');
 await qty(5,-1);assert.equal(C._state.specialDiscount.amount,7500);
 C.goPayment('buyeo');await wait(()=>$(backBtn));assert.equal(S.get('cart').total,92500);
 available=1;await click($$(backBtn).at(-1));await wait(()=>$('.pax-name')?.value&&w.toast.includes('잔여석'));
 assert.equal(C._state.scheduleId,'');assert.equal(el('inp-name').value,'테스트 예약');assert.equal($$('.pax-name').length,4);assert.equal(posts,0);
 console.log('PASS lower edit button: 92500 for 4, no submit, unavailable schedule cleared.');
 available=10;await click($('.cal-day.selected'));await click($('[data-schedule-id=s]'));
 await qty(5);$('.pax-band').value='adult';$$('.pax-name')[4].value='시험5';$$('.pax-birth')[4].value='2002-01-01';$$('.pax-gender')[4].value='M';
 C.goPayment('buyeo');await wait(()=>$(backBtn));
 await w.PaymentModule.completePayment('buyeo');
 assert.equal(w.sessionStorage.getItem('amk.cancel.TEST-ONLY'),'fixture-authorisation');
 assert.equal(posts,1);assert.equal(S.get('cart'),null);assert.equal(S.get('bookingDraft'),null);
 assert.equal(booking.specialDiscountAmount,7500);assert.equal(booking.total,112500);
 w.Utils.confirm=html=>{w.detail=html};
 await w.AdminModule.viewReservation(booking.reservationNo);
 const div=d.createElement('div');div.innerHTML=w.detail;
 const summary=div.textContent.replace(/\s+/g,' ');
 assert.match(summary,/총 5명.*경로 1명.*지역민 1명.*적용 3명/);
 console.log('PASS web -> mock checkout and admin summary:',summary.slice(0,180));
 // Confirm actual store, field modal events and API wire payload. The fixture never charges a card.
 S.set('adminUser',{id:'staff-demo',role:'staff',regionId:'buyeo'});
 const fixtureFares = [{id:'one',type:'adult',price:10000,label:'성인'}, {id:'old',type:'senior',price:5000,label:'경로'}, {id:'no-charge',type:'infant',price:0,label:'무료'}];
 const requests=[];
 w.API.get=async path=>{
   if(path.includes('/schedules/'))return {success:true,data:[{id:'round',time:'15:00',onlineAvailable:0,offlineAvailable:3,status:'online_full'}]};
   if(path.includes('/group-discount/')) {
     const q=new URLSearchParams(path.split('?')[1]);
     return {success:true,discountAmount:Number(q.get('pax'))>1?Number(q.get('price'))/10:0};
   }
   return {success:true,data:{id:'buyeo',fares:fixtureFares}};
 };
 w.API.post=async(path,body)=>{requests.push(body);return {success:true,data:{reservationNo:'FIELD-TEST'}}};
 w.FieldModule.showWristbandIssue=()=>{};
 for(const method of ['cash','card','transfer','mixed','free']){
   const before=requests.length;
   await w.FieldModule.showFieldSale();assert.equal(el('fs-round').selectedOptions[0].disabled,false);
   const setQty=async id=>w.FieldModule.changeFSFare(id,1);
   if(method==='free')await setQty('no-charge');
   else {await setQty('one');await setQty('old');}
   el('fs-payment').value=method;w.FieldModule.onPaymentMethodChange();
   if(method==='mixed'){el('fs-cash-amt').value='4000';w.FieldModule.onMixedAmtChange();}
   await w.FieldModule.processFieldSale();assert.equal(requests.length,before);
   el('fs-collected').checked=true;
   if(['transfer','card','mixed'].includes(method)){
     await w.FieldModule.processFieldSale();assert.equal(requests.length,before);
     el('fs-reference').value='terminal-example';
   }
   await w.FieldModule.processFieldSale();
   assert.equal(requests.length,before+1);
   const payload=requests.at(-1);
   assert.equal(payload.paymentConfirmation.amount,method==='free'?0:14000);
   assert.equal(payload.paymentConfirmation.verified,true);
   assert.equal(payload.onsiteFareLines[0].fareId,method==='free'?'no-charge':'one');
   if(method==='mixed')assert.equal(payload.payment_splits.card,10000);
 }
 console.log('PASS 현장 결제수단 5종, 실제 증빙 입력 전 전송 차단, 단체 요금 계산과 현장 잔여석');
 console.log('errors',errors);assert.equal(errors.length,0);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>w.close());
