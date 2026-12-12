/* 250×30mm 선인쇄 팔찌 위에 출력하는 검정 가변 정보. QR/로고/색면 재인쇄 없음. */
(function(root){
  'use strict';
  const labels={adult:'성인',teen:'청소년',child:'소아'};
  function validate(c){
    if(c.layout!=='buyeo-v2-30x250' || ![203,300].includes(c.dpi) || ![0,180].includes(c.rotation) ||
       !Number.isFinite(c.offsetX) || Math.abs(c.offsetX)>5 || !Number.isFinite(c.offsetY) || Math.abs(c.offsetY)>3) throw Error('인쇄 보정값이 올바르지 않습니다.');
    if(c.tickAdj){for(const k of ['adult','teen','child'])for(const a of ['len','w']){const v=(c.tickAdj[k]||{})[a];if(v!==undefined && (!Number.isFinite(v)||Math.abs(v)>5)) throw Error('체크 위치 보정값은 -5~+5mm 범위입니다.');}}
  }
  // ── 물리 좌표 기준 ──────────────────────────────────────────────
  // 길이(len): 먼저 배출되는 절취선을 0mm로 잰 실물 길이. 캔버스 x = 250 - len (급지 방향 0° 기준).
  // 예약정보와 권종 체크는 서로 독립된 상수로 맞춘다(전체 보정값으로 한꺼번에 밀지 않는다).
  const BAND_LEN=250;
  const toX=len=>BAND_LEN-len;
  // 예약정보 블록: 실물 흰 여백은 길이 30~83mm. 실측에서 출력이 약 수 mm 밀릴 수 있어 양쪽 여유를 두고 36~77mm에 배치.
  const INFO={startLen:77,endLen:36};
  // 권종 체크 흰 네모의 실물 중심(길이 mm). 청소년 1장 시험으로 확인 예정.
  const TICK_LEN={adult:149,teen:119,child:93};
  const TICK_SHIFT={adult:{len:0,w:0},teen:{len:-0.8,w:2.3}};   // adult +2.0: 12/12 실물 사진에서 청소년 쪽으로 약 2mm 치우침 → 성인 글자·로고 쪽(길이 증가)으로 이동   // 실측 보정(청소년만). len: 길이 mm(−=절취선 쪽), w: 캔버스 폭 mm(+=PNG 왼쪽)
  const TICK_Y=12.25;           // 체크 중심의 폭 방향 위치(기존 값 유지)
  // 시험환경 진단 출력 전용: 체크 설계 중심과 같은 길이/폭 위치를 흰 여백에 따로 표시한다.
  const isDiag=p=>p.testMode===true && /^SBX-\d{8}-DG\d*$/.test(String(p.reservationNo||''));
  const DIAG_CROSS_LEN=80;      // 예약정보(길이 36~77) 바로 옆 흰 공간(78~82mm)
  function commands(p,c){
    validate(c);
    if(!labels[p.type]) throw Error('지원하지 않는 권종입니다.');
    const x0=toX(INFO.startLen), w=INFO.startLen-INFO.endLen;   // 글자는 x0에서 +방향(길이가 줄어드는 쪽)으로 진행
    const text=[];
    if(p.testMode) text.push({text:'시험용 · 탑승 불가',x:x0,y:3,size:1.9,max:w});
    text.push({text:p.time,x:x0,y:9.4,size:5.4,max:15,bold:true});
    text.push({text:'출발',x:x0+16,y:9.4,size:3.2,max:11,bold:true});
    // 이름 옆 특별할인 표시(군인·경찰·소방 등). 있으면 이름 칸을 줄이고 날짜 앞쪽에 작은 글씨로 붙인다.
    const disc=String(p.discount||'').trim();
    text.push({text:p.name||'',x:x0,y:15.2,size:4.3,max:disc?15:21,bold:true});
    if(disc) text.push({text:disc,x:x0+15.5,y:15.2,size:2.6,max:6.4,bold:true});
    text.push({text:String(p.date).replace(/-/g,'.'),x:x0+22,y:15.2,size:3.1,max:w-22});
    text.push({text:'예약 '+p.reservationNo,x:x0,y:21,size:2.9,max:w-9});
    text.push({text:`#${p.sequence}/${p.total}`,x:x0+w-8,y:21,size:3.2,max:8,bold:true});
    // 누적 보정(DG1: 길이-1.3·폭+1.3 → DG3 사진: 성인쪽(길이+0.5)·아래쪽(캔버스 y+1.0)) 현재 합계 len -0.8 / w +2.3.
    // 실측(DG1 사진) 보정: 청소년 ✓만 사진 기준 왼쪽 1.3mm(캔버스 폭 +1.3), 아래쪽 1.3mm(길이 -1.3). 성인·소아는 그대로.
    const sh=TICK_SHIFT[p.type]||{len:0,w:0};
    const adj=(c.tickAdj&&c.tickAdj[p.type])||{};   // 관리자 설정의 권종별 추가 보정(0.1mm 단위). 예약정보 위치에는 영향 없음
    const tick={cx:toX(TICK_LEN[p.type]+sh.len+(adj.len||0)),cy:TICK_Y+sh.w+(adj.w||0)};
    const ref={cx:toX(TICK_LEN[p.type]),cy:TICK_Y};   // 진단 기준선·십자는 설계 중심에 고정(보정 안 함)
    // 기준선: 체크 중심과 같은 길이 위치, 밴드 양쪽 흰 여백(컬러 인쇄면 밖)에 각각 1개. 십자: 체크 중심과 같은 폭 위치.
    const diag=isDiag(p)?{
      lines:[{x:ref.cx,y0:0,y1:2.5},{x:ref.cx,y0:22.5,y1:25}],
      cross:{x:toX(DIAG_CROSS_LEN),y:ref.cy,arm:2}
    }:null;
    return {width:250,height:30,clip:{x:25,y:1,width:200,height:28},offsetX:c.offsetX,offsetY:c.offsetY+2.5,
      tick,info:{x0,w,startLen:INFO.startLen,endLen:INFO.endLen},text,diag};
  }
  function render(p,c,documentRef=root.document){
    const plan=commands(p,c), scale=c.dpi/25.4, canvas=documentRef.createElement('canvas');
    canvas.width=Math.round(250*scale);canvas.height=Math.round(30*scale);
    const g=canvas.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);
    g.scale(scale,scale);g.save();g.beginPath();g.rect(plan.clip.x,plan.clip.y,plan.clip.width,plan.clip.height);g.clip();g.translate(plan.offsetX,plan.offsetY);
    g.strokeStyle='#000';g.lineWidth=0.7;g.lineCap='round';g.beginPath();
    g.moveTo(plan.tick.cx-2.25,plan.tick.cy);g.lineTo(plan.tick.cx-0.65,plan.tick.cy+2);g.lineTo(plan.tick.cx+2.25,plan.tick.cy-2);g.stroke();
    if(plan.diag){
      g.lineWidth=0.6;g.lineCap='butt';g.beginPath();
      for(const l of plan.diag.lines){g.moveTo(l.x,l.y0);g.lineTo(l.x,l.y1);}
      const k=plan.diag.cross;g.moveTo(k.x-k.arm,k.y);g.lineTo(k.x+k.arm,k.y);g.moveTo(k.x,k.y-k.arm);g.lineTo(k.x,k.y+k.arm);
      g.stroke();
    }
    g.fillStyle='#000';g.textBaseline='alphabetic';
    for(const t of plan.text){
      let size=t.size;
      const font=()=>`${t.bold?'700':'500'} ${size}px "Malgun Gothic","Noto Sans KR",sans-serif`;
      g.font=font();while(g.measureText(t.text).width>t.max && size>1.5){size-=0.1;g.font=font();}
      let str=t.text;while(g.measureText(str).width>t.max && str.length>1) str=str.slice(0,-2)+'…';
      g.fillText(str,t.x,t.y);
    }
    g.restore();return canvas;
  }
  function portrait(p,c,doc=root.document){
    const wide=render(p,c,doc), out=doc.createElement('canvas');out.width=wide.height;out.height=wide.width;
    const g=out.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,out.width,out.height);
    if(c.rotation===180){g.translate(0,out.height);g.rotate(-Math.PI/2);}else{g.translate(out.width,0);g.rotate(Math.PI/2);}
    g.drawImage(wide,0,0);return out;
  }
  const LAYOUT_VERSION='tick-shift-v4-adult+2.0-teen-0.8/+2.3-adj';
  function diagInfo(p,c){const pl=commands(p,c);return {layoutVersion:LAYOUT_VERSION,tick:{lenMm:Math.round((250-pl.tick.cx)*100)/100,widthMm:Math.round((pl.tick.cy+pl.offsetY)*100)/100,canvasCx:pl.tick.cx,canvasCy:pl.tick.cy},offsetY:pl.offsetY};}
  const api={validate,commands,render,portrait,labels,toX,INFO,TICK_LEN,isDiag,diagInfo,LAYOUT_VERSION};root.WristbandLayout=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
