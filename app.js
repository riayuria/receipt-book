
const STORAGE_KEY = "ria_receipt_book_v1";
let reviewItems = [];

const $ = (id) => document.getElementById(id);
const ledger = () => JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
const saveLedger = (rows) => localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));

function pad(n){ return String(n).padStart(2,"0"); }
function localDT(d=new Date()){
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function money(n){ return `¥${Number(n||0).toFixed(2)}`; }

function detectAmount(text){
  const clean = text.replace(/,/g,"");
  const patterns = [
    /(?:支付成功|付款成功|交易成功|实付|支付金额|付款金额|合计|金额)[^\d¥￥]{0,12}[¥￥]?\s*(\d{1,7}(?:\.\d{1,2})?)/gi,
    /[¥￥]\s*(\d{1,7}(?:\.\d{1,2})?)/g
  ];
  const vals = [];
  for (const p of patterns){
    let m; while((m=p.exec(clean))!==null){
      const v=parseFloat(m[1]); if(v>0 && v<10000000) vals.push(v);
    }
    if(vals.length) break;
  }
  if(!vals.length){
    const loose=[...clean.matchAll(/(?:^|\s)(\d{1,6}\.\d{2})(?:\s|$)/g)].map(x=>parseFloat(x[1]));
    vals.push(...loose);
  }
  return vals.length ? Math.max(...vals) : "";
}

function detectMerchant(text){
  const lines = text.split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const ignore = /(支付成功|付款成功|交易成功|微信支付|支付宝|账单详情|付款方式|支付方式|交易单号|商户单号|收款方|订单|金额|¥|￥|元|时间|完成)/i;
  const named = [
    /(?:收款方|商户|付款给|支付给)[:：\s]*([^\n]{2,30})/i
  ];
  for(const p of named){
    const m=text.match(p); if(m) return m[1].trim();
  }
  for(const line of lines){
    if(line.length>=2 && line.length<=30 && !ignore.test(line) && !/^\d[\d\s:.-]*$/.test(line)){
      return line.replace(/[<>|]/g,"").trim();
    }
  }
  return "未识别商户";
}

function detectDate(text){
  const m = text.match(/(20\d{2})[年\/\-.](\d{1,2})[月\/\-.](\d{1,2})[日\sT]*(\d{1,2})?[:：]?(\d{2})?/);
  if(!m) return localDT();
  const now=new Date();
  const hh=m[4] ?? now.getHours(), mm=m[5] ?? now.getMinutes();
  return `${m[1]}-${pad(m[2])}-${pad(m[3])}T${pad(hh)}:${pad(mm)}`;
}

function autoCategory(merchant, text=""){
  const s=(merchant+" "+text).toLowerCase();
  const rules=[
    ["六六", /(宠物|动物医院|康复|兽医|猫|pet|vet)/],
    ["餐饮", /(美团|饿了么|餐厅|饭店|咖啡|coffee|星巴克|麦当劳|肯德基|盒马|外卖|餐饮|food)/],
    ["交通", /(滴滴|高德|出租车|打车|地铁|公交|铁路|12306|航空|air|taxi)/],
    ["家居", /(宜家|ikea|家居|家具|五金|窗帘|建材|灯具|京东家居)/],
    ["运动", /(网球|球馆|健身|运动|tennis|gym)/],
    ["旅游", /(酒店|民宿|机票|携程|飞猪|booking|hotel|trip)/],
    ["医美", /(医美|皮肤|美容|诊所|clinic)/],
    ["购物", /(淘宝|天猫|京东|拼多多|抖音商城|小红书|apple|苹果|商场|购物)/],
    ["房贷", /(房贷|贷款|按揭)/]
  ];
  for(const [cat,re] of rules) if(re.test(s)) return cat;
  return "其他";
}

async function digestFile(file){
  const buf=await file.arrayBuffer();
  const hash=await crypto.subtle.digest("SHA-256",buf);
  return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,"0")).join("");
}

async function recognizeFile(file, idx, total){
  const digest=await digestFile(file);
  if(ledger().some(x=>x.digest===digest)) return {duplicate:true};

  $("progressText").textContent=`正在识别 ${idx+1}/${total}：${file.name}`;
  $("progressBar").style.width=`${Math.round((idx/total)*100)}%`;
  const url=URL.createObjectURL(file);
  try{
    const result=await Tesseract.recognize(file, "chi_sim+eng", {
      logger: m=>{
        if(m.status==="recognizing text"){
          const pct=Math.round(((idx + (m.progress||0))/total)*100);
          $("progressBar").style.width=`${pct}%`;
        }
      }
    });
    const text=result.data.text || "";
    const merchant=detectMerchant(text);
    return {
      digest,url,text,
      amount:detectAmount(text),
      merchant,
      category:autoCategory(merchant,text),
      datetime:detectDate(text)
    };
  } catch(e){
    return {digest,url,text:`OCR 失败：${e.message}`,amount:"",merchant:"未识别商户",category:"其他",datetime:localDT()};
  }
}

function renderReview(){
  const wrap=$("reviewList"); wrap.innerHTML="";
  $("reviewSection").classList.toggle("hidden", reviewItems.length===0);
  $("reviewCount").textContent=reviewItems.length ? `${reviewItems.length} 笔` : "";
  reviewItems.forEach((item, index)=>{
    const node=$("reviewTemplate").content.cloneNode(true);
    const root=node.querySelector(".review-item");
    root.querySelector(".thumb").src=item.url;
    root.querySelector(".amount").value=item.amount;
    root.querySelector(".merchant").value=item.merchant;
    root.querySelector(".category").value=item.category;
    root.querySelector(".datetime").value=item.datetime;
    root.querySelector(".ocr-text").textContent=item.text;

    root.querySelector(".save").onclick=()=>{
      const row={
        id:crypto.randomUUID(),
        digest:item.digest,
        amount:parseFloat(root.querySelector(".amount").value)||0,
        merchant:root.querySelector(".merchant").value.trim()||"未命名",
        category:root.querySelector(".category").value,
        datetime:root.querySelector(".datetime").value||localDT(),
        createdAt:new Date().toISOString()
      };
      const rows=ledger(); rows.unshift(row); saveLedger(rows);
      URL.revokeObjectURL(item.url);
      reviewItems.splice(index,1);
      renderReview(); renderLedger();
    };
    root.querySelector(".skip").onclick=()=>{
      URL.revokeObjectURL(item.url);
      reviewItems.splice(index,1);
      renderReview();
    };
    wrap.appendChild(node);
  });
}

function renderLedger(){
  const rows=ledger().sort((a,b)=>String(b.datetime).localeCompare(String(a.datetime)));
  const wrap=$("ledgerList"); wrap.innerHTML="";
  $("emptyState").classList.toggle("hidden", rows.length>0);

  const now=new Date(), ym=`${now.getFullYear()}-${pad(now.getMonth()+1)}`;
  const monthRows=rows.filter(x=>(x.datetime||"").startsWith(ym));
  $("monthTotal").textContent=money(monthRows.reduce((s,x)=>s+Number(x.amount||0),0));
  $("monthCount").textContent=monthRows.length;

  rows.slice(0,50).forEach(x=>{
    const div=document.createElement("div"); div.className="ledger-row";
    const dt=(x.datetime||"").replace("T"," ");
    div.innerHTML=`<div class="ledger-main"><strong></strong><span></span></div><div class="ledger-amount">${money(x.amount)}<small></small></div>`;
    div.querySelector("strong").textContent=x.merchant;
    div.querySelector(".ledger-main span").textContent=dt;
    div.querySelector("small").textContent=x.category;
    wrap.appendChild(div);
  });
}

$("imageInput").addEventListener("change", async e=>{
  const files=[...e.target.files];
  if(!files.length) return;
  $("progressWrap").classList.remove("hidden");
  $("progressBar").style.width="0%";
  let dup=0;
  for(let i=0;i<files.length;i++){
    const item=await recognizeFile(files[i],i,files.length);
    if(item.duplicate) dup++; else reviewItems.push(item);
  }
  $("progressBar").style.width="100%";
  $("progressText").textContent=dup ? `识别完成（跳过 ${dup} 张重复截图）` : "识别完成";
  renderReview();
  setTimeout(()=>$("progressWrap").classList.add("hidden"),1400);
  e.target.value="";
});

$("clearBtn").onclick=()=>{
  if(confirm("确定清空本机全部账单吗？此操作无法撤销。")){
    localStorage.removeItem(STORAGE_KEY); renderLedger();
  }
};

$("exportBtn").onclick=()=>{
  const rows=ledger();
  if(!rows.length){ alert("还没有账单。"); return; }
  const esc=s=>`"${String(s??"").replaceAll('"','""')}"`;
  const csv=["时间,商户,分类,金额",...rows.map(x=>[x.datetime,x.merchant,x.category,x.amount].map(esc).join(","))].join("\n");
  const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=`截图记账_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};

if("serviceWorker" in navigator){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
renderLedger();
