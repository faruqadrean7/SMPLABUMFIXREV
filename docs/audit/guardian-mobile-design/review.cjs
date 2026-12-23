const path=require('path');
const workspace=path.resolve(__dirname,'../../..');
const {chromium}=require(path.join(workspace,'node_modules/playwright'));
const fs=require('fs');
const root=__dirname;fs.mkdirSync(root,{recursive:true});
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const user={id:'guardian-demo',username:'wali-contoh',full_name:'Wali Contoh',name:'Wali Contoh',roles:['guardian'],permissions:[],profile:{name:'Wali Contoh'},mustChangePassword:false};
const children=[{id:'child-a',name:'Alya Pratama',nis:'CONTOH-A',nisn:'CONTOH-A',class_name:'8A',gender:'female',status:'active'},{id:'child-b',name:'Bima Pratama',nis:'CONTOH-B',nisn:'CONTOH-B',class_name:'7B',gender:'male',status:'active'}];
user.profile.children=children.map(child=>({...child,className:child.class_name,academicYear:'2026/2027'}));
const requests=[];
(async()=>{const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.addInitScript(()=>sessionStorage.setItem('sistlabum_access_token','design-preview-only'));
await page.route('**/api/v1/**',async route=>{const url=new URL(route.request().url());const path=url.pathname;requests.push(path);let data=[];const childId=path.match(/\/me\/children\/([^/]+)/)?.[1];const child=children.find(c=>c.id===childId)||children[0];const second=child.id==='child-b';
if(path.endsWith('/auth/me'))data={user};
else if(path.endsWith('/auth/refresh'))data={user,tokens:{accessToken:'design-preview-only'}};
else if(path.endsWith('/me/children'))data=children;
else if(/\/me\/children\/[^/]+$/.test(path))data={...child,className:child.class_name,academicYear:'2026/2027',class:{id:'class-example',name:child.class_name,academic_year:'2026/2027'},homeroom_teacher:{name:'Wali Kelas Contoh'}};
else if(path.endsWith('/attendance'))data={child,summary:{present_days:18,sick_days:0,leave_days:second?1:0,unexcused_days:0,total_effective_days:19,percentage:second?94.7:100},history:[{date:today,status:second?'izin':'hadir',check_in_time:second?null:'07:02:00',notes:''}]};
else if(path.endsWith('/grades'))data=[{subjectId:'math',subjectName:'Matematika',subjectCode:'MTK',teacherName:'Guru Contoh',score:second?79:88,finalScore:second?79:88,letterGrade:'B',passingGrade:75,isPassed:true},{subjectId:'ipa',subjectName:'IPA',subjectCode:'IPA',teacherName:'Guru Contoh',finalScore:second?81:90,letterGrade:'B',passingGrade:75,isPassed:true}];
else if(path.endsWith('/report-cards'))data={academicYear:'2026/2027',semester:'Ganjil',periodName:'Semester Ganjil',grades:[],averageScore:second?80:89};
else if(path.endsWith('/character-notes'))data={ratings:{},homeroomNote:''};
else if(path.endsWith('/progress-reports'))data=[];
else if(path.endsWith('/invoices'))data=second?[]:[{id:'invoice-demo',invoice_number:'CONTOH',student_id:child.id,period:'2026-12',due_date:'2026-12-31',total_amount:450000,paid_amount:0,status:'belum_bayar',items:[{id:'item-demo',description:'Administrasi sekolah',amount:450000,quantity:1,unit_price:450000}]}];
else if(path.endsWith('/points'))data={items:[],balancePoints:0,totalPrestasi:0,totalPelanggaran:0};
else if(path.endsWith('/schedule'))data=[{id:'schedule-example',dayOfWeek:3,dayName:'Rabu',startTime:'07.30',endTime:'09.00',subjectName:second?'Bahasa Indonesia':'Matematika',teacherName:'Guru Contoh',roomName:child.class_name}];
else if(path.endsWith('/tahfidz'))data={program_type:'reguler',records:[]};
else if(path.endsWith('/spmb-summary'))data={has_spmb_record:false,uniforms:[]};
else if(path.endsWith('/announcements'))data=[{id:'announcement-example',title:'Informasi kegiatan akhir semester',body:'Silakan melihat informasi kegiatan melalui kalender sekolah.',published_at:today}];
else if(path.includes('academic-years'))data=[{id:'year-example',name:'2026/2027',is_active:true}];
await route.fulfill({status:200,headers:{'access-control-allow-origin':'http://127.0.0.1:3109','access-control-allow-credentials':'true','access-control-allow-headers':'authorization, content-type, x-request-id, x-auth-token-transport','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify({data,meta:{total:0,page:1,limit:10,totalPages:1,unread_count:0}})});
});
const results=[];const routes=['dashboard','menu','anak','presensi','nilai','biaya','poin','konseling','notifikasi','pengumuman','anak/child-a'];
for(const width of [390,375]){await page.setViewportSize({width,height:844});for(const route of routes){try{await page.goto('http://127.0.0.1:3109/portal/ortu/'+route,{waitUntil:'networkidle',timeout:90000});await page.locator('.guardian-app').waitFor({timeout:15000});await page.waitForTimeout(150);const value=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,headings:[...document.querySelectorAll('main h1')].filter(e=>e.getBoundingClientRect().height).map(e=>e.textContent),error:!!document.querySelector('nextjs-portal'),overflow:[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,4).map(e=>({tag:e.tagName,className:e.className,right:e.getBoundingClientRect().right}))}));results.push({route,...value});await page.screenshot({path:root+'/'+(width===390?'':'375-')+route.replaceAll('/','-')+'.png',fullPage:true});console.log(JSON.stringify(results.at(-1)));}catch(error){results.push({route,width,error:error.message,url:page.url(),text:(await page.locator('body').innerText()).slice(0,500)});console.log('FAILED '+route+': '+error.message.split('\n')[0]);}}}
await page.setViewportSize({width:390,height:844});await page.goto('http://127.0.0.1:3109/portal/ortu/dashboard',{waitUntil:'networkidle'});const childResponse=page.waitForResponse(r=>r.url().endsWith('/child-b/attendance'));await page.locator('#guardian-active-child').selectOption('child-b');await childResponse;await page.waitForLoadState('networkidle');await page.getByText('Izin tidak masuk',{exact:true}).waitFor();
if(await page.getByText('Tercatat 07:02 WIB',{exact:true}).count())throw new Error('Child A tap leaked into child B dashboard');
await page.screenshot({path:root+'/dashboard-child-b.png',fullPage:true});console.log('PASS: child switch requests child B and clears child A attendance');
await page.goto('http://127.0.0.1:3109/portal/ortu/anak/child-a',{waitUntil:'networkidle'});await page.locator('#guardian-active-child').selectOption('child-b');await page.waitForURL('**/portal/ortu/anak/child-b');await page.getByRole('heading',{name:'Bima Pratama',exact:true}).waitFor();if(await page.getByText('96% Hadir',{exact:true}).count())throw new Error('Fabricated attendance fallback');console.log('PASS: profile route follows selected child');
for(const form of [{route:'presensi',button:'Ajukan Surat Izin / Sakit',title:'Pengajuan Surat Izin / Sakit Online',file:'form-izin'},{route:'konseling',button:'Ajukan Janji Temu Baru',title:'Permohonan Janji Temu Konseling',file:'form-konseling'}]){
await page.goto('http://127.0.0.1:3109/portal/ortu/'+form.route,{waitUntil:'networkidle'});
await page.getByRole('button',{name:form.button,exact:true}).click();
const dialog=page.getByRole('dialog',{name:form.title,exact:true});await dialog.waitFor();
const box=await dialog.boundingBox();if(!box||box.y<0||box.y+box.height>844)throw new Error('Form exceeds viewport: '+form.route);
await page.screenshot({path:root+'/'+form.file+'.png'});await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
if(!await page.getByRole('button',{name:form.button,exact:true}).evaluate(element=>element===document.activeElement))throw new Error('Form focus not restored');
console.log('PASS: '+form.route+' form fits viewport, closes on Escape and restores focus');
}
for(const width of [768,1024,1440]){await page.setViewportSize({width,height:900});await page.goto('http://127.0.0.1:3109/portal/ortu/dashboard',{waitUntil:'networkidle'});results.push({route:'dashboard',width,scrollWidth:await page.evaluate(()=>document.documentElement.scrollWidth)});await page.screenshot({path:root+'/dashboard-'+width+'.png',fullPage:true});}
fs.writeFileSync(root+'/review.json',JSON.stringify({label:'Sample data only. All API responses are mocked.',results,errors,childSwitchChecked:true,profileSwitchChecked:true,formsChecked:true,childBRequests:requests.filter(path=>path.includes('/child-b/'))},null,2));await browser.close();})();
