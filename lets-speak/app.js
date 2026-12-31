'use strict';
// Adapted from Patapura v3.6 daily_core. Separate data and progress.
const MAX_ROUNDS=3,lessonIds=new Set(),seq=[];
for(let i=0;i<192;i++){seq.push({id:'s'+i%64,num:i%64,r:1+Math.floor(i/64)});if(i%3===2)seq.push({id:'j'+Math.floor(i/3),num:Math.floor(i/3),r:1,j:true})}
seq.forEach(x=>lessonIds.add(x.id));
function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;try{return new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;}catch(_){return false;}}
function normalizeRound(value){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=MAX_ROUNDS?n:1;}
function readDate(progress,id,round=1){const r=normalizeRound(round);const v=r===1?progress?.lessons?.[id]:progress?.rounds?.[r]?.[id];return validDate(v)?v:null;}
function setDate(progress,id,round,date){if(!lessonIds.has(id))throw Error('レッスンが不正です');if(!Number.isInteger(round)||round<1||round>MAX_ROUNDS)throw Error('周回が不正です');if(date!==null&&!validDate(date))throw Error('日付が不正です');if(round===1){progress.lessons=progress.lessons||{};if(date===null)delete progress.lessons[id];else progress.lessons[id]=date;}else{progress.rounds=progress.rounds||{};progress.rounds[round]=progress.rounds[round]||{};if(date===null)delete progress.rounds[round][id];else progress.rounds[round][id]=date;}}

const $=id=>document.getElementById(id),v=$('view'),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),pad=n=>String(n).padStart(2,'0'),today=()=>{let t=new Date();return [t.getFullYear(),pad(t.getMonth()+1),pad(t.getDate())].join('-')};
let state=JSON.parse(localStorage.getItem('ls-v1')||'{}'),db,m,busy=false,url='',serial=0,player=null,savePos=null;
const save=()=>localStorage.setItem('ls-v1',JSON.stringify(state)),done=x=>readDate(state,x.id,x.r),next=()=>seq.findIndex(x=>!done(x)),key=x=>x.id+'@'+x.r;
function style(){document.documentElement.classList.toggle('dark',state.dark??matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.style.setProperty('--size',(state.size||18)+'px')}
style();
function io(fn,write=false){return new Promise((yes,no)=>{const t=db.transaction('media',write?'readwrite':'readonly'),r=fn(t.objectStore('media'));t.oncomplete=()=>yes(r?.result);t.onabort=()=>no(t.error||Error('保存失敗'))})}
function get(k){return io(s=>s.get(k))}

function prepare(b){
 if(!b||b.ready11)return b;
 const cuts=[[11,301.4],[19,606.9],[26,932.26],[14,391.54],[23,786.95],[29,1130.25],[8,342.59],[16,653.86],[24,1042.02],[10,349.44],[17,704.3],[22,1053.91],[13,355.38],[26,762.83],[9,340.86],[20,714.54],[26,1049.34],[6,318.3],[13,673.03],[19,1031.32],[27,1341.16],[35,1696.77],[9,356.88],[16,670.53],[21,1036.09],[27,1382.88],[10,348.97],[19,741.43],[27,1091.61],[10,299.63],[18,592.42],[24,898.71],[29,1199.01],[10,267.48],[20,553.75],[27,836.24],[13,354.88],[21,700.1],[27,1067.3]];
 let cursor=0;
 b.lessons.forEach((u,i)=>{
   u.from=0;u.to=b.themes[u.theme].jokes.length;
   if(u.part>1){
    const [limit,sec]=cuts[cursor++],prev=b.lessons[i-1];
    if(prev.theme!==u.theme||sec<=prev.start||sec>=u.end||limit<=prev.from||limit>=u.to)throw Error('区間情報が不正です');
    u.from=prev.to=limit;u.start=prev.end=sec;
   }
 });
 const t=b.texts;
 for(const n of [35,156]){
   if(!t[n].startsWith(String(n).padStart(3,'0'))){
     const lines=t[n-1].trim().split('\n');
     t[n]=String(n).padStart(3,'0')+' '+lines.pop()+' '+t[n];
     t[n-1]=lines.join('\n')
   }
 }
 const boundary=t[125].indexOf('\n125 ');
 if(boundary>0){
   t[124]+=' 125\n'+t[125].slice(0,boundary).replace(/\blea e\b/g,'leave').replace(/\bgi es\b/g,'gives');
   t[125]=t[125].slice(boundary+1)
 }
 if(!t[149].startsWith('149 '))t[149]='149 '+t[149];
 t[247]=t[247].split(/\n次ページ以降は/)[0];
 for(let n=1;n<=247;n++)t[n]=t[n].replace(/^Section\s*\d+.*$/gmi,'').trim();
 b.ready11=true;return b
}
function flow(s){
 return s.replace(/([一-龠ぁ-んァ-ヶ])\n(?=[一-龠ぁ-んァ-ヶ、。])/g,'$1').replace(/([a-zA-Z,])\n(?=[a-z])/g,'$1 ').replace(/([a-z])-?\n(?=-)/g,'$1').replace(/-\n(?=[a-z])/g,'-')
}
function rangeTitle(z,theme){
 const num=j=>theme.jokes[j].match(/^【(\d+)】/)?.[1]||j+1;
 return '第'+num(z.from)+'〜'+num(z.to-1)+'話　・　約'+Math.round((z.end-z.start)/60)+'分'
}

async function init(){const r=indexedDB.open('lets-speak-private-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('media');r.onsuccess=async()=>{db=r.result;try{m=prepare(await get('manifest'));home()}catch{m=null;home();v.insertAdjacentHTML('afterbegin','<p>保存済み教材を開けません。もう一度登録してください。</p>')}};r.onerror=()=>v.textContent='端末ストレージを利用できません。Safariの通常モードで開いてください。'}
const pick='<button class="file" onclick="$(\'file\').click()">教材ファイルを選ぶ</button>';
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f||busy)return;e.target.value='';stop();busy=true;
 v.innerHTML='<h1>教材を登録しています</h1><p>完了まで画面を閉じないでください。</p><progress id="meter" max="100" value="0"></progress><p id="status"></p>';
 try{
 const head=new DataView(await f.slice(0,8).arrayBuffer()),n=head.getUint32(4,true),base=8+n;
 if(head.getUint32(0)!==0x4c534131||n>5000000)throw Error('指定の .lsbook を選んでください');
 const b=JSON.parse(await f.slice(8,base).text()),entries=Object.entries(b.idx);
 if(b.version!==1||b.sections.length!==64||b.themes.length!==25||b.lessons.length!==64||Object.keys(b.texts).length!==247)throw Error('教材の構成が違います');
 let end=0;for(const [k,[o,l]] of entries){if(o!==end||!Number.isInteger(l)||l<1000||!/^([abcd]|cc|j)\d+(-\d+)?$/.test(k))throw Error('音声データの形式が違います');end+=l}
 if(base+end!==f.size)throw Error('ファイルを最後までダウンロードしてください');
 for(let i=1;i<=247;i++)for(const k of 'abc')if(!b.idx[k+i])throw Error('音声不足');
 for(let i=0;i<25;i++)if(!b.idx['j'+i])throw Error('音声不足');
 prepare(b);b.bank=m?.bank==='A'?'B':'A';
 const clear=bank=>io(s=>s.delete(IDBKeyRange.bound(bank+':',bank+':~')),true);
 await clear(b.bank);
 for(let i=0;i<entries.length;i++){
 const [k,[o,l]]=entries[i],data=await f.slice(base+o,base+o+l).arrayBuffer();
 if(data.byteLength!==l)throw Error('音声を読み取れません');
 await io(s=>s.put(data,b.bank+':'+k),true);
 $('meter').value=(i+1)*100/entries.length;$('status').textContent=(i+1)+' / '+entries.length+' 音声';
 }
 await io(s=>s.put(b,'manifest'),true);m=b;await clear(b.bank==='A'?'B':'A');busy=false;home()
 }catch(err){busy=false;v.innerHTML='<h2>登録できませんでした</h2><p>'+esc(err.message)+'</p><p>空き容量とファイルを確認してください。</p>'+pick}
};
function stop(){savePos?.();serial++;if(player){player.onpause=player.onended=player.ontimeupdate=null;player.pause();player.removeAttribute('src');player.load();player=null}if(url)URL.revokeObjectURL(url);url='';savePos=null}
function page(html,reader=false){stop();v.className=reader?'reader':'';v.innerHTML=html;scrollTo(0,0)}
function label(x){if(!x.j)return 'LSA  '+pad(x.num+1)+' ・ '+x.r+'周目';let z=m.lessons[x.num];return 'ジョーク Vol.'+m.themes[z.theme].vol+' ・ '+pad(x.num+1)}
function title(x){if(!x.j)return esc(m.sections[x.num].title);const z=m.lessons[x.num];return esc(m.themes[z.theme].title)+(z.total>1?'　'+z.part+'/'+z.total:'')}
function list(i){const x=seq[i];return '<button class="list" onclick="openLesson('+i+')"><small>'+(done(x)?'✓ ':'')+label(x)+'</small><br>'+title(x)+'</button>'}
function home(){
 if(busy||!db)return;
 if(!m)return page('<section class="hero"><small>LET’S SPEAK　 /　01</small><h1>耳から覚える口語表現</h1><p>Let’s Speak American 3回と<br>ジョークで英語多読！ 1回を交互に。</p></section><div class="card"><h2>はじめに</h2><p>iPhoneでは、Safariの共有から「ホーム画面に追加」し、追加したアイコンで開いてから登録してください。</p>'+pick+'<p class="mut">LetsSpeak_iPhone.lsbook を選択。教材はこの端末に保存されます。</p></div>');
 let i=next(),x=seq[i],count=seq.filter(done).length;
 page('<div class="row"><span class="tag">TODAY　/　今日の学習</span><small>'+count+' / 256 回</small></div><div class="bar"><div style="width:'+count/2.56+'%"></div></div><section class="hero">'+(x?'<small>'+label(x)+'</small><h1>'+title(x)+'</h1><p>'+(x.j?rangeTitle(m.lessons[x.num],m.themes[m.lessons[x.num].theme]):m.sections[x.num].ids.length+'表現　・　音声 '+(state.mode||'a').toUpperCase())+'</p><button class="primary" onclick="openLesson('+i+')">'+(state.pos?.[key(x)]?'続きを聴く':'学習を始める')+'　▶</button>':'<h1>全256回を完了しました</h1>')+'</section><h2>教材一覧</h2>'+[1,2,3,0].map(r=>{let ids=seq.map((x,i)=>i).filter(i=>r?!seq[i].j&&seq[i].r===r:seq[i].j);return '<details class="card"><summary>'+(r?'LSA　'+r+'周目':'ジョークで英語多読！')+'　'+ids.filter(i=>done(seq[i])).length+' / 64</summary>'+ids.map(list).join('')+'</details>'}).join('')+'<p class="mut">Let’s Speak　v1.1</p>')
}
function change(i,date){const x=seq[i];setDate(state,x.id,x.r,date);save()}
function historyView(){if(!m||busy)return;page('<div class="row"><h1>学習記録</h1><button onclick="home()">戻る</button></div><p>日付を変更するか、取消で未完了に戻せます。</p>'+(seq.map((x,i)=>done(x)?'<div class="card">'+label(x)+'<div class="row"><input aria-label="完了日" type="date" value="'+done(x)+'" onchange="if(validDate(this.value))change('+i+',this.value)"><button onclick="change('+i+',null);historyView()">取消</button></div></div>':'').reverse().join('')||'まだ記録はありません。'))}
function setting(name,label,opts,def){return '<p class="row">'+label+'<select aria-label="'+label+'" onchange="state.'+name+'='+((name==='mode')?'this.value':'Number(this.value)')+';save();style()">'+Object.entries(opts).sort(([a],[b])=>name==='speed'?Number(a)-Number(b):0).map(([k,t])=>'<option value="'+k+'" '+(String(state[name]??def)===k?'selected':'')+'>'+t+'</option>').join('')+'</select></p>'}
function settings(){if(busy)return;page('<div class="row"><h1>設定</h1><button onclick="home()">戻る</button></div><div class="card">'+setting('mode','LSA 音声',{a:'A 日本語訳付き',b:'B 発話練習',c:'C 速聴・復習'},'a')+setting('speed','再生速度',Object.fromEntries([.65,.75,.85,.9,1,1.1,1.2,1.3,1.5,1.75,2].map(k=>[k,k+'倍'])),1)+setting('size','文字サイズ',{16:'小',18:'標準',21:'大',24:'特大'},18)+'<label><input type="checkbox" style="min-height:0" '+(document.documentElement.classList.contains('dark')?'checked':'')+' onchange="state.dark=this.checked;save();style()"> ダークモード</label></div><p>'+(m?Object.keys(m.idx).length+'音声 登録済み ・ 再登録しても学習記録は残ります。':'未登録')+'</p>'+pick+'<p><button onclick="updateApp()">アプリを更新</button>　v1.1</p><p class="mut">LSA © 2025 Transtream LLC</p>')}
async function updateApp(){if('serviceWorker' in navigator){const r=await navigator.serviceWorker.getRegistration(location.href);if(r){try{await r.update();if(r.installing){const w=r.installing;w.onstatechange=()=>{if(w.state==='activated')location.reload()};return}}catch{alert('ネット接続を確認してください');return}}}location.reload()}

function jokeBody(s){s=flow(s);
 let [front,...back]=s.split('[日本語訳]'),[en,...words]=front.split('[語彙]');
 let ja=back.join('\n').split('[解説]');
 return '<article><p>'+esc(en)+'</p><p class="ja">'+esc(ja[0])+'</p>'+(words.length||ja.length>1?'<details><summary>語彙・解説</summary><p>'+esc(words.concat(ja.slice(1)).join('\n'))+'</p></details>':'')+'</article>'
}
function finish(i){stop();delete state.pos[key(seq[i])];change(i,today());home()}
function openLesson(i){
 if(busy)return;
 const x=seq[i],z=x.j?m.lessons[x.num]:null,theme=z?m.themes[z.theme]:null,mode=state.mode||'a',ids=x.j?[]:m.sections[x.num].ids,tracks=z?['j'+z.theme]:ids.map(n=>mode+n);
 let content=z?'<p class="mut">'+rangeTitle(z,theme)+'</p>'+theme.jokes.slice(z.from,z.to).map((s,n)=>(z.theme===21&&z.from+n===8?'<p class="note">第9話の付属音声は冒頭のみです。続きは本文でお読みください。</p>':'')+jokeBody(s)).join(''):ids.map((n,a)=>{const [h,...lines]=flow(m.texts[n].replace(/^Copyright © 202520252\nTranstream LLC All rights reserved\.\n/m,'' )).split('\n');return '<article><h2>'+esc(h)+'</h2><button class="plain" onclick="playTrack('+a+')">▶ この表現から</button>'+lines.map(l=>'<p class="'+(/[ぁ-んァ-ヶ一-龠]/.test(l)?'ja':'')+'">'+esc(l)+'</p>').join('')+'</article>'}).join('');
 page('<div class="row"><small>'+label(x)+'</small><button onclick="home()">戻る</button></div><h1>'+title(x)+'</h1>'+content+'<button onclick="scrollTo(0,0)">先頭へ ↑</button><div class="dock"><div class="inner"><div class="row"><small id="now"></small><button class="plain small" onclick="playTrack(0)">最初から</button></div><audio playsinline controls preload="auto" id="audio"></audio><div class="row"><button onclick="home()">戻る</button>'+(done(x)?'<button class="grow" onclick="change('+i+',null);home()">完了を取消</button>':'<button class="primary grow" onclick="finish('+i+')">学習完了　✓</button>')+'</div></div></div>',true);
 const a=player=$('audio'),k=key(x),start=z?.start||0,end=z&&z.part<z.total?z.end:Infinity;
 state.pos??={};const saved=state.pos[k];
 async function startTrack(j,auto,resume=0){
  const token=++serial;
  if(auto){delete state.pos[k];save()}savePos=null;a.onended=a.onpause=a.ontimeupdate=a.onloadedmetadata=a.onseeking=null;a.pause();
  $('now').textContent='読込中…';
  try{
   const data=await get(m.bank+':'+tracks[j]);if(token!==serial)return;
   if(!data)throw Error('音声がありません');
   if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([data],{type:'audio/mpeg'}));
   let finished=false,last=0;
   function persist(){if(finished||token!==serial||!a.readyState||a.currentTime<=start+.05||a.currentTime>=end)return;state.pos[k]={j,t:a.currentTime,track:tracks[j]};save()}
   function advance(){if(finished||token!==serial)return;finished=true;a.pause();delete state.pos[k];save();if(j+1<tracks.length)startTrack(j+1,true);else{$('now').textContent='再生終了';a.currentTime=start}}
   savePos=persist;a.onpause=persist;a.onended=advance;
   a.onplay=()=>{finished=false;if(a.currentTime<start||a.currentTime>=end)a.currentTime=start};
   a.onseeking=()=>{if(a.currentTime<start-.05)a.currentTime=start;else if(a.currentTime>=end)a.currentTime=end-.25};
   a.ontimeupdate=()=>{if(!finished&&!a.paused&&a.currentTime>=end)advance();else if(Date.now()-last>3000){persist();last=Date.now()}};
   a.onerror=()=>{if(token===serial)$('now').textContent='再生できません。再登録してください'};
   a.onloadedmetadata=()=>{if(token!==serial)return;a.currentTime=resume>=start&&resume<end-.2&&(!Number.isFinite(a.duration)||resume<a.duration-.2)?resume:start;a.playbackRate=state.speed||1};
   a.src=url;a.load();a.playbackRate=state.speed||1;
   $('now').textContent=z?'区間 '+z.part+' / '+z.total+' ・ 約'+Math.round((z.end-start)/60)+'分':'音声 '+mode.toUpperCase()+'　'+String(ids[j]).padStart(3,'0')+'　('+ (j+1)+' / '+tracks.length+')';
   if(auto) a.play().catch(()=>{if(token===serial)$('now').textContent='▶ を押して再生'});
  }catch(e){if(token===serial)$('now').textContent='読込失敗 ・ 設定から再登録してください'}
 }
 window.playTrack=j=>startTrack(j,true);
 if(saved&&tracks[saved.j]===saved.track)startTrack(saved.j,false,saved.t);else startTrack(0,false)
}
addEventListener('pagehide',()=>savePos?.());
document.addEventListener('visibilitychange',()=>{if(document.hidden)savePos?.()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
init();