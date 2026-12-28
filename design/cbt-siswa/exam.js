(() => {
const $ = selector => document.querySelector(selector);
const screenRoot = $('#screen'), dialog = $('dialog');
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
const questions = [
  ['Pilihan ganda','Sebuah taman berbentuk persegi panjang memiliki panjang 12 m dan lebar 8 m. Berapa keliling taman tersebut?', ['20 m','32 m','40 m','96 m²']],
  ['Pilihan ganda kompleks','Pilih semua bilangan yang merupakan faktor dari 24.', ['3','5','6','8']],
  ['Benar atau salah','Tentukan benar atau salah untuk setiap pernyataan.', ['Setiap persegi memiliki empat sisi sama panjang.', 'Jumlah sudut dalam segitiga adalah 360°.']],
  ['Menjodohkan','Pasangkan bangun datar dengan rumus luasnya.', ['Persegi','Segitiga','Lingkaran']],
  ['Isian singkat','Sebuah segitiga memiliki alas 8 cm dan tinggi 6 cm. Berapa luasnya dalam cm²?'],
  ['Uraian','Dua persegi panjang memiliki luas yang sama. Apakah kelilingnya juga selalu sama? Jelaskan dengan contoh ukuran sisi.']
];
const answers = questions.map(()=>({})), flags = new Set();
let index=0, offline=demo==='offline', saving, deadline, clock, locked=false, submitted=false;
const button = (label,action,css='',extra='')=>`<button type="button" class="${css}" data-action="${action}" ${extra}>${label}</button>`;
function show(html,active=true){
  if(dialog.open)dialog.close();
  $('#identity').textContent=active?'Siswa Contoh · VIII A':'SMP Laboratorium UM';
  screenRoot.innerHTML=html;
  const heading=$('h1');
  heading.tabIndex=-1;
  heading.focus();
  window.scrollTo(0,0);
}
function modal(title,content){
  dialog.innerHTML='<h2 id="dialogTitle">'+title+'</h2>'+content;
  dialog.showModal();
}
function login(){
  show(`<section class="card split">
    <div class="art"><h2>Tarik napas.<br><strong>Kamu siap!</strong></h2><img alt="" src="owl.svg"></div>
    <div class="form"><div class="kicker">SMP Laboratorium UM</div><h1>Masuk ujian</h1>
    <p>Gunakan akun siswa dari portal sekolah.</p>
    <label class="field">NIS atau nama pengguna<input readonly tabindex="-1" value="Siswa Contoh"></label>
    <label class="field">Kata sandi<input readonly tabindex="-1" value="••••••••"></label>
    ${button('Masuk ke ujian →','confirm','primary full')}
    <div class="center" style="margin-top:16px"><small>Akun simulasi sudah diisi. Jika mengalami kendala saat masuk, hubungi pengawas.</small></div></div>
  </section>`,false);
}
function confirmExam(){
  show(`<section class="card narrow"><div class="kicker">Konfirmasi peserta</div><h1>Matematika</h1><p>Sumatif Tengah Semester · Kelas VIII</p>
  <dl><dt>Peserta</dt><dd>Siswa Contoh</dd><dt>Kelas</dt><dd>VIII A</dd><dt>Ruang</dt><dd>Lab Komputer 1</dd><dt>Durasi</dt><dd>15 menit · 6 soal</dd></dl>
  <form><label class="field">Token ruang<input id="token" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="000000" aria-describedby="hint"></label>
  <p id="hint" class="note">Token simulasi <b>482615</b>. Waktu mulai berjalan setelah kamu menekan Mulai ujian. Tetap di halaman ujian sampai selesai.</p>
  <p role="alert" class="alert" hidden>Token tidak sesuai. Periksa kembali dengan pengawas.</p>
  <button class="primary full">Mulai ujian</button></form>
  ${button('Ganti akun','login','full','style="margin-top:10px"')}</section>`);
  $('#token').oninput=()=>{$('[role=alert]').hidden=true};
  $('form').onsubmit=e=>{
    e.preventDefault();
    if($('#token').value!=='482615'){ $('[role=alert]').hidden=false; $('#token').focus(); return; }
    start();
  };
}
function start(){
  deadline=Date.now()+(demo==='timeout'?8000:900000);
  clock=setInterval(tick,500);
  render();
}
function tick(){
  const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  if($('.timer'))$('.timer').textContent=[Math.floor(left/60),left%60].map(n=>String(n).padStart(2,'0')).join(':');
  if(!left)finish(true);
}
function answered(i){
  const a=answers[i];
  return Object.values(a).filter(v=>v.trim()).length >= ([2,3].includes(i)?questions[i][2].length:1);
}
function stats(){
  const n=answers.filter((_,i)=>answered(i)).length;
  return `<progress aria-label="Soal terjawab" value="${n}" max="6"></progress><div class="stats"><span>${n} terjawab</span><span>${6-n} kosong</span><span>${flags.size} ragu</span></div>`;
}
function numbers(){
  return '<div class="grid">'+questions.map((_,i)=>button(String(i+1),'q'+i,flags.has(i)?'marked':answered(i)?'answered':'',
    `${index===i?'aria-current="step"':''} aria-label="Soal ${i+1}, ${answered(i)?'terjawab':'belum lengkap'}${flags.has(i)?', ragu-ragu':''}"`)).join('')+'</div>';
}
function panel(){
  return stats()+numbers()+(index===5&&!dialog.open?'':button('Periksa jawaban','review','full'));
}
function fields(){
  const options=questions[index][2];
  if(index<2)return options.map((v,i)=>`<label class="option"><input type="${index?'checkbox':'radio'}" name="${index?i:'choice'}" value="${v}"><span class="letter">${'ABCD'[i]}.</span>${v}</label>`).join('');
  if(index===2)return options.map((v,i)=>`<div class="pair" role="group" aria-label="${v}"><b>${v}</b>${['Benar','Salah'].map(k=>`<label><input type="radio" name="${i}" value="${k}">${k}</label>`).join('')}</div>`).join('');
  if(index===3)return options.map((v,i)=>`<label class="pair">${v}<select name="${i}"><option value="">Pilih rumus</option><option>s × s</option><option>π × r²</option><option>½ × a × t</option></select></label>`).join('');
  return index===4?'<label class="field">Luas (cm²)<input id="short" name="text" inputmode="decimal"></label>':'<label class="field">Jawabanmu</label><textarea aria-label="Jawabanmu" rows="6" name="text" placeholder="Tuliskan alasan dan contohmu…"></textarea>';
}
function top(){
  return `<div class="row top"><div><h1>Matematika · STS</h1><div class="status" role="status"></div></div><div class="center"><small>Sisa waktu</small><div class="timer"></div></div></div>
  ${offline?'<div class="note">Koneksi terputus. Jawaban baru masih tertunda. '+button('Sambungkan kembali','reconnect')+'</div>':''}`;
}
function status(){
  if($('.status'))$('.status').textContent=offline?'○ Menunggu koneksi':saving?'● Menyimpan…':'● Online · Tersimpan lokal';
}
function save(){
  clearTimeout(saving);
  saving=setTimeout(()=>{saving=null;status()},500);
  status();
  $('aside').innerHTML='<h2>Daftar soal</h2>'+panel();
}
function render(){
  show(top()+`<div class="exam"><section class="card"><div class="row"><b>Soal ${index+1} dari 6</b>${button('Daftar soal','list','mobile')}</div>
  <p class="prompt" id="prompt">${questions[index][1]}</p><div class="kicker">${questions[index][0]}</div>
  <div id="fields" role="group" aria-labelledby="prompt">${fields()}</div>
  <div class="actions">${button('Sebelumnya','prev','',index?'':'disabled')}<label class="flag"><input type="checkbox" id="flag" ${flags.has(index)?'checked':''}>Ragu-ragu</label>
  ${index===5?button('Periksa jawaban','review','primary'):button('Selanjutnya','next','primary')}</div></section>
  <aside class="card"><h2>Daftar soal</h2>${panel()}</aside></div>`);

  for(const field of $('#fields').querySelectorAll('input,select,textarea')){
    const a=answers[index];
    const choice=['checkbox','radio'].includes(field.type);
    if(choice)field.checked=a[field.name]===field.value;
    else field.value=a[field.name]??'';
    field.oninput=()=>{
      a[field.name]=choice&&!field.checked?'':field.value;
      save();

    };
  }
  $('#flag').onchange=()=>{if(flags.has(index))flags.delete(index);else flags.add(index);save()};
  tick(); status();
}
function review(){
  const missing=questions.flatMap((_,i)=>answered(i)?[]:[i+1]);
  show(top()+'<section class="card narrow"><h2>Periksa jawaban</h2><p>Pilih nomor untuk kembali ke soal.</p>'+stats()+numbers()+
  (missing.length?'<p class="note">Belum lengkap atau kosong di nomor '+missing.join(', ')+'.</p>':'')+
  (flags.size?'<p>Ragu-ragu di nomor '+Array.from(flags,i=>i+1).join(', ')+'.</p>':'')+
  '<div class="actions">'+button('Kembali','back')+button('Kumpulkan ujian','submit','primary',offline?'disabled':'')+'</div></section>');
  tick();status();
}
function finish(expired=false){
  if(submitted)return;
  submitted=true;
  clearInterval(clock);
  const count=answers.filter((_,i)=>answered(i)).length;
  const time=new Date().toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta'});
  show(`<section class="card narrow"><div class="center"><div class="success">✓</div><div class="kicker">Bukti simulasi</div><h1>${expired?'Waktu habis':'Ujian selesai'}</h1>
  <p>${offline?'Koneksi terputus. Hubungi pengawas untuk memeriksa penerimaan jawaban.':expired?'Simulasi ditutup otomatis.':'Terima kasih, kamu sudah menyelesaikan ujian.'}</p></div>
  <dl><dt>Ujian</dt><dd>Matematika · STS</dd><dt>Peserta</dt><dd>Siswa Contoh</dd><dt>Terisi lokal</dt><dd>${count} dari 6</dd><dt>Waktu selesai</dt><dd>${time} WIB</dd><dt>Nomor contoh</dt><dd>DEMO-08A-01</dd></dl>
  <p class="muted">Tidak ada jawaban yang dikirim ke server sekolah.</p>
  ${button('Kembali ke portal siswa','exit','full primary')}</section>`);
}
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(!action)return;
  if(/^q[0-5]$/.test(action)){index=Number(action[1]);render();return}
  const actions={
    confirm:confirmExam,login,back:render,review,
    list:()=>modal('Daftar soal',panel()+button('Tutup','close','full')),
    close:()=>dialog.close(),
    prev:()=>{index--;render()},next:()=>{index++;render()},
    reconnect:()=>{offline=false;render();save()},
    submit:()=>modal('Kumpulkan sekarang?',stats()+'<p>Setelah dikumpulkan, jawaban tidak bisa diubah.</p><div class="actions">'+button('Batal','close')+button('Ya, kumpulkan','finish','primary')+'</div>'),
    finish:()=>finish(),
    exit:()=>show('<section class="card narrow"><h1>Simulasi berakhir</h1><p>Di aplikasi sekolah, kamu kembali ke portal siswa.</p><a class="button" href="index.html">Ulangi simulasi</a></section>',false),
    unlock:()=>{locked=false;render()},
    choose:confirmExam
  };
  actions[action]?.();
});
if(params.has('portal'))confirmExam();
else if(demo==='locked'){
  locked=true;
  show('<section class="card narrow"><h1>Sesi terkunci</h1><p>Hubungi pengawas ruang. Tunjukkan kode bantuan SIM-08. Waktu tetap berjalan.</p><div class="timer"></div>'+button('Simulasikan buka kunci','unlock','primary')+'</section>');
  deadline=Date.now()+900000;clock=setInterval(tick,500);tick();
}
else if(demo==='waiting')show('<section class="card narrow"><h1>Ujian belum dibuka</h1><p>Matematika · Lab Komputer 1 · 08.00 WIB</p>'+button('Simulasikan ruang dibuka','choose','primary')+'</section>');
else if(['timeout','offline','resume'].includes(demo)){
  if(demo==='resume'){index=2;answers[0].choice='32 m';flags.add(1)}
  start();
}
else login();
})();
