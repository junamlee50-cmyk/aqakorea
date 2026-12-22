import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('현장 재발급·체크인은 서버 오류를 표시하고 부분 탑승 인원을 구분한다', async () => {
  let response = {success:false, error:'환불 대기'};
  let toast, modal;
  const ctx = {
    window:{},
    document:{getElementById:()=>({value:'WB-TEST'})},
    Store:{get:()=>({region:'tongyeong'})},
    API:{post:async()=>response},
    Utils:{escHtml:String, loading(){}, closeModal(){},
      toast:(message,type)=>{toast={message,type};}, modal:html=>{modal=html;}}
  };
  vm.runInNewContext(fs.readFileSync(new URL('../public/static/modules/field.js',import.meta.url),'utf8'),ctx);
  const field = ctx.window.FieldModule;
  await field.processReissue();
  assert.equal(toast.type, 'error');
  assert.match(toast.message, /환불 대기/);
  await field.doCheckin({id:'r1', pax:4});
  assert.equal(toast.type, 'error');
  response = {success:true,data:{boardedCount:1,totalPax:4,allBoarded:false}};
  await field.confirmBoarding('WB-TEST');
  assert.match(modal, /1 \/ 4명 탑승/);
  assert.doesNotMatch(modal, /전원 탑승 완료/);
  response.data.boardedCount=4;
  response.data.allBoarded=true;
  await field.confirmBoarding('WB-TEST');
  assert.match(modal, /전원 탑승 완료/);
  assert.match(modal, /4 \/ 4명 탑승/);
});
