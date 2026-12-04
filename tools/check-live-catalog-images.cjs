// Verify the public catalog and image layout. Fresh browser, no login/order POST.
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'backups/product-images');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function main(){
  const profile=await fs.mkdtemp(path.join(os.tmpdir(),'dacsan-photo-check-'));
  const browser=spawn(process.env.REPORT_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless','--disable-gpu','--disable-extensions','--no-first-run','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
  let socket;
  try{
    let port;for(let i=0;i<200;i++){try{port=Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(port)break;}catch{}await pause(100);}
    assert.ok(port);
    const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await once(socket,'open');
    let counter=0;const pending=new Map();
    socket.addEventListener('message',event=>{const r=JSON.parse(event.data),p=pending.get(r.id);if(p){pending.delete(r.id);clearTimeout(p.timer);r.error?p.reject(Error('Browser command failed')):p.resolve(r.result);}});
    const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++counter;const timer=setTimeout(()=>{pending.delete(id);reject(Error('Browser timeout'));},60000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});
    const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
    const wait=async expression=>{for(let i=0;i<180;i++){if(await evaluate(expression))return;await pause(500);}throw Error('Public page not ready');};
    await send('Page.enable');await send('Runtime.enable');
    const report={checkedAt:new Date().toISOString(),url:'https://dacsan.onrender.com',checks:[]};
    for(const[label,width,height]of[['desktop',1440,1050],['mobile',390,844]]){
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:label==='mobile'});
      await send('Page.navigate',{url:report.url});
      await wait('document.querySelectorAll(".card").length>0');
      await evaluate('document.querySelector("#hero-all").click();document.querySelectorAll(".card-img img").forEach(i=>i.loading="eager")');
      await wait('document.querySelectorAll(".card-img img").length===47 && [...document.querySelectorAll(".card-img img")].every(i=>i.complete&&i.naturalWidth>0)');
      const layout=await evaluate(`(()=>{const images=[...document.querySelectorAll('.card-img img')];let overflow=0,coveredBodies=0,unreachableButtons=0;for(const i of images){const b=i.parentElement.getBoundingClientRect(),r=i.getBoundingClientRect(),card=i.closest('.card'),body=card.querySelector('.card-body').getBoundingClientRect();if(r.left<b.left-1||r.right>b.right+1||r.top<b.top-1||r.bottom>b.bottom+1)overflow++;if(body.top<b.bottom-1)coveredBodies++;const button=card.querySelector('.btn-buy:not([disabled])');if(button){button.scrollIntoView({block:'center'});const a=button.getBoundingClientRect(),hit=document.elementFromPoint(a.left+a.width/2,a.top+a.height/2);if(hit!==button&&!button.contains(hit))unreachableButtons++;}}window.scrollTo(0,0);return{viewport:innerWidth,loaded:images.length,overflow,coveredBodies,unreachableButtons};})()`);
      assert.equal(layout.loaded,47);assert.equal(layout.overflow,0);assert.equal(layout.coveredBodies,0);assert.equal(layout.unreachableButtons,0);
      await pause(700);const screen=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      await fs.writeFile(path.join(output,label+'-after.png'),Buffer.from(screen.data,'base64'));
      report.checks.push({device:label,...layout});console.log(JSON.stringify({device:label,...layout}));
    }
    await send('Page.navigate',{url:report.url+'/image-credits.html'});
    await wait('document.querySelectorAll("#sources article").length===47');
    report.sourceArticles=await evaluate('document.querySelectorAll("#sources article").length');
    report.noSubmittedOrders=true;
    await fs.writeFile(path.join(output,'browser-verification.json'),JSON.stringify(report,null,2)+'\n');
    console.log('Public source page: 47 articles; verification saved.');
  }finally{
    if(socket)socket.close();if(browser.exitCode===null){const ended=once(browser,'exit');browser.kill();await ended;}
    if(path.dirname(profile)!==path.resolve(os.tmpdir())||!path.basename(profile).startsWith('dacsan-photo-check-'))throw Error('Unsafe cleanup path');
    await fs.rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:300});
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
