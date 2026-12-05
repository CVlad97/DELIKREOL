import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const out='/opt/ikabay-cloud/control-center/audit';
const b=await chromium.launch({executablePath:process.env.E2E_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
const results=[];
for(const width of [390,1440]) for(const route of ['/','/catalogue','/traiteurs','/traiteur/langouste-house','/langouste-house/','/connexion','/devenir-livreur','/devenir-partenaire']){
 const p=await b.newPage({viewport:{width,height:844}}); const errors=[]; p.on('pageerror',e=>errors.push(e.message.slice(0,200))); const name=(route.replace(/[^a-z0-9]+/g,'-')||'home')+'-'+width;
 try {const response=await p.goto('https://delikreol.com'+route,{waitUntil:'domcontentloaded',timeout:25000}); await p.locator("h1").first().waitFor({state:"visible",timeout:10000}).catch(()=>{}); await p.waitForTimeout(500); const data=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,brokenImages:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src')?.split('?')[0]),heading:document.querySelector('h1')?.innerText||'',buttons:[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0&&!e.innerText.trim()&&!e.getAttribute('aria-label')&&!e.getAttribute('title')&&!e.getAttribute('aria-labelledby')&&![...e.querySelectorAll('img')].some(i=>i.alt.trim())).length})); await p.screenshot({path:out+'/'+name+'.png'}); results.push({route,width,http:response.status(),...data,errors,screenshot:name+'.png'});}catch(e){results.push({route,width,error:String(e).slice(0,300)});}finally{await p.close();}
}
await b.close(); const report={at:new Date().toISOString(),results}; await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2)); console.log(JSON.stringify(report));
