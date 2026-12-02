const { createApp } = require("../server");

// Sequential evaluation client. Internal evaluation details never go over HTTP.
async function createHTTPClient(db, chatbot) {
  let lastResult, active=false;
  const app=createApp({db,chatbot:{answer:async body=>{lastResult=await chatbot.answer(body);return lastResult;}}});
  const server=app.listen(0,"127.0.0.1");
  await new Promise((resolve,reject)=>{server.once("listening",resolve);server.once("error",reject);});
  const url=`http://127.0.0.1:${server.address().port}/api/chat`;
  return {
    async answer(body) {
      if(active) throw new Error("HTTP evaluation client chỉ chạy tuần tự; dùng công cụ tải riêng để thử đồng thời");
      active=true;lastResult=undefined;
      const started=performance.now();
      try {
        const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(180000)});
        const data=await response.json();
        const http={endToEndMs:Math.round(performance.now()-started),status:response.status,scope:"loopback_client_to_full_response",success:response.ok};
        if(!response.ok || !lastResult) {
          const error=new Error(data.error||"HTTP evaluation không có kết quả");
          Object.assign(error,{code:data.code||"HTTP_EVALUATION_ERROR",http});throw error;
        }
        return {...lastResult,reply:data.reply,sources:data.sources,http};
      } finally {active=false;}
    },
    close:()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())),
  };
}
module.exports={createHTTPClient};
