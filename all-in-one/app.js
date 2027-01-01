'use strict';
const $=x=>document.querySelector(x),head=$('header'),main=$('main'),foot=$('footer'),panel=$('dialog'),inside=$('#inside'),sound=$('#sound');
const pad=i=>('00'+i).slice(-3),fmt=t=>Math.floor(t/60)+':'+('0'+Math.floor(t%60)).slice(-2);
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const modes=['読書・1例文','聞き流し','リピーティング'],details=['英語のみ','英＋和訳','＋単語','詳解全部'];
const key='aioConcise-v1',S={index:0,mode:0,detail:1,track:'b',rate:1,size:19,count:2,wait:'auto1',scope:'section',dark:matchMedia('(prefers-color-scheme:dark)').matches,under:true,time:0};
try{Object.assign(S,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
let db,book,catalog,token=0,screen=0,cycle=1,active=false,timer,src,ready=false,tabPage=-1,loading=false,preview=0,stamp=0;
function save(){localStorage.setItem(key,JSON.stringify(S))}
function theme(){document.body.classList.toggle('dark',S.dark);document.body.classList.toggle('noUnderline',!S.under);document.body.style.setProperty('--size',S.size+'px')}
function note(t){if($('#note'))$('#note').textContent=t}
function pop(label,html){$('#caption').textContent=label;inside.innerHTML=html;if(!panel.open)panel.showModal();panel.scrollTop=0}
function fail(t){pop('お知らせ','<div class="hint">'+esc(t)+'</div>')}
function get(id){return new Promise((yes,no)=>{const req=db.transaction('assets').objectStore('assets').get(id);req.onsuccess=()=>yes(req.result);req.onerror=()=>no(req.error)})}
function put(arr){return new Promise((yes,no)=>{let t=db.transaction('assets','readwrite');t.oncomplete=yes;t.onabort=()=>no(t.error);for(let [k,v] of arr)t.objectStore('assets').put(v,k)})}
async function asset(id){let data=await get(book.prefix+id);if(!data||data.byteLength!==book.sizes[id])throw Error('教材データの読み込みに失敗しました。');return data}
function clearOld(){
 let tr=db.transaction('assets','readwrite'),store=tr.objectStore('assets'),r=store.get('current');
 r.onsuccess=()=>{let prefix=r.result?.prefix;let all=store.getAllKeys();all.onsuccess=()=>{for(let id of all.result)if(id!=='current'&&(!prefix||!String(id).startsWith(prefix)))store.delete(id)}}
}
function welcome(){
 head.innerHTML='<div class="row"><b class="brand grow">ALL IN ONE</b><small>コンサイス　v1.0</small></div>';
 main.innerHTML='<section class="hero"><b>CONCISE　 /　5th</b><h1>ALL IN ONE</h1><p>390例文　・　読み下し＋英語音声</p><button class="wide" onclick="choose()">教材を登録</button></section><div class="card"><h3>初回の準備</h3>Safariの共有メニューから「ホーム画面に追加」し、アイコンから開きます。<p>「教材を登録」で <b>AllInOne_Concise.aibook</b> を選択してください。</p><small>教材と設定は端末内に保存されます。</small></div>'
}
function choose(){if(!loading)$('#pick').click()}
async function parse(f){
 const v=new DataView(await f.slice(0,8).arrayBuffer()),start=v.getUint32(4,true)+8;
 if(v.getUint32(0)!==0x41494f31||start>4000000)throw Error('教材形式');
 let h=JSON.parse(await f.slice(8,start).text());
 if(h.items.length!==390||h.pages.length!==496||h.sizes.length!==1276||h.sizes.some(n=>!Number.isSafeInteger(n)||n<1||n>12000000)||h.sizes.reduce((a,b)=>a+b,start)!==f.size)throw Error('教材サイズ');
 h.items.forEach((e,i)=>{if(typeof e.en!=='string'||!e.en||!e.rows.length||!e.jp.length||!e.literal.length||e.a!==3*i||e.b!==3*i+1||e.page!==3*i+2||!e.spans.every(s=>s.every(Number.isInteger)&&s[2]>=0&&s[2]<e.rows.length))throw Error('本文')});
 return [h,start]
}
$('#pick').onchange=async e=>{
 let f=e.target.files[0];if(!f||loading)return;loading=true;halt();panel.close();
 pop('教材を登録中','<p>この画面のままお待ちください。</p><progress value="0" max="100"></progress><p id="percent">確認中…</p>');panel.querySelector('button').disabled=true;
 try{
 let [h,pos]=await parse(f);h.prefix=Date.now()+'-';
 for(let i=0;i<h.sizes.length;){
  let batch=[],len=0;
  while(i<h.sizes.length&&len<5000000){let n=h.sizes[i];batch.push([h.prefix+i,await f.slice(pos,pos+n).arrayBuffer()]);len+=n;pos+=n;i++}
  await put(batch);let pct=Math.floor(100*pos/f.size);$('progress').value=pct;$('#percent').textContent=pct+' %'
 }
 await put([['current',h]]);book=h;catalog=h.items;panel.close();clearOld();draw();note('390例文を登録しました')
 }catch(err){fail('登録できませんでした。教材ファイルと端末の空き容量をご確認ください。')}
 finally{loading=false;panel.querySelector('button').disabled=false;e.target.value=''}
};
panel.oncancel=e=>{if(loading)e.preventDefault()};
theme();let req=indexedDB.open('all-in-one-concise',1);req.onupgradeneeded=()=>req.result.createObjectStore('assets');
req.onsuccess=async()=>{db=req.result;try{book=await get('current');if(book){catalog=book.items;draw()}else welcome()}catch{welcome();fail('端末内の教材を確認できません。')}};
req.onerror=()=>{welcome();fail('端末の保存領域を利用できません。')};
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>note('オフライン準備失敗'));
async function picture(id){
 let url=URL.createObjectURL(new Blob([await asset(id)],{type:'image/jpeg'})),im=new Image();
 try{im.src=url;await im.decode();return im}finally{URL.revokeObjectURL(url)}
}
function crop(im,x,y,w,h){
 let c=document.createElement('canvas');c.width=w;c.height=h;c.className='print';
 c.getContext('2d').drawImage(im,x,y,w,h,0,0,w,h);return c
}
function translation(parent,im,lines){
 for(let [x,y,w,h] of lines){let c=crop(im,x,y,w,h);c.style.width=Math.round(w*S.size/25)+'px';parent.append(c)}
}
function sentence(i){
 let r=catalog[i],out='',at=0;
 for(let [l,h,n] of r.spans){out+=esc(r.en.slice(at,l))+'<button onclick="wordView('+i+','+n+')">'+esc(r.en.slice(l,h))+'</button>';at=h}
 return out+esc(r.en.slice(at))
}
async function fill(i,gen){
 let r=catalog[i],box=$('#extra'+i);if(!box||!S.detail)return;
 try{
 let im=await picture(r.page);if(gen!==screen)return;
 let j=document.createElement('div');j.className='translation';translation(j,im,r.jp);box.append(j);
 let d=document.createElement('details');d.innerHTML='<summary>読み下し訳</summary>';d.open=S.track==='a';translation(d,im,r.literal);box.append(d);
 if(S.detail>=2){
 let label=document.createElement('p');label.className='label';label.textContent='Words & Phrases　'+r.rows.length;box.append(label);
 r.rows.forEach((y,n)=>{
 let btn=document.createElement('button');btn.className='word';btn.setAttribute('aria-label','語注 '+(n+1)+' を拡大');btn.onclick=()=>wordView(i,n);
 let h=(r.rows[n+1]||im.height)-y;
 btn.append(crop(im,0,y,im.width,S.detail===3?h:Math.min(56,h)));box.append(btn)
 })
 }
 }catch{if(gen===screen)box.textContent='原紙面を読み込めませんでした。'}
}
async function wordView(i,n){
 let v=++preview,r=catalog[i];pop('例文 '+pad(i+1)+'　語注 '+(n+1),'読み込み中…');
 let im=await picture(r.page);if(v!==preview)return;
 let y=r.rows[n],h=(r.rows[n+1]||im.height)-y;
 inside.innerHTML='<div class="zoom"></div><p class="muted">左右にスクロールできます。</p><div class="row"><button class="grow" '+(n?'':'disabled')+' onclick="wordView('+i+','+(n-1)+')">前の語注</button><button class="grow" '+(n+1===r.rows.length?'disabled':'')+' onclick="wordView('+i+','+(n+1)+')">次の語注</button></div>';
 let c=crop(im,0,y,im.width,h);c.style.width=Math.max(inside.clientWidth-26,Math.round(im.width*S.size/22))+'px';inside.firstChild.append(c)
}
async function paper(p,large=false){
 let v=++preview;pop('原紙面　PDF '+(p+1)+' / 496','<div class="row"><button '+(p?'':'disabled')+' onclick="paper('+(p-1)+')">前</button><input aria-label="ページ" type="number" min="1" max="496" class="grow" value="'+(p+1)+'" onchange="paper(Math.min(495,Math.max(0,Math.round(+this.value)-1)))"><button onclick="paper('+p+','+!large+')">'+(large?'縮小':'拡大')+'</button><button '+(p===495?'disabled':'')+' onclick="paper('+(p+1)+')">次</button></div><div id="proof"></div>');
 let im=await picture(book.pages[p]);if(v!==preview)return;
 let c=crop(im,0,0,im.width,im.height);if(large){$('#proof').className='zoom';c.style.width=im.width+'px'}$('#proof').append(c)
}
function picker(){
 pop('目次・英文検索','<input id="query" type="search" class="wide" placeholder="例文番号または英語を入力" oninput="filterList(this.value)"><div id="matches"></div>');filterList('')
}
function filterList(q){
 q=q.trim().toLowerCase();let rows=[];
 for(let i=0;i<390;i++){if(q?(/^\d+$/.test(q)?+q!==i+1:!catalog[i].en.toLowerCase().includes(q)):i%10!==0)continue;
 rows.push('<button class="wide left" onclick="panel.close();selectItem('+i+')"><span class="num">'+pad(i+1)+(q?'':' – '+pad(i+10))+'</span>　'+esc(q?catalog[i].en:catalog[i].en.slice(0,35)+'…')+'</button>')}
 $('#matches').innerHTML=rows.join('')||'見つかりません'
}
function change(k,value){halt();S[k]=value;if(k==='track')S.time=0;save();theme();draw()}
function prefs(){
 let sel=(label,k,values)=>'<label class="setting">'+label+'<select id="'+k+'" onchange="change(\''+k+'\','+(typeof S[k]==='number'?'+':'')+'this.value)">'+values.map(x=>'<option value="'+x[0]+'" '+(x[0]===S[k]?'selected':'')+'>'+x[1]+'</option>').join('')+'</select></label>';
 const nums=(a,s='')=>a.map(v=>[v,v+s]);
 let check=(l,k)=>'<label class="setting">'+l+'<input type="checkbox" '+(S[k]?'checked':'')+' onchange="change(\''+k+'\',this.checked)"></label>';
 pop('設定　v1.0',sel('音声','track',[['b','B　英語のみ'],['a','A　読み下し＋英語']])+sel('再生速度','rate',nums([.7,.8,.9,1,1.15,1.25,1.5,1.75,2],' 倍'))+sel('再生範囲','scope',[['section','このSECTION'],['all','全390例文']])+sel('反復回数','count',nums([2,3,4],' 回'))+sel('発話の間隔','wait',[['auto0.5','音声の0.5倍'],['auto1','音声と同じ'],['auto1.5','音声の1.5倍'],...nums(['1','2','3','5'],' 秒')])+sel('文字サイズ','size',nums([16,17,18,19,20,22,24,26]))+check('語注の下線','under')+check('ダークモード','dark')+'<p class="muted">10例文ごとに1 SECTION。語注と和訳は原紙面から表示します。英文の下線または語注を押すと拡大できます。</p><button class="wide" onclick="paper(0)">原書を最初から見る</button><button class="wide" onclick="choose()">教材の入れ替え</button><button class="wide" onclick="updateApp()">アップデートを確認</button>')
}
async function updateApp(){try{let r=await navigator.serviceWorker.getRegistration('./');navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});await r.update();if(!r.installing&&!r.waiting)location.reload()}catch{fail('通信状態をご確認ください。')}}
function draw(){
 let gen=++screen;tabPage=Math.floor(S.index/10);let first=tabPage*10;
 let nav=(a,key)=>'<nav id="'+key+'">'+a.map((s,i)=>'<button class="'+(S[key]===i?'active':'')+'" onclick="change(\''+key+'\','+i+')">'+s+'</button>').join('')+'</nav>';
 head.innerHTML='<div class="row"><button class="pill" onclick="picker()">目次・検索</button><select class="grow" id="section" aria-label="SECTION" onchange="selectItem(+this.value*10)">'+Array.from({length:39},(_,j)=>'<option value="'+j+'" '+(j===tabPage?'selected':'')+'>'+pad(j*10+1)+' – '+pad(j*10+10)+'</option>').join('')+'</select><button class="pill" onclick="paper(S.index+15)">原紙面</button><button class="pill" onclick="prefs()">設定</button></div>'+nav(modes,'mode')+nav(details,'detail');
 main.innerHTML=Array.from({length:10},(_,n)=>{let i=first+n;return '<article id="item'+i+'"><div class="row"><b class="num grow">No. '+pad(i+1)+'</b><button class="pill" onclick="paper('+(i+15)+')">紙面</button><button class="pill" onclick="playItem('+i+')">▶ 再生</button></div><div class="en">'+sentence(i)+'</div><div id="extra'+i+'"></div></article>'}).join('');
 foot.hidden=false;
 foot.innerHTML='<div class="row mini"><b id="now"></b><span class="grow" id="note"></span></div><div class="row mini"><span id="clock">0:00</span><input type="range" id="seek" class="grow" aria-label="再生位置" min="0" step=".1" value="0" max="1" disabled><span id="total">0:00</span></div><div class="row controls"><button id="prev" onclick="step(-1)">前</button><button onclick="skip(-10)">−10</button><button class="primary" id="play" onclick="toggle()">再生</button><button onclick="skip(10)">+10</button><button id="next" onclick="step(1)">次</button></div>';
 $('#seek').oninput=e=>{sound.currentTime=+e.target.value};focusItem();
 let top=scrollY;Promise.all(Array.from({length:10},(_,j)=>fill(first+j,gen))).then(()=>{if(gen===screen&&Math.abs(scrollY-top)<8)align()})
}
function align(){let a=$('#item'+S.index);if(a)scrollTo(0,Math.max(0,a.getBoundingClientRect().top+scrollY-head.offsetHeight-5))}
function focusItem(){
 document.querySelector('.here')?.classList.remove('here');$('#item'+S.index).classList.add('here');
 $('#now').textContent=pad(S.index+1)+' / 390　'+(S.track==='a'?'A 読み下し':'B 英語')+'　'+S.rate+'×';
 $('#prev').disabled=!S.index;$('#next').disabled=S.index===389;
 align();requestAnimationFrame(align)
}
function remember(){if(ready&&!sound.ended){S.time=sound.currentTime;save()}}
function halt(){
 ++token;clearTimeout(timer);timer=null;active=false;cycle=1;remember();ready=false;
 sound.onloadedmetadata=null;sound.onended=null;sound.onerror=null;sound.pause();sound.removeAttribute('src');sound.load();
 if(src)URL.revokeObjectURL(src);src=null;
 if($('#play')){$('#play').textContent='再生';$('#seek').disabled=true;$('#seek').value=0;$('#clock').textContent=$('#total').textContent='0:00';note('')}
}
function selectItem(i,play=false){
 if(i<0||i>389)return;halt();S.index=i;S.time=0;save();
 if(Math.floor(i/10)!==tabPage)draw();else focusItem();
 if(play)start()
}
function playItem(i){selectItem(i,true)}
function step(d){selectItem(S.index+d,active)}
function skip(d){if(ready)sound.currentTime=Math.min(sound.duration,Math.max(0,sound.currentTime+d))}
function toggle(){
 if(active){if(!ready){halt();return}if(timer){halt();S.time=0;save();return}active=false;sound.pause();remember();$('#play').textContent='再生';return}
 if(ready&&!sound.ended){active=true;run(token)}else start()
}
async function run(id){
 if(id!==token)return;
 $('#play').textContent='一時停止';note(S.mode===2?cycle+' / '+S.count+' 回':'');
 try{sound.playbackRate=S.rate;await sound.play()}catch(e){if(id===token){active=false;$('#play').textContent='再生';note('再生をタップしてください')}}
}
async function start(){
 let id=++token,from=S.time;active=true;$('#play').textContent='一時停止';note('読み込み中…');
 try{
 let bytes=await asset(catalog[S.index][S.track]);if(id!==token)return;
 if(src)URL.revokeObjectURL(src);
 src=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
 sound.onloadedmetadata=()=>{if(id!==token)return;ready=true;$('#seek').disabled=false;$('#seek').max=sound.duration;$('#total').textContent=fmt(sound.duration);if(from>0&&from<sound.duration-.2)sound.currentTime=from;sound.playbackRate=S.rate};
 sound.onerror=()=>{if(id===token){halt();note('音声エラー')}};
 sound.onended=()=>{if(id!==token||!active)return;S.time=0;save();
 if(S.mode===2&&cycle<S.count){
  let sec=Math.max(1,Math.min(35,S.wait.startsWith('auto')?sound.duration/S.rate*Number(S.wait.slice(4)):+S.wait));
  note('音読 '+sec.toFixed(1)+'秒');cycle++;timer=setTimeout(()=>{timer=null;if(id===token&&active){sound.currentTime=0;run(id)}},sec*1000);return
 }
 if(S.mode===0||S.index>=389||(S.scope==='section'&&S.index%10===9)){halt();S.time=0;save();note('再生終了');return}
 playItem(S.index+1)
 };
 sound.src=src;if(active)run(id)
 }catch{if(id===token){halt();note('音声を読み込めません')}}
}
sound.onpause=()=>{if(ready&&!sound.ended&&!timer&&active&&sound.paused){active=false;remember();$('#play').textContent='再生'}};
sound.onplay=()=>{if(src){active=true;$('#play').textContent='一時停止'}};
sound.ontimeupdate=()=>{if(ready){$('#clock').textContent=fmt(sound.currentTime);$('#seek').value=sound.currentTime;if(Date.now()-stamp>1500){remember();stamp=Date.now()}}};
document.addEventListener('visibilitychange',remember);addEventListener('pagehide',remember)
