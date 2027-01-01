'use strict';
const $=q=>document.querySelector(q), audio=$('#sound'), main=$('main'), foot=$('footer'), head=$('header');
const key='hanon-v1', labels=['会話','リピート','役割練習①','役割練習②','ドリル 1','ドリル 2','ドリル 3','ドリル 4','ドリル 5'];
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const pad=n=>('0'+n).slice(-2), time=n=>Math.floor(n/60)+':'+pad(Math.floor(n%60));
let state={dates:{},pos:{},size:18,rate:1,auto:true,dark:matchMedia('(prefers-color-scheme:dark)').matches};
try{Object.assign(state,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
let book,blob,db,base,url,u=-1,k=0,b=0,round=1,hidden=false,cur,stamp=0,loading=false;
function save(){localStorage.setItem(key,JSON.stringify(state))}
function theme(){document.body.classList.toggle('dark',state.dark);document.body.style.setProperty('--size',state.size+'px')}
function statusMsg(s){$('#msg')?.remove();let d=document.createElement('div');d.id='msg';d.textContent=s;head.append(d)}
function page(title,content){
 head.innerHTML='<div class="row">'+(title?'<button onclick="home()">‹ 戻る</button><b class="grow">'+title+'</b>':'<span class="logo grow">HANON</span><button onclick="records()">学習記録</button><button onclick="settings()">設定</button>')+'</div>';
 main.innerHTML=content;foot.hidden=true;document.body.classList.remove('study');scrollTo(0,0)
}
const code=i=>round+'-'+i;
function pending(){round=1;while(book.titles.every((_,i)=>state.dates[code(i)]))round++;return book.titles.findIndex((_,i)=>!state.dates[code(i)])}
function home(){
 if(loading)return;
 if(u>=0){remember();stop();u=-1}
 if(!book){page('','<div class="hero"><small>PHRASE BOOK　/　01–20</small><h1>英語のハノン</h1><p>フレーズ編</p><button class="primary block" onclick="pick()">教材を登録</button></div><div class="card"><h3>はじめての方へ</h3>Safariの共有メニューから「ホーム画面に追加」し、アイコンから開いてください。<p>「教材を登録」で <b>Hanon_iPhone.hnbook</b> を選びます。</p><small>教材と記録はこの端末内に保存します。v1.1</small></div>');return}
 let n=pending(),done=book.titles.filter((_,i)=>state.dates[code(i)]).length;
 let next=state.last!=null&&!state.dates[code(state.last)]&&state.pos[code(state.last)]?state.last:n;
 let p=state.pos[code(next)];
 page('','<section class="hero"><small>フレーズ編　 /　'+round+'周目　 '+done+' / 20</small><div class="bar"><div style="width:'+done*5+'%"></div></div><small>UNIT '+pad(next+1)+'</small><h1>'+esc(book.titles[next])+'</h1><button class="primary block" onclick="study('+next+')">'+(p?'続きから　'+labels[p.k]:'学習を始める')+'　›</button></section><h2>ユニット一覧</h2>'+book.titles.map((t,i)=>'<button class="unit" onclick="study('+i+')"><span class="num">'+pad(i+1)+'</span><span>'+esc(t)+'</span><small>'+(state.dates[code(i)]?'完了 ✓':state.pos[code(i)]?'途中':time(book.tracks.slice(i*9,i*9+9).flat().reduce((a,c)=>a+c.sec,0)))+'</small></button>').join(''))
}
function study(i){u=i;state.last=i;hidden=false;let p=state.pos[code(i)]||{};track(p.k||0,p.b||0,false,p.t||0)}
let generation=0,pendingPlay=false;
function stop(){generation++;pendingPlay=false;audio.onloadedmetadata=null;audio.pause();audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url);url=null;cur=null}
function remember(){if(u>=0&&cur&&audio.readyState>=1){state.pos[code(u)]={k,b,t:audio.ended?0:audio.currentTime};save()}}
// Each part of a split recording carries the full drill text in the original tags.
function drillText(){
 let number=u*9+k+1;
 let text=cur.text;
 if(number===24)text=text.replace(/^(.*[^\s].*)\n\1$/gm,'$1');
 if(number===52)text=text.replace(/\bgoig to\b/g,'going to');
 const pieces=text.split(/(?=^[1-5]\))/m);
 if(pieces.length!==6)return text;
 const starts=number===104?[1,3,4,6]:[1,[89,117,126].includes(number)?3:4,6];
 const parts=book.tracks[number-1];
 if(parts.length===1)return text;
 if(starts.length!==parts.length+1)return text;
 return [pieces[0],...pieces.slice(starts[b],starts[b+1])].map(s=>s.trim()).join('\n\n');
}
function bodyText(){
 if(hidden)return '<div class="card" style="text-align:center;padding:44px 10px"><h3>本文を隠しています</h3><button onclick="reveal()">本文を見る</button></div>';
 if(cur.pairs)return '<div class="card copy">'+cur.pairs.map(([name,en,ja])=>'<div class="line"><div class="tag">'+esc(name)+'</div>'+esc(en)+'<div class="jp">'+esc(ja)+'</div></div>').join('')+'<div class="muted">'+cur.notes.map(esc).join('<br>')+'</div></div>';
 return drillText().split(/\n\s*\n/).map(t=>'<div class="card copy">'+t.split('\n').map(l=>/[ぁ-んァ-ヶ一-龥]/.test(l)?'<div class="jp">'+esc(l)+'</div>':'<div>'+esc(l)+'</div>').join('')+'</div>').join('')
}
function reveal(){hidden=!hidden;renderText()}
function renderText(){
 $('#hide').textContent=hidden?'本文を表示':'本文を隠す';
 main.innerHTML=bodyText()+'<button class="block" onclick="scrollTo(0,0)">先頭へ ↑</button>';scrollTo(0,0)
}
function track(i,j=0,play=false,t=0){
 stop();k=i;b=j;let parts=book.tracks[u*9+k];cur=parts[b];
 state.pos[code(u)]={k,b,t};save();
 page('Unit '+pad(u+1)+'　'+labels[k],'');
 document.body.classList.add('study');head.firstChild.insertAdjacentHTML('beforeend','<button id="hide" onclick="reveal()"></button>');
 head.insertAdjacentHTML('beforeend','<div class="tabs">'+labels.map((l,n)=>'<button aria-label="'+l+'" class="'+(n===k?'on':'')+'" onclick="track('+n+',0,!audio.paused)">'+(n<4?['会話','反復','役①','役②'][n]:'D'+(n-3))+'</button>').join('')+'</div><div class="muted">'+(k===2||k===3?'あなたの役は '+esc(cur.pairs[k===2?1:0][0]):esc(book.titles[u]))+(parts.length>1?'　・　分割 '+(b+1)+' / '+parts.length:'')+'</div>');
 renderText();foot.hidden=false;
 foot.innerHTML='<div class="row"><span id="clock">0:00</span><input type="range" id="seek" aria-label="再生位置" min="0" step="0.1" max="'+cur.sec+'" value="'+t+'"><span id="total">'+time(cur.sec)+'</span></div><div class="row controls"><button onclick="move(-1)" '+(!k&&!b?'disabled':'')+'>前</button><button onclick="skip(-5)">−5秒</button><button class="primary" id="play" onclick="toggle()">再生</button><button onclick="skip(5)">+5秒</button><button onclick="move(1)" '+(k===8&&b===parts.length-1?'disabled':'')+'>次</button></div><div class="row" style="margin-top:6px"><button class="grow" onclick="home()">戻る</button><button class="grow primary" onclick="finish()" '+(state.dates[code(u)]?'disabled>完了済み':'>Unit '+pad(u+1)+' を完了')+'</button></div>';
 $('#seek').oninput=e=>{audio.currentTime=+e.target.value};
 const token=generation;
 pendingPlay=play;
 function attach(source){
  if(token!==generation)return;
  url=URL.createObjectURL(source);
  audio.onloadedmetadata=()=>{if(t&&t<audio.duration)audio.currentTime=t;audio.playbackRate=state.rate};
  audio.src=url;audio.playbackRate=state.rate;if(pendingPlay)start()
 }
 if(blob)attach(blob.slice(base+cur.offset,base+cur.offset+cur.len,'audio/mpeg'));
 else access(prefix+cur.offset).then(data=>{
  if(token!==generation)return;
  if(!data||data.byteLength!==cur.len)throw Error();
  attach(new Blob([data],{type:'audio/mpeg'}))
 }).catch(()=>{if(token===generation)statusMsg('音声を読み込めませんでした。設定から教材を再登録してください。')})
}
function move(d,play=!audio.paused){let j=b+d,i=k;if(j<0&&i>0)j=book.tracks[u*9+--i].length-1;else if(j>=book.tracks[u*9+i].length){j=0;i++}if(i<9&&j>=0)track(i,j,play)}
function skip(s){if(cur)audio.currentTime=Math.max(0,Math.min(audio.currentTime+s,cur.sec))}
function start(){audio.playbackRate=state.rate;audio.play().catch(e=>{if(e.name!=='AbortError')statusMsg('再生をタップしてください。')})}
function toggle(){if(!url){pendingPlay=!pendingPlay;return}if(audio.paused)start();else audio.pause()}
audio.onplay=()=>{if($('#play'))$('#play').textContent='一時停止'};
audio.onpause=()=>{if($('#play'))$('#play').textContent='再生';remember()};
audio.ontimeupdate=()=>{if(!cur)return;$('#clock').textContent=time(audio.currentTime);$('#seek').value=audio.currentTime;if(Date.now()-stamp>1500){remember();stamp=Date.now()}};
audio.onended=()=>{if(!cur)return;let more=b+1<book.tracks[u*9+k].length;if(more||state.auto&&k<8)move(1,true);else statusMsg(k===8?'最後のドリルです。学習を終えたら完了を押してください。':'再生終了')};
addEventListener('pagehide',remember);document.addEventListener('visibilitychange',remember);
function finish(){if((k<8||b+1<book.tracks[u*9+k].length)&&!confirm('残りの音声を聴かずに、このユニットを完了しますか？'))return;
 let id=code(u),d=new Date();state.dates[id]=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());delete state.pos[id];stop();u=-1;save();home()}
function records(){
 let ids=Object.keys(state.dates).reverse();
 page('学習記録',ids.length?ids.map(id=>{let [r,i]=id.split('-');return '<div class="card"><b>'+r+'周目　Unit '+pad(+i+1)+'</b><div class="row"><input class="grow" type="date" value="'+state.dates[id]+'" onchange="editDate(\''+id+'\',this.value)"><button onclick="undo(\''+id+'\')">完了取消</button></div></div>'}).join(''):'<p>完了したユニットはまだありません。</p>')
}
function editDate(id,date){if(date){state.dates[id]=date;save()}records()}
function undo(id){if(confirm('完了を取り消しますか？')){delete state.dates[id];save();records()}}
function settings(){
 let select=(label,key,items)=>'<label>'+label+'<select onchange="state.'+key+'=Number(this.value);save();theme()">'+items.map(n=>'<option '+(state[key]===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
 let check=(label,key)=>'<label>'+label+'<input type="checkbox" '+(state[key]?'checked':'')+' onchange="state.'+key+'=this.checked;save();theme()"></label>';
 page('設定','<div class="card settings">'+select('再生速度（倍）','rate',[0.7,0.8,0.9,1,1.1,1.2,1.3,1.5,1.75,2])+select('文字サイズ','size',[16,18,20,22,24,26])+check('ユニット内で連続再生','auto')+check('ダークモード','dark')+'</div><div class="card">教材　'+(book?'登録済み ・ 202音声':'未登録')+'<button class="block" onclick="pick()">教材を登録・入れ替え</button><small>学習記録と設定は保持します。</small></div><div class="card">英語のハノン　v1.1<button class="block" onclick="updateApp()">アップデートを確認</button></div>')
}
async function updateApp(){try{
 let reg=await navigator.serviceWorker.getRegistration('./');if(!reg)throw Error();
 let refresh=()=>location.reload();
 navigator.serviceWorker.addEventListener('controllerchange',refresh,{once:true});
 await reg.update();if(!reg.installing&&!reg.waiting)refresh();else statusMsg('更新しています…')
 }catch{statusMsg('通信状態をご確認ください。')}}
function pick(){$('#file').click()}
async function read(blob){
 let h=new DataView(await blob.slice(0,8).arrayBuffer());if(h.getUint32(0)!==0x48414e31)throw Error();
 let off=h.getUint32(4,true)+8;if(off>3000000)throw Error();
 let m=JSON.parse(await blob.slice(8,off).text());if(m.titles.length!==20||m.tracks.length!==180||m.tracks.flat().length!==202)throw Error();
 let at=off;m.tracks.forEach((ps,i)=>{if(!ps.length)throw Error();for(let p of ps){if(p.offset!==at-off||!(p.len>0)||!(p.sec>0)||(i%9<4?!p.pairs?.length:!p.text))throw Error();at+=p.len}});
 if(at!==blob.size)throw Error();return [m,off]
}
function access(id){return new Promise((resolve,reject)=>{let tr=db.transaction('data','readonly'),s=tr.objectStore('data'),r=s.get(id);tr.oncomplete=()=>resolve(r.result);tr.onabort=tr.onerror=()=>reject(tr.error)})}
async function storeAudio(meta,off,file,bar){
 const parts=meta.tracks.flat();
 // Continue the same transaction via IDB callbacks only. Prepare data before each write with a small staging area.
 const batch=Date.now()+'-';
 async function write(entries){
  await new Promise((ok,no)=>{
   const tr=db.transaction('data','readwrite'),s=tr.objectStore('data');
   tr.oncomplete=ok;tr.onabort=()=>no(tr.error);
   for(const [key,value] of entries)s.put(value,key);
  })
 }
 for(let i=0;i<parts.length;i+=4){
  const data=await Promise.all(parts.slice(i,i+4).map(async p=>[batch+p.offset,await file.slice(off+p.offset,off+p.offset+p.len).arrayBuffer()]));
  await write(data);bar.value=i+data.length
 }
 await write([['book',{format:2,meta,batch}]]);
 prefix=batch;
 cleanup(batch)
}
function cleanup(batch){
 let tr=db.transaction('data','readwrite'),s=tr.objectStore('data'),r=s.get('book');
 r.onsuccess=()=>{if(r.result?.batch!==batch)return;
 let keys=s.getAllKeys();keys.onsuccess=()=>{for(let key of keys.result)if(key!=='book'&&!String(key).startsWith(batch))s.delete(key)}}
}
let prefix;
$('#file').onchange=async e=>{
 let f=e.target.files[0];if(!f||loading)return;loading=true;page('教材登録','<div class="card">教材を確認しています…<progress></progress></div>');
 try{let [m,off]=await read(f);main.firstChild.firstChild.textContent='端末に保存しています。画面を閉じないでください。';
 let bar=main.querySelector('progress');bar.max=202;bar.value=0;
 await storeAudio(m,off,f,bar);
 book=m;base=off;blob=null;loading=false;home();statusMsg('20ユニット・202音声を登録しました。')
 }catch(err){console.error(String(err));loading=false;home();statusMsg('登録できませんでした。教材ファイルと空き容量を確認してください。')}finally{e.target.value=''}
};
theme();if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>statusMsg('オフライン準備に失敗しました。'));
let req=indexedDB.open('hanon-phrase-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('data');
req.onsuccess=async()=>{db=req.result;try{let saved=await access('book');if(saved?.format===2){book=saved.meta;prefix=saved.batch;blob=null}else if(saved){blob=saved;[book,base]=await read(blob)}home()}catch{home();statusMsg('保存教材を読み込めませんでした。再登録してください。')}};
req.onerror=()=>statusMsg('端末のストレージを利用できません。');
