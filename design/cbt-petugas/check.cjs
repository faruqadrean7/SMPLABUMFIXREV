const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const viewport of [{width:390,height:844},{width:768,height:900},{width:1366,height:850}]){
      const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
      const teacher=['bank','editor','import','package'];
      for(const route of teacher){await page.goto(pathToFileURL(__dirname+'/index.html').href+'#'+route);assert(await page.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow');if(viewport.width===1366&&route!=='import')await page.screenshot({path:__dirname+'/'+route+'.png',fullPage:true});}
      if(viewport.width<701) await page.locator('.hamburger').click();
      await page.getByRole('button',{name:/Guru penyusun/}).click();
      for(const route of ['exams','wizard','rooms','publish']){await page.evaluate(route=>location.hash=route,route);await page.waitForTimeout(80);assert(await page.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow');if(viewport.width===1366&&['exams','wizard','publish'].includes(route))await page.screenshot({path:__dirname+'/'+route+'.png',fullPage:true});}
      await page.getByRole('button',{name:'Terbitkan ujian'}).click();assert(await page.locator('#modal').isVisible());assert.deepEqual(errors,[]);console.log('CBT-RUST-01 petugas OK',viewport.width);await page.close();
    }
  }finally{await browser.close()}
})();
