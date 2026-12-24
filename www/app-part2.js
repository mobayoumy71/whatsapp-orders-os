let lang=localStorage.getItem("wa-lang")||"ar";
const t=k=>(I18N[lang]&&I18N[lang][k])||I18N.en[k]||k;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* ---------- state (launch: no demo data) ---------- */
const KEY="wa-orders-os-v1";
const dayMs=864e5, now=Date.now();
const DEFAULT_NOTIF={enabled:true,unconfirmed:true,unconfirmedDelayMin:30,outFollowup:true,outDelayMin:60,daily:true,dailyTime:"21:00"};
const DEFAULT_WA={mode:"regular",ownNumber:"",phoneNumberId:"",wabaId:"",accessToken:"",apiVersion:"v27.0",serverUrl:"",serverKey:"",connectedName:"",qualityRating:""};
function emptyState(){return{
 settings:{business:"",currency:"EGP",onboardingDone:false,migrationChecked:true,notif:{...DEFAULT_NOTIF},wa:{...DEFAULT_WA}},
 zones:[],products:[],customers:[],orders:[],chats:[],statuses:[]}}
function looksLikeOldDemo(s){
 return s&&s.settings&&s.settings.business==="سوبر ماركت النور"&&
  Array.isArray(s.orders)&&s.orders.some(o=>o.id===101)&&s.orders.some(o=>o.id===111)&&
  Array.isArray(s.products)&&s.products.some(p=>p.name==="سكر 1 كجم")}
let S, demoMigrationPending=false;
try{
 const raw=localStorage.getItem(KEY);
 if(raw){S=JSON.parse(raw);
   if(looksLikeOldDemo(S)&&!(S.settings&&S.settings.migrationChecked))demoMigrationPending=true;
 }else S=emptyState();
}catch(e){S=emptyState()}
S.settings=S.settings||{};S.zones=S.zones||[];S.products=S.products||[];S.customers=S.customers||[];
S.orders=S.orders||[];S.chats=S.chats||[];S.statuses=S.statuses||[];
S.settings.notif=Object.assign({...DEFAULT_NOTIF},S.settings.notif||{});
S.settings.wa=Object.assign({...DEFAULT_WA},S.settings.wa||{});
S.orders.forEach(o=>{o.items=o.items||[];o.checklist=o.checklist||{ck1:false,ck2:false,ck3:false,ck4:false};o.delivery=+o.delivery||0});
if(S.settings.onboardingDone===undefined)S.settings.onboardingDone=!!(S.settings.business||S.orders.length||S.products.length);
const save=()=>localStorage.setItem(KEY,JSON.stringify(S));
const cust=id=>S.customers.find(c=>c.id===id)||{name:"—",phone:"",address:"",refusals:0};
const subtotal=o=>o.items.reduce((a,i)=>a+i.qty*i.price,0);
const total=o=>subtotal(o)+(+o.delivery||0);
const money=n=>new Intl.NumberFormat(lang==="ar"?"ar-EG-u-nu-latn":lang,{maximumFractionDigits:0}).format(n)+" "+S.settings.currency;
const isToday=ts=>new Date(ts).toDateString()===new Date().toDateString();
function risks(o){const c=cust(o.customerId),r=[];
 if(S.orders.some(x=>x.id!==o.id&&x.customerId===o.customerId&&Math.abs(x.created-o.created)<dayMs&&total(x)===total(o)))r.push(t("riskDup"));
 if(c.refusals>0)r.push(t("riskRefusal"));
 if(!c.address||c.address.length<12)r.push(t("riskAddress"));
 return r}
let view="dashboard",orderFilter="all",prodQuery="";
function toast(msg){const el=document.getElementById("toast");el.textContent=msg;el.style.display="block";setTimeout(()=>el.style.display="none",2200)}
function openSheet(html){document.getElementById("sheet").innerHTML=html;document.getElementById("modal").classList.add("open")}
function closeSheet(){document.getElementById("modal").classList.remove("open")}
document.getElementById("modal").addEventListener("click",e=>{if(e.target.id==="modal")closeSheet()});
const ICONS={
 dashboard:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/></svg>',
 inbox:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 12a9 9 0 1 1-16.6 4.6L3 21l4.5-1.3A9 9 0 0 1 21 12Z"/></svg>',
 orders:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h4"/></svg>',
 products:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 8h16l-1.5 12h-13L4 8Z"/><path d="M8 8a4 4 0 0 1 8 0"/></svg>',
 customers:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>',
 reports:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>',
 settings:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.5 4.5l2 2M17.5 17.5l2 2M19.5 4.5l-2 2M6.5 17.5l-2 2"/></svg>'};
/* ---------- views ---------- */
function statusBadge(o){return `<span class="badge b-${o.status}">${t(o.status)}</span>
 <span class="badge ${o.confirmed?"b-confirmed":"b-warn"}">${o.confirmed?t("isConfirmed"):t("notConfirmed")}</span>`}
function orderCard(o){const c=cust(o.customerId),r=risks(o);return `<div class="card" onclick="orderDetail(${o.id})" role="button" tabindex="0">
 <div class="row"><b class="grow">#${o.id} · ${esc(c.name)}</b><span class="total">${money(total(o))}</span></div>
 <div class="muted">${o.items.map(i=>esc(i.name)+" ×"+i.qty).join("، ")}</div>
 <div class="row" style="margin-top:8px">${statusBadge(o)}${r.map(x=>`<span class="badge b-risk">${x}</span>`).join("")}
 <span class="muted">${t(o.payment)} · ${t(o.payStatus)} · ${esc(o.assignee||"")}</span></div></div>`}
function vDashboard(){
 const today=S.orders.filter(o=>isToday(o.created));
 const rev=today.filter(o=>o.status!=="cancelled").reduce((a,o)=>a+total(o),0);
 const pend=S.orders.filter(o=>["new","confirmed","preparing","out"].includes(o.status)).length;
 const unc=S.orders.filter(o=>!o.confirmed&&o.status!=="cancelled"&&o.status!=="delivered").length;
 const days=[...Array(7)].map((_,i)=>{const d=new Date(now-(6-i)*dayMs);
   const v=S.orders.filter(o=>new Date(o.created).toDateString()===d.toDateString()&&o.status!=="cancelled").reduce((a,o)=>a+total(o),0);
   return{label:d.toLocaleDateString(lang==="ar"?"ar-EG-u-nu-latn":lang,{weekday:"short"}),v}});
 const max=Math.max(...days.map(d=>d.v),1);
 const sold={};S.orders.filter(o=>o.status!=="cancelled").forEach(o=>o.items.forEach(i=>sold[i.name]=(sold[i.name]||0)+i.qty));
 const best=Object.entries(sold).sort((a,b)=>b[1]-a[1]).slice(0,5);
 return `<h2>${t("dashboard")}</h2>${S.orders.length===0?`<div class="card" style="background:#e7f8ee"><b>${t("emptyDash")}</b>${waLinkHtml()}</div>`:""}
 <div class="grid2">
  <div class="card stat"><div class="num">${today.length}</div><div class="lbl">${t("todayOrders")}</div></div>
  <div class="card stat"><div class="num">${money(rev)}</div><div class="lbl">${t("todayRevenue")}</div></div>
  <div class="card stat"><div class="num">${pend}</div><div class="lbl">${t("pending")}</div></div>
  <div class="card stat"><div class="num" style="color:var(--amber)">${unc}</div><div class="lbl">${t("unconfirmed")}</div></div>
 </div>
 <div class="card"><b>${t("last7")}</b><div class="bars">${days.map(d=>`<div class="bar"><i style="height:${Math.max(4,d.v/max*78)}px"></i><span>${d.label}</span></div>`).join("")}</div></div>
 <div class="card"><b>${t("bestSellers")}</b>${best.map(([n,q])=>`<div class="kv"><span>${esc(n)}</span><b>×${q}</b></div>`).join("")||`<div class="empty">${t("noData")}</div>`}</div>
 <div class="card" style="background:var(--amberbg)"><b>${t("banTitle")}</b><div>${t("banTips")}</div></div>`;
}
function waLinkHtml(){
 const wa=S.settings.wa,num=(wa.ownNumber||"").replace(/\D/g,"");
 if(!num)return "";
 const link=`https://wa.me/${num}?text=${encodeURIComponent(t("orderGreeting").replace("{biz}",S.settings.business||"احسبلي"))}`;
 return `<div style="margin-top:10px"><label>${t("myWaLink")}</label>
 <div class="row"><input readonly value="${link}" style="flex:1">
 <button class="btn small" onclick="navigator.clipboard&&navigator.clipboard.writeText('${link}');toast(t('copied'))">${t("copy")}</button></div>
 <div class="muted">${t("myWaLinkNote")}</div></div>`;
}
function vInbox(){
 const wa=S.settings.wa;
 if(wa.mode!=="cloud"||!wa.serverUrl||!wa.serverKey){
  return `<h2>${t("inbox")}</h2>
  <div class="card"><b>${t("inboxSetupTitle")}</b><div class="muted" style="margin:8px 0">${t("inboxSetupNote")}</div>
  <button class="btn" style="width:100%" onclick="view='settings';render()">${t("goSettings")}</button></div>
  ${waLinkHtml()?`<div class="card">${waLinkHtml()}</div>`:""}`;
 }
 const chats=S.chats.slice().reverse();
 return `<h2>${t("inbox")}</h2>
 <div class="row" style="margin-bottom:12px">
  <button class="btn grow" onclick="fetchInbox()">${t("refresh")}</button>
  <label class="switch" style="margin:0"><input type="checkbox" id="autoRef" ${autoRefreshOn?"checked":""} onchange="toggleAutoRefresh(this.checked)"><span>${t("autoRefresh")}</span></label>
 </div>
 <div id="inboxMsg" class="muted" style="margin-bottom:8px">${esc(inboxStatus)}</div>
 ${chats.map(ch=>{const c=cust(ch.customerId);return `<div class="card">
   <div class="row"><b class="grow">${esc(ch.name||c.name||ch.from||"")}</b>
   ${ch.read?"":`<span class="badge b-warn">${t("unread")}</span>`}
   <span class="muted">${new Date(ch.at).toLocaleString(lang==="ar"?"ar-EG-u-nu-latn":lang)}</span></div>
   <div class="chatmsg">${esc(ch.text)}</div>
   <div class="row">
   ${ch.converted?`<span class="badge b-confirmed">${t("converted")}</span>`:
   `<button class="btn small" onclick="convertChat('${ch.id}')">${t("convert")}</button>`}
   ${ch.read?"":`<button class="btn small ghost" onclick="markChatRead('${ch.id}')">${t("markRead")}</button>`}
   </div>
   <div class="row" style="margin-top:8px"><input id="reply-${cssId(ch.id)}" placeholder="${t("replyHint")}" style="flex:1">
   <button class="btn small" onclick="replyChat('${ch.id}')">${t("sendReply")}</button></div>
   <div class="muted" style="margin-top:6px">${t("windowWarn")}</div>
 </div>`}).join("")||`<div class="empty">${t("noMessages")}</div>`}
 ${S.statuses.length?`<div class="card"><b>${t("statuses")}</b>${S.statuses.slice(-10).reverse().map(s=>`<div class="kv"><span>${esc(s.recipient||"")}</span><b>${esc(s.status)}</b></div>`).join("")}</div>`:""}`;
}
const cssId=id=>String(id).replace(/[^a-zA-Z0-9_-]/g,"_");
function vOrders(){
 const filters=["all","new","confirmed","preparing","out","delivered","cancelled"];
 const list=S.orders.filter(o=>orderFilter==="all"||o.status===orderFilter).slice().reverse();
 return `<h2>${t("orders")}</h2>
 <div class="chips">${filters.map(f=>`<button class="chip ${orderFilter===f?"on":""}" onclick="orderFilter='${f}';render()">${t(f)}</button>`).join("")}</div>
 <button class="btn" style="width:100%;margin-bottom:12px" onclick="newOrderForm()">${t("newOrder")}</button>
 ${list.map(orderCard).join("")||`<div class="empty">${t("emptyOrders")}</div>`}`;
}
function vProducts(){
 const list=S.products.filter(p=>p.name.toLowerCase().includes(prodQuery.toLowerCase()));
 return `<h2>${t("products")}</h2>
 <input placeholder="${t("search")}" value="${esc(prodQuery)}" oninput="prodQuery=this.value;render(true)">
 <div class="row" style="margin:12px 0"><button class="btn grow" onclick="productForm()">${t("addProduct")}</button>
 <button class="btn ghost" onclick="shareCatalog()">${t("catalogShare")}</button></div>
 ${list.map(p=>`<div class="card"><div class="row"><b class="grow">${esc(p.name)}</b><span class="total">${money(p.price)}</span></div>
  <div class="row" style="margin-top:6px"><span class="badge ${p.stock===0?"b-risk":p.stock<=10?"b-warn":"b-confirmed"}">${p.stock===0?t("outStock"):p.stock<=10?t("lowStock"):t("inStock")} · ${t("stock")}: ${p.stock}</span>
  <span class="grow"></span><button class="btn small ghost" onclick="productForm(${p.id})">${t("edit")}</button>
  <button class="btn small danger" onclick="delProduct(${p.id})">${t("del")}</button></div></div>`).join("")||`<div class="empty">${t("noData")}</div>`}`;
}
function vCustomers(){
 return `<h2>${t("customers")}</h2><button class="btn" style="width:100%;margin-bottom:12px" onclick="customerForm()">${t("addCustomer")}</button>${S.customers.length?S.customers.map(c=>{
  const os=S.orders.filter(o=>o.customerId===c.id);
  return `<div class="card" onclick="customerDetail(${c.id})" role="button" tabindex="0">
   <div class="row"><b class="grow">${esc(c.name)}</b><span class="badge ${c.optIn?"b-confirmed":"b-warn"}">${t("optIn")}: ${c.optIn?t("yes"):t("no")}</span></div>
   <div class="muted">${esc(c.phone)} · ${esc(c.address||"—")} · ${t("orders")}: ${os.length}${c.refusals?` · <span class="badge b-risk">${t("riskRefusal")} ×${c.refusals}</span>`:""}</div>
  </div>`}).join(""):`<div class="empty">${t("emptyCustomers")}</div>`}`;
}
function vReports(){
 const del=S.orders.filter(o=>o.status==="delivered"),ref=S.orders.filter(o=>o.status==="cancelled");
 const collected=S.orders.filter(o=>o.payStatus==="paid").reduce((a,o)=>a+total(o),0);
 const outstanding=S.orders.filter(o=>o.payStatus!=="paid"&&o.status!=="cancelled").reduce((a,o)=>a+total(o),0);
 return `<h2>${t("reports")}</h2>
 <div class="card"><b>${t("reportTitle")}</b>
  <div class="kv"><span>${t("deliveredCount")}</span><b>${del.length}</b></div>
  <div class="kv"><span>${t("refusedCount")}</span><b>${ref.length}</b></div>
  <div class="kv"><span>${t("collected")}</span><b>${money(collected)}</b></div>
  <div class="kv"><span>${t("outstanding")}</span><b>${money(outstanding)}</b></div></div>
 <div class="card"><b>${t("metaCalc")}</b>
  <label>${t("marketing")}</label><input id="mMkt" type="number" min="0" value="500" oninput="metaCalc()">
  <label>${t("utility")}</label><input id="mUtl" type="number" min="0" value="1000" oninput="metaCalc()">
  <label>${t("service")}</label><input id="mSvc" type="number" min="0" value="1500" oninput="metaCalc()">
  <div class="kv" style="margin-top:10px"><span>${t("estCost")}</span><b id="mOut"></b></div>
  <div class="muted">${t("metaNote")}</div></div>
 <button class="btn ghost" style="width:100%" onclick="exportCsv()">${t("exportCsv")}</button>`;
}
function vSettings(){
 return `<h2>${t("settings")}</h2>
 <div class="card">
  <label>${t("businessName")}</label><input id="setBiz" value="${esc(S.settings.business)}">
  <label>${t("currency")}</label><select id="setCur">${["EGP","SAR","AED","KWD","QAR","USD"].map(c=>`<option ${S.settings.currency===c?"selected":""}>${c}</option>`).join("")}</select>
  <button class="btn" style="width:100%;margin-top:14px" onclick="saveSettings()">${t("save")}</button></div>
 <div class="card"><b>${t("zones")}</b>
  ${S.zones.map(z=>`<div class="kv"><span>${esc(z.name)}</span><span>${money(z.fee)} <button class="btn small danger" onclick="delZone(${z.id})">${t("del")}</button></span></div>`).join("")}
  <label>${t("zoneName")}</label><input id="zoneName">
  <label>${t("fee")}</label><input id="zoneFee" type="number" min="0" value="30">
  <button class="btn ghost" style="width:100%;margin-top:12px" onclick="addZone()">${t("addZone")}</button></div>
 <div class="card"><b>${t("language")}</b>
  <select id="setLang" onchange="lang=this.value;localStorage.setItem('wa-lang',lang);render();scheduleNotifications()">
  ${[["ar","العربية"],["en","English"],["fr","Français"],["es","Español"],["tr","Türkçe"],["ur","اردو"]].map(([v,n])=>`<option value="${v}" ${lang===v?"selected":""}>${n}</option>`).join("")}</select></div>
 <div class="card"><b>${t("notifTitle")}</b>
  <div class="muted" style="margin:6px 0">${t("notifNote")}</div>
  <div class="row"><span class="badge ${notifPermState==="granted"?"b-confirmed":"b-warn"}" id="notifState">${notifPermState==="granted"?t("notifOn"):t("notifOff")}</span>
  <button class="btn small grow" onclick="enableNotifications()">${t("notifEnable")}</button></div>
  <label class="switch"><input type="checkbox" id="nEnabled" ${S.settings.notif.enabled?"checked":""} onchange="saveNotifSettings()"><span>${t("notifTitle")}</span></label>
  <label class="switch"><input type="checkbox" id="nUnc" ${S.settings.notif.unconfirmed?"checked":""} onchange="saveNotifSettings()"><span class="grow">${t("notifUnconfirmed")}</span>
   <select id="nUncDelay" style="width:118px" onchange="saveNotifSettings()">${[10,15,30,60,120].map(m=>`<option value="${m}" ${S.settings.notif.unconfirmedDelayMin===m?"selected":""}>${m} ${t("minutes")}</option>`).join("")}</select></label>
  <label class="switch"><input type="checkbox" id="nOut" ${S.settings.notif.outFollowup?"checked":""} onchange="saveNotifSettings()"><span class="grow">${t("notifOut")}</span>
   <select id="nOutDelay" style="width:118px" onchange="saveNotifSettings()">${[30,60,90,120,180].map(m=>`<option value="${m}" ${S.settings.notif.outDelayMin===m?"selected":""}>${m} ${t("minutes")}</option>`).join("")}</select></label>
  <label class="switch"><input type="checkbox" id="nDaily" ${S.settings.notif.daily?"checked":""} onchange="saveNotifSettings()"><span class="grow">${t("notifDaily")}</span>
   <input type="time" id="nDailyTime" style="width:128px" value="${S.settings.notif.dailyTime}" onchange="saveNotifSettings()"></label>
  <button class="btn ghost" style="width:100%;margin-top:12px" onclick="testNotification()">${t("notifTest")}</button></div>
 ${waSettingsHtml()}
 <div class="card"><b>${t("privacyTitle")}</b><div class="muted" style="margin-top:6px">${t("privacyNote")}</div></div>
 <div class="card"><button class="btn danger" style="width:100%" onclick="deleteAllData()">${t("deleteAll")}</button></div>`;
}
const VIEWS={dashboard:vDashboard,inbox:vInbox,orders:vOrders,products:vProducts,customers:vCustomers,reports:vReports,settings:vSettings};
function render(keepFocus){
 document.documentElement.lang=lang;document.documentElement.dir=I18N[lang].dir;
 document.getElementById("langSel").value=lang;
 document.getElementById("bizSub").textContent=S.settings.business;
 document.getElementById("appHeader").classList.toggle("hidden",view!=="dashboard");
 document.getElementById("main").classList.toggle("no-top",view!=="dashboard");
 document.getElementById("main").innerHTML=S.settings.onboardingDone?VIEWS[view]():vOnboarding();
 document.getElementById("bottomNav").innerHTML=Object.keys(VIEWS).map(v=>
  `<button class="${view===v?"on":""}" onclick="view='${v}';render()">${ICONS[v]}<span>${t(v)}</span></button>`).join("");
 if(view==="reports")metaCalc();
 if(keepFocus){const i=document.querySelector("main input");if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}}
}
document.getElementById("langSel").addEventListener("change",e=>{lang=e.target.value;localStorage.setItem("wa-lang",lang);render();scheduleNotifications()});
/* ---------- actions ---------- */
const FLOW=["new","confirmed","preparing","out","delivered"];
function orderDetail(id){const o=S.orders.find(x=>x.id===id),c=cust(o.customerId),r=risks(o);
 const tpl=t("tplConfirm").replace("{name}",c.name).replace("{id}",o.id).replace("{total}",money(total(o)));
 openSheet(`<h3>#${o.id} · ${esc(c.name)}</h3>
 <div class="row">${statusBadge(o)}${r.map(x=>`<span class="badge b-risk">${x}</span>`).join("")}</div>
 <div class="kv"><span>${t("phone")}</span><b>${esc(c.phone)}</b></div>
 <div class="kv"><span>${t("address")}</span><b>${esc(c.address||"—")}</b></div>
 <table>${o.items.map(i=>`<tr><td>${esc(i.name)} ×${i.qty}</td><td>${money(i.qty*i.price)}</td></tr>`).join("")}
 <tr><td>${t("deliveryFee")}</td><td>${money(o.delivery)}</td></tr>
 <tr><td><b>${t("total")}</b></td><td class="total">${money(total(o))}</td></tr></table>
 <label>${t("assignee")}</label><input id="oAssignee" value="${esc(o.assignee||"")}">
 <label>${t("payment")}</label><select id="oPay">${["cod","card","wallet"].map(p=>`<option value="${p}" ${o.payment===p?"selected":""}>${t(p)}</option>`).join("")}</select>
 <label>${t("paid")}/${t("unpaid")}</label><select id="oPayStatus">${["paid","unpaid"].map(p=>`<option value="${p}" ${o.payStatus===p?"selected":""}>${t(p)}</option>`).join("")}</select>
 ${!o.confirmed&&o.status!=="cancelled"?`<h3 style="margin-top:16px">${t("confirmChecklist")}</h3>
  ${["ck1","ck2","ck3","ck4"].map(k=>`<label class="check"><input type="checkbox" id="${k}" ${o.checklist[k]?"checked":""} onchange="ckChange(${o.id})"><span>${t(k)}</span></label>`).join("")}
  <button class="btn" id="confirmBtn" style="width:100%" ${Object.values(o.checklist).every(Boolean)?"":"disabled"} onclick="confirmOrder(${o.id})">${t("confirmOrder")}</button>`:""}
 <div class="row" style="margin-top:14px">
  ${FLOW.includes(o.status)&&o.status!=="delivered"?`<button class="btn grow" onclick="advanceOrder(${o.id})">${t("advance")}: ${t(FLOW[FLOW.indexOf(o.status)+1])}</button>`:""}
  <button class="btn ghost grow" onclick="sendToCustomer('${esc(c.phone)}',orderMessage(S.orders.find(x=>x.id===${o.id}),'confirm'))">${t("sendWa")}</button>
 </div>
 ${o.status!=="cancelled"&&o.status!=="delivered"?`<label>${t("refusalReason")}</label><input id="oRefusal" value="${esc(o.refusalReason)}">
 <button class="btn danger" style="width:100%;margin-top:10px" onclick="cancelOrder(${o.id})">${t("cancel")}</button>`:""}
 ${o.refusalReason?`<div class="muted" style="margin-top:10px">${t("refusalReason")}: ${esc(o.refusalReason)}</div>`:""}
 <button class="btn ghost" style="width:100%;margin-top:12px" onclick="saveOrderMeta(${o.id})">${t("save")}</button>
 <button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeSheet()">${t("close")}</button>`);
}
function ckChange(id){const o=S.orders.find(x=>x.id===id);
 ["ck1","ck2","ck3","ck4"].forEach(k=>o.checklist[k]=document.getElementById(k).checked);save();
 const b=document.getElementById("confirmBtn");if(b)b.disabled=!Object.values(o.checklist).every(Boolean)}
function confirmOrder(id){const o=S.orders.find(x=>x.id===id);o.confirmed=true;if(o.status==="new")o.status="confirmed";save();closeSheet();render();toast(t("saved"));scheduleNotifications()}
function advanceOrder(id){const o=S.orders.find(x=>x.id===id);const n=FLOW[FLOW.indexOf(o.status)+1];
 if(n&&n!=="new"&&!o.confirmed&&o.status==="new"){toast(t("confirmChecklist"));return}
 o.status=n;if(n==="out")o.outSince=Date.now();if(n==="delivered"&&o.payment==="cod")o.payStatus="paid";save();closeSheet();render();scheduleNotifications();if(n==="out"||n==="delivered")sendToCustomer(cust(o.customerId).phone,orderMessage(o,n))}
function cancelOrder(id){const o=S.orders.find(x=>x.id===id);o.status="cancelled";
 o.refusalReason=document.getElementById("oRefusal").value;const c=cust(o.customerId);if(c.id)c.refusals=(c.refusals||0)+1;
 save();closeSheet();render();scheduleNotifications()}
function saveOrderMeta(id){const o=S.orders.find(x=>x.id===id);
 o.assignee=document.getElementById("oAssignee").value;o.payment=document.getElementById("oPay").value;
 o.payStatus=document.getElementById("oPayStatus").value;save();closeSheet();render();toast(t("saved"))}
function convertChat(chatId){const ch=S.chats.find(x=>String(x.id)===String(chatId)),c=cust(ch.customerId);
 openSheet(`<h3>${t("convert")} · ${esc(c.name)}</h3><div class="chatmsg">${esc(ch.text)}</div>
 <label>${t("selectProduct")}</label><select id="cvProduct">${S.products.map(p=>`<option value="${p.id}">${esc(p.name)} — ${money(p.price)}</option>`).join("")}</select>
 <label>${t("qty")}</label><input id="cvQty" type="number" min="1" value="1">
 <label>${t("zones")}</label><select id="cvZone">${S.zones.map(z=>`<option value="${z.fee}">${esc(z.name)} — ${money(z.fee)}</option>`).join("")}</select>
 <label>${t("payment")}</label><select id="cvPay">${["cod","card","wallet"].map(p=>`<option value="${p}">${t(p)}</option>`).join("")}</select>
 <button class="btn" style="width:100%;margin-top:14px" onclick="doConvert('${chatId}')">${t("convert")}</button>
 <button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeSheet()">${t("close")}</button>`)}
function doConvert(chatId){const ch=S.chats.find(x=>String(x.id)===String(chatId));
 const p=S.products.find(x=>x.id==document.getElementById("cvProduct").value);
 const qty=Math.max(1,+document.getElementById("cvQty").value||1);
 const id=(S.orders.length?Math.max(...S.orders.map(o=>o.id)):100)+1;
 S.orders.push({id,customerId:ch.customerId,items:[{name:p.name,qty,price:p.price}],
  delivery:+document.getElementById("cvZone").value,status:"new",confirmed:false,
  checklist:{ck1:false,ck2:false,ck3:false,ck4:false},payment:document.getElementById("cvPay").value,
  payStatus:"unpaid",assignee:"",refusalReason:"",created:Date.now()});
 ch.converted=true;save();closeSheet();view="orders";render();toast(t("orderCreated"));scheduleNotifications()}
function newOrderForm(){openSheet(`<h3>${t("newOrder")}</h3>
 <label>${t("customerName")}</label><select id="noCust">${S.customers.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
 <label>${t("selectProduct")}</label><select id="noProduct">${S.products.map(p=>`<option value="${p.id}">${esc(p.name)} — ${money(p.price)}</option>`).join("")}</select>
 <label>${t("qty")}</label><input id="noQty" type="number" min="1" value="1">
 <label>${t("zones")}</label><select id="noZone">${S.zones.map(z=>`<option value="${z.fee}">${esc(z.name)} — ${money(z.fee)}</option>`).join("")}</select>
 <label>${t("payment")}</label><select id="noPay">${["cod","card","wallet"].map(p=>`<option value="${p}">${t(p)}</option>`).join("")}</select>
 <button class="btn" style="width:100%;margin-top:14px" onclick="doNewOrder()">${t("save")}</button>
 <button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeSheet()">${t("close")}</button>`)}
function doNewOrder(){const p=S.products.find(x=>x.id==document.getElementById("noProduct").value);
 const id=(S.orders.length?Math.max(...S.orders.map(o=>o.id)):100)+1;
 S.orders.push({id,customerId:+document.getElementById("noCust").value,
  items:[{name:p.name,qty:Math.max(1,+document.getElementById("noQty").value||1),price:p.price}],
  delivery:+document.getElementById("noZone").value,status:"new",confirmed:false,
  checklist:{ck1:false,ck2:false,ck3:false,ck4:false},payment:document.getElementById("noPay").value,
  payStatus:"unpaid",assignee:"",refusalReason:"",created:Date.now()});
 save();closeSheet();render();toast(t("orderCreated"));scheduleNotifications()}
function productForm(id){const p=S.products.find(x=>x.id===id)||{name:"",price:"",stock:""};
 openSheet(`<h3>${id?t("edit"):t("addProduct")}</h3>
 <label>${t("name")}</label><input id="pName" value="${esc(p.name)}">
 <label>${t("price")}</label><input id="pPrice" type="number" min="0" value="${p.price}">
 <label>${t("stock")}</label><input id="pStock" type="number" min="0" value="${p.stock}">
 <button class="btn" style="width:100%;margin-top:14px" onclick="saveProduct(${id||0})">${t("save")}</button>
 <button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeSheet()">${t("close")}</button>`)}
function saveProduct(id){const name=document.getElementById("pName").value.trim();if(!name)return;
 const data={name,price:+document.getElementById("pPrice").value||0,stock:+document.getElementById("pStock").value||0};
 if(id)Object.assign(S.products.find(x=>x.id===id),data);
 else S.products.push({id:Date.now(),...data});
 save();closeSheet();render();toast(t("saved"))}
function delProduct(id){S.products=S.products.filter(p=>p.id!==id);save();render()}
function shareCatalog(){const text=S.settings.business+"\n"+S.products.filter(p=>p.stock>0).map(p=>`${p.name} — ${money(p.price)}`).join("\n");
 openSheet(`<h3>${t("catalogShare")}</h3><textarea rows="10" readonly id="catText">${esc(text)}</textarea>
 <button class="btn" style="width:100%;margin-top:12px" onclick="window.open('https://wa.me/?text='+encodeURIComponent(document.getElementById('catText').value),'_blank')">${t("shareCatalogWa")}</button>
 <button class="btn ghost" style="width:100%;margin-top:8px" onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('catText').value);toast(t('copied'))">${t("copy")}</button>
 <button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeSheet()">${t("close")}</button>`)}
function customerDetail(id){const c=cust(id),os=S.orders.filter(o=>o.customerId===id);
 const last=os[os.length-1];
 const tpls=[t("tplConfirm").replace("{name}",c.name).replace("{id}",last?last.id:"—").replace("{total}",last?money(total(last)):"—"),t("tplOut"),t("tplThanks")];
 openSheet(`<h3>${esc(c.name)}</h3>
 <div class="kv"><span>${t("phone")}</span><b>${esc(c.phone)}</b></div>
 <div class="kv"><span>${t("address")}</span><b>${esc(c.address||"—")}</b></div>
 <div class="kv"><span>${t("optIn")}</span><b>${c.optIn?t("yes"):t("no")}</b></div>
 <h3 style="margin-top:16px">${t("templates")}</h3>
 ${tpls.map((x,i)=>`<div class="chatmsg">${esc(x)}<div style="margin-top:6px"><button class="btn small" onclick="sendToCustomer('${esc(c.phone)}',customerTpl(${id},${i}))">${t("sendWa")}</button></div></div>`).join("")}
 <h3 style="margin-top:16px">${t("orderHistory")}</h3>
 ${os.slice().reverse().map(o=>`<div class="kv"><span>#${o.id} · ${t(o.status)}</span><b>${money(total(o))}</b></div>`).join("")||`<div class="empty">${t("noData")}</div>`}
 <button class="btn ghost" style="width:100%;margin-top:12px" onclick="closeSheet()">${t("close")}</button>`)}
function customerTpl(id,i){const c=cust(id),os=S.orders.filter(o=>o.customerId===id),last=os[os.length-1];
 return [t("tplConfirm").replace("{name}",c.name).replace("{id}",last?last.id:"—").replace("{total}",last?money(total(last)):"—"),t("tplOut"),t("tplThanks")][i]}
function metaCalc(){const m=+document.getElementById("mMkt").value||0,u=+document.getElementById("mUtl").value||0,s=+document.getElementById("mSvc").value||0;
 const cost=m*0.0644+u*0.0036+Math.max(0,s-1000)*0.0036;
 document.getElementById("mOut").textContent="$"+cost.toFixed(2)}
function exportCsv(){const rows=[["id","customer","phone","status","confirmed","items","delivery","total","payment","payStatus","assignee","created"]];
 S.orders.forEach(o=>{const c=cust(o.customerId);rows.push([o.id,c.name,c.phone,o.status,o.confirmed,
  o.items.map(i=>i.name+" x"+i.qty).join("; "),o.delivery,total(o),o.payment,o.payStatus,o.assignee,new Date(o.created).toISOString()])});
 const csv="\ufeff"+rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(",")).join("\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
 a.download="orders.csv";a.click();URL.revokeObjectURL(a.href)}
function saveSettings(){S.settings.business=document.getElementById("setBiz").value.trim()||S.settings.business;
 S.settings.currency=document.getElementById("setCur").value;save();render();toast(t("saved"))}
function addZone(){const n=document.getElementById("zoneName").value.trim();if(!n)return;
 S.zones.push({id:Date.now(),name:n,fee:+document.getElementById("zoneFee").value||0});save();render()}
function delZone(id){S.zones=S.zones.filter(z=>z.id!==id);save();render()}


/* ---------- launch: onboarding, WhatsApp linking, Cloud API ---------- */
let onboardStep=0, inboxStatus="", autoRefreshOn=false, autoRefreshTimer=null, waTemplates=[];
function deleteAllData(){
 if(!confirm(t("deleteAllWarn")))return;
 localStorage.removeItem(KEY);localStorage.removeItem("ehsebly-notified");
 S=emptyState();demoMigrationPending=false;onboardStep=0;view="dashboard";
 save();render();toast(t("saved"));scheduleNotifications();
}
function resolveDemoMigration(wipe){
 S.settings.migrationChecked=true;
 if(wipe){const keepLang=lang;S=emptyState();localStorage.removeItem("ehsebly-notified");onboardStep=0}
 else S.settings.onboardingDone=true;
 demoMigrationPending=false;save();closeSheet();view="dashboard";render();scheduleNotifications();
}
function showDemoMigration(){
 openSheet(`<h3>${t("demoFound")}</h3><div class="muted" style="margin:8px 0">${t("demoFoundNote")}</div>
 <button class="btn danger" style="width:100%" onclick="resolveDemoMigration(true)">${t("wipeDemo")}</button>
 <button class="btn ghost" style="width:100%;margin-top:8px" onclick="resolveDemoMigration(false)">${t("keepData")}</button>`);
}
function vOnboarding(){
 const steps=[t("stepBiz"),t("stepZones"),t("stepProducts"),t("stepWa")];
 let body="";
 if(onboardStep===0)body=`
  <label>${t("businessName")}</label><input id="obBiz" value="${esc(S.settings.business)}">
  <label>${t("currency")}</label><select id="obCur">${["EGP","SAR","AED","KWD","QAR","USD"].map(c=>`<option ${S.settings.currency===c?"selected":""}>${c}</option>`).join("")}</select>
  <label>${t("yourWa")}</label><input id="obWa" inputmode="tel" placeholder="2010xxxxxxxx" value="${esc(S.settings.wa.ownNumber)}">`;
 else if(onboardStep===1)body=`
  ${S.zones.map(z=>`<div class="kv"><span>${esc(z.name)}</span><span>${money(z.fee)} <button class="btn small danger" onclick="delZone(${z.id})">${t("del")}</button></span></div>`).join("")}
  <label>${t("zoneName")}</label><input id="zoneName">
  <label>${t("fee")}</label><input id="zoneFee" type="number" min="0" value="30">
  <button class="btn ghost" style="width:100%;margin-top:12px" onclick="addZone()">${t("addZone")}</button>`;
 else if(onboardStep===2)body=`
  ${S.products.map(p=>`<div class="kv"><span>${esc(p.name)}</span><b>${money(p.price)}</b></div>`).join("")}
  <label>${t("name")}</label><input id="obPName">
  <label>${t("price")}</label><input id="obPPrice" type="number" min="0">
  <label>${t("stock")}</label><input id="obPStock" type="number" min="0" value="10">
  <button class="btn ghost" style="width:100%;margin-top:12px" onclick="obAddProduct()">${t("addProduct")}</button>`;
 else body=`
  <label class="check"><input type="radio" name="obMode" value="regular" ${S.settings.wa.mode!=="cloud"?"checked":""}><span><b>${t("waRegular")}</b><br><span class="muted">${t("waRegularNote")}</span></span></label>
  <label class="check"><input type="radio" name="obMode" value="cloud" ${S.settings.wa.mode==="cloud"?"checked":""}><span><b>${t("waCloud")}</b><br><span class="muted">${t("waCloudNote")}</span></span></label>
  <div class="muted">${t("setupGuide")}: ${t("settings")} ← ${t("waMode")}</div>`;
 return `<h2>${t("welcome")}</h2><div class="card">
  <div class="muted">${t("welcomeNote")}</div>
  <div class="chips" style="margin:12px 0">${steps.map((s,i)=>`<span class="chip ${i===onboardStep?"on":""}">${i+1}. ${s}</span>`).join("")}</div>
  ${body}
  <div class="row" style="margin-top:16px">
   ${onboardStep>0?`<button class="btn ghost" onclick="onboardStep--;render()">${t("back")}</button>`:""}
   ${onboardStep<3?`<button class="btn grow" onclick="obNext()">${t("next")}</button>
   <button class="btn ghost" onclick="onboardStep++;render()">${t("skip")}</button>`
   :`<button class="btn grow" onclick="obFinish()">${t("finish")}</button>`}
  </div></div>`;
}
function obAddProduct(){
 const name=document.getElementById("obPName").value.trim();if(!name)return;
 S.products.push({id:Date.now(),name,price:+document.getElementById("obPPrice").value||0,
  stock:+document.getElementById("obPStock").value||0});
 save();render();
}
function obNext(){
 if(onboardStep===0){
  S.settings.business=document.getElementById("obBiz").value.trim();
  S.settings.currency=document.getElementById("obCur").value;
  S.settings.wa.ownNumber=document.getElementById("obWa").value.replace(/\D/g,"");
  save();
 }
 onboardStep++;render();
}
function obFinish(){
 const m=document.querySelector('input[name="obMode"]:checked');
 if(m)S.settings.wa.mode=m.value;
 S.settings.onboardingDone=true;save();view=S.settings.wa.mode==="cloud"?"settings":"dashboard";
 render();toast(t("saved"));scheduleNotifications();
}
function waSettingsHtml(){
 const wa=S.settings.wa;
 return `<div class="card"><b>${t("waMode")}</b>
  <label class="check"><input type="radio" name="waMode" value="regular" ${wa.mode!=="cloud"?"checked":""} onchange="setWaMode('regular')"><span><b>${t("waRegular")}</b><br><span class="muted">${t("waRegularNote")}</span></span></label>
  <label class="check"><input type="radio" name="waMode" value="cloud" ${wa.mode==="cloud"?"checked":""} onchange="setWaMode('cloud')"><span><b>${t("waCloud")}</b><br><span class="muted">${t("waCloudNote")}</span></span></label>
  <label>${t("yourWa")}</label><input id="waOwn" inputmode="tel" placeholder="2010xxxxxxxx" value="${esc(wa.ownNumber)}">
  ${waLinkHtml()}
  ${wa.mode==="cloud"?`
  <label>${t("phoneNumberId")}</label><input id="waPhoneId" value="${esc(wa.phoneNumberId)}" autocomplete="off">
  <label>${t("wabaId")}</label><input id="waWabaId" value="${esc(wa.wabaId)}" autocomplete="off">
  <label>${t("accessToken")}</label><input id="waToken" type="password" value="${esc(wa.accessToken)}" autocomplete="off">
  <label>${t("apiVersion")}</label><input id="waVersion" value="${esc(wa.apiVersion||"v27.0")}">
  <label>${t("serverUrl")}</label><input id="waServer" placeholder="https://your-server.example.com" value="${esc(wa.serverUrl)}">
  <label>${t("serverKey")}</label><input id="waServerKey" type="password" value="${esc(wa.serverKey)}" autocomplete="off">
  ${wa.connectedName?`<div class="kv"><span>${t("verifiedName")}</span><b>${esc(wa.connectedName)}</b></div>
  <div class="kv"><span>${t("quality")}</span><b>${esc(wa.qualityRating||"—")}</b></div>`:""}
  <div id="waConnMsg" class="muted" style="margin:8px 0"></div>
  <button class="btn ghost" style="width:100%" onclick="testWaConnection()">${t("testConn")}</button>
  <button class="btn ghost" style="width:100%;margin-top:8px" onclick="fetchTemplates()">${t("fetchTemplates")}</button>
  <div id="waTplBox">${waTemplates.length?`<label>${t("templatesApi")}</label>
   <select id="waTplSel">${waTemplates.map((x,i)=>`<option value="${i}">${esc(x.name)} (${esc(x.language||"")})</option>`).join("")}</select>
   <label>${t("phone")}</label><input id="waTplPhone" inputmode="tel" placeholder="2010xxxxxxxx">
   <label>${t("tplVars")}</label><input id="waTplVars">
   <button class="btn" style="width:100%;margin-top:10px" onclick="sendTemplateFromSettings()">${t("sendTemplate")}</button>`:""}</div>
  <details style="margin-top:12px"><summary><b>${t("setupGuide")}</b></summary>
   <div style="white-space:pre-line;margin-top:8px">${esc(t("guideSteps"))}</div></details>`:""}
  <button class="btn" style="width:100%;margin-top:14px" onclick="saveWaSettings()">${t("saveWa")}</button></div>`;
}
function setWaMode(mode){collectWaSettings();S.settings.wa.mode=mode;save();render()}
function collectWaSettings(){
 const wa=S.settings.wa,g=id=>document.getElementById(id);
 if(g("waOwn"))wa.ownNumber=g("waOwn").value.replace(/\D/g,"");
 if(g("waPhoneId"))wa.phoneNumberId=g("waPhoneId").value.trim();
 if(g("waWabaId"))wa.wabaId=g("waWabaId").value.trim();
 if(g("waToken"))wa.accessToken=g("waToken").value.trim();
 if(g("waVersion"))wa.apiVersion=g("waVersion").value.trim()||"v27.0";
 if(g("waServer"))wa.serverUrl=g("waServer").value.trim().replace(/\/+$/,"");
 if(g("waServerKey"))wa.serverKey=g("waServerKey").value.trim();
}
function saveWaSettings(){collectWaSettings();save();render();toast(t("saved"))}
const graphBase=()=>`https://graph.facebook.com/${S.settings.wa.apiVersion||"v27.0"}`;
async function graphFetch(path,opts={}){
 const wa=S.settings.wa;
 const res=await fetch(graphBase()+path,{...opts,headers:{
  "Authorization":"Bearer "+wa.accessToken,"Content-Type":"application/json",...(opts.headers||{})}});
 let data={};try{data=await res.json()}catch(e){}
 if(!res.ok){const msg=(data.error&&(data.error.message||data.error.error_user_msg))||("HTTP "+res.status);
  throw new Error(msg)}
 return data;
}
async function testWaConnection(){
 collectWaSettings();save();
 const box=document.getElementById("waConnMsg");
 const wa=S.settings.wa;
 if(!wa.phoneNumberId||!wa.accessToken){if(box)box.textContent=t("connFail")+": Phone Number ID / Access Token";return}
 if(box)box.textContent="…";
 try{
  const d=await graphFetch(`/${encodeURIComponent(wa.phoneNumberId)}?fields=verified_name,quality_rating,display_phone_number`);
  wa.connectedName=d.verified_name||d.display_phone_number||"";
  wa.qualityRating=d.quality_rating||"";
  save();render();toast(t("connOk"));
 }catch(e){if(box)box.textContent=t("connFail")+": "+e.message}
}
async function sendWaText(phone,text){
 const wa=S.settings.wa;
 return graphFetch(`/${encodeURIComponent(wa.phoneNumberId)}/messages`,{method:"POST",
  body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",
   to:String(phone).replace(/\D/g,""),type:"text",text:{body:text}})});
}
async function fetchTemplates(){
 collectWaSettings();save();
 const wa=S.settings.wa,box=document.getElementById("waConnMsg");
 if(!wa.wabaId||!wa.accessToken){if(box)box.textContent=t("connFail")+": WABA ID / Access Token";return}
 try{
  const d=await graphFetch(`/${encodeURIComponent(wa.wabaId)}/message_templates?limit=100&fields=name,language,status,category`);
  waTemplates=(d.data||[]).filter(x=>!x.status||x.status==="APPROVED");
  render();toast(t("templatesApi")+": "+waTemplates.length);
 }catch(e){if(box)box.textContent=t("connFail")+": "+e.message}
}
async function sendTemplateMessage(phone,tpl,vars){
 const wa=S.settings.wa;
 const components=vars&&vars.length?[{type:"body",parameters:vars.map(v=>({type:"text",text:String(v)}))}]:[];
 return graphFetch(`/${encodeURIComponent(wa.phoneNumberId)}/messages`,{method:"POST",
  body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",
   to:String(phone).replace(/\D/g,""),type:"template",
   template:{name:tpl.name,language:{code:tpl.language||"ar"},components}})});
}
async function sendTemplateFromSettings(){
 const tpl=waTemplates[+document.getElementById("waTplSel").value];
 const phone=document.getElementById("waTplPhone").value;
 const vars=document.getElementById("waTplVars").value.split(",").map(s=>s.trim()).filter(Boolean);
 try{await sendTemplateMessage(phone,tpl,vars);toast(t("sentOk"))}
 catch(e){toast(t("sendFail")+": "+e.message)}
}
const cloudReady=()=>{const wa=S.settings.wa;return wa.mode==="cloud"&&wa.phoneNumberId&&wa.accessToken};
/* Send to a customer: Cloud API when connected, else open WhatsApp app (wa.me). */
async function sendToCustomer(phone,text){
 if(cloudReady()){
  try{await sendWaText(phone,text);toast(t("sentOk"));return true}
  catch(e){toast(t("sendFail")+": "+e.message);return false}
 }
 window.open(`https://wa.me/${String(phone).replace(/\D/g,"")}?text=${encodeURIComponent(text)}`,"_blank");
 return true;
}
function orderMessage(o,kind){
 const c=cust(o.customerId);
 if(kind==="out")return t("tplOut");
 if(kind==="delivered")return t("tplThanks");
 return t("tplConfirm").replace("{name}",c.name).replace("{id}",o.id).replace("{total}",money(total(o)));
}
async function fetchInbox(silent){
 const wa=S.settings.wa;
 if(!wa.serverUrl||!wa.serverKey)return;
 if(!silent)inboxStatus="…";
 try{
  const res=await fetch(wa.serverUrl+"/api/messages",{headers:{"x-api-key":wa.serverKey}});
  if(!res.ok)throw new Error("HTTP "+res.status);
  const d=await res.json();
  let added=0;
  for(const m of d.messages||[]){
   if(S.chats.some(x=>String(x.id)===String(m.id)))continue;
   let c=S.customers.find(x=>x.phone===String(m.from).replace(/\D/g,""));
   if(!c){c={id:Date.now()+added,name:m.name||m.from,phone:String(m.from).replace(/\D/g,""),address:"",optIn:false,refusals:0};
    S.customers.push(c)}
   S.chats.push({id:m.id,customerId:c.id,from:m.from,name:m.name||c.name,text:m.text,
    converted:false,read:!!m.read,at:m.timestamp||Date.now()});
   added++;
  }
  for(const s of d.statuses||[])
   if(!S.statuses.some(x=>x.id===s.id&&x.status===s.status))S.statuses.push(s);
  S.statuses=S.statuses.slice(-200);
  inboxStatus=new Date().toLocaleTimeString(lang==="ar"?"ar-EG-u-nu-latn":lang);
  save();if(view==="inbox")render();
 }catch(e){inboxStatus=t("connFail")+": "+e.message;if(view==="inbox"&&!silent)render()}
}
function toggleAutoRefresh(on){
 autoRefreshOn=on;clearInterval(autoRefreshTimer);
 if(on){fetchInbox(true);autoRefreshTimer=setInterval(()=>fetchInbox(true),20000)}
}
async function markChatRead(id){
 const ch=S.chats.find(x=>String(x.id)===String(id));if(!ch)return;
 ch.read=true;save();render();
 const wa=S.settings.wa;
 try{await fetch(wa.serverUrl+"/api/messages/read",{method:"POST",
  headers:{"x-api-key":wa.serverKey,"Content-Type":"application/json"},
  body:JSON.stringify({ids:[id]})})}catch(e){}
}
async function replyChat(id){
 const ch=S.chats.find(x=>String(x.id)===String(id));if(!ch)return;
 const input=document.getElementById("reply-"+cssId(id));
 const text=input?input.value.trim():"";if(!text)return;
 const phone=ch.from||cust(ch.customerId).phone;
 if(await sendToCustomer(phone,text)){input.value="";markChatRead(id)}
}
function customerForm(){
 openSheet(`<h3>${t("addCustomer")}</h3>
 <label>${t("customerName")}</label><input id="cuName">
 <label>${t("phone")}</label><input id="cuPhone" inputmode="tel" placeholder="2010xxxxxxxx">
 <label>${t("address")}</label><input id="cuAddress">
 <label class="check"><input type="checkbox" id="cuOptIn"><span>${t("optIn")}</span></label>
 <button class="btn" style="width:100%;margin-top:14px" onclick="saveCustomer()">${t("save")}</button>
 <button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeSheet()">${t("close")}</button>`);
}
function saveCustomer(){
 const name=document.getElementById("cuName").value.trim();if(!name)return;
 S.customers.push({id:Date.now(),name,
  phone:document.getElementById("cuPhone").value.replace(/\D/g,""),
  address:document.getElementById("cuAddress").value.trim(),
  optIn:document.getElementById("cuOptIn").checked,refusals:0});
 save();closeSheet();render();toast(t("saved"));
}

/* ---------- notifications (Capacitor LocalNotifications + web fallback) ---------- */
let notifPermState="unknown", webTimers=[];
const LN=()=> (window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.LocalNotifications)||null;
const isNative=()=> !!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const fill=(s,m)=>Object.entries(m).reduce((a,[k,v])=>a.replaceAll("{"+k+"}",v),s);
function notifiedSet(){try{return new Set(JSON.parse(localStorage.getItem("ehsebly-notified")||"[]"))}catch(e){return new Set()}}
function markNotified(k){const s=notifiedSet();s.add(k);localStorage.setItem("ehsebly-notified",JSON.stringify([...s].slice(-200)))}
async function refreshNotifState(){
 const ln=LN();
 if(isNative()&&ln){try{const p=await ln.checkPermissions();notifPermState=p.display}catch(e){notifPermState="unknown"}}
 else if("Notification" in window)notifPermState=Notification.permission==="default"?"prompt":Notification.permission;
 else notifPermState="denied";
 const el=document.getElementById("notifState");
 if(el){el.textContent=notifPermState==="granted"?t("notifOn"):t("notifOff");
  el.className="badge "+(notifPermState==="granted"?"b-confirmed":"b-warn")}
 return notifPermState;
}
async function enableNotifications(){
 const ln=LN();let state;
 if(isNative()&&ln){try{const p=await ln.requestPermissions();state=p.display}catch(e){state="denied"}}
 else if("Notification" in window)state=await Notification.requestPermission();
 else state="denied";
 notifPermState=state==="default"?"prompt":state;
 if(notifPermState!=="granted")toast(t("notifPermDenied"));
 await refreshNotifState();scheduleNotifications();
}
function saveNotifSettings(){
 const g=id=>document.getElementById(id);
 S.settings.notif={enabled:g("nEnabled").checked,unconfirmed:g("nUnc").checked,
  unconfirmedDelayMin:+g("nUncDelay").value,outFollowup:g("nOut").checked,
  outDelayMin:+g("nOutDelay").value,daily:g("nDaily").checked,dailyTime:g("nDailyTime").value||"21:00"};
 save();toast(t("saved"));scheduleNotifications();
}
function dailyAt(){const[hh,mm]=(S.settings.notif.dailyTime||"21:00").split(":").map(Number);
 const d=new Date();d.setHours(hh||21,mm||0,0,0);if(d<=new Date())d.setDate(d.getDate()+1);return d}
function plannedNotifications(){
 const n=S.settings.notif,out=[],seen=notifiedSet(),nowMs=Date.now();
 if(!n.enabled)return out;
 if(n.unconfirmed)S.orders.filter(o=>!o.confirmed&&o.status==="new").forEach(o=>{
  const key="unc-"+o.id;let at=o.created+n.unconfirmedDelayMin*60000;
  if(at<=nowMs){if(seen.has(key))return;at=nowMs+60000;markNotified(key)}
  out.push({id:100000+o.id,key,title:t("notifUncTitle"),
   body:fill(t("notifUncBody"),{id:o.id,name:cust(o.customerId).name}),at:new Date(at)})});
 if(n.outFollowup)S.orders.filter(o=>o.status==="out").forEach(o=>{
  const key="out-"+o.id,since=o.outSince||o.created;let at=since+n.outDelayMin*60000;
  if(at<=nowMs){if(seen.has(key))return;at=nowMs+60000;markNotified(key)}
  out.push({id:200000+o.id,key,title:t("notifOutTitle"),
   body:fill(t("notifOutBody"),{id:o.id}),at:new Date(at)})});
 if(n.daily){const today=S.orders.filter(o=>isToday(o.created));
  const rev=today.filter(o=>o.status!=="cancelled").reduce((a,o)=>a+total(o),0);
  out.push({id:900001,key:"daily",title:t("notifDailyTitle"),
   body:fill(t("notifDailyBody"),{count:today.length,revenue:money(rev)}),
   at:dailyAt(),every:"day"})}
 return out;
}
async function scheduleNotifications(){
 const plan=plannedNotifications(),ln=LN();
 webTimers.forEach(clearTimeout);webTimers=[];
 if(isNative()&&ln){
  try{
   const pending=await ln.getPending();
   if(pending.notifications.length)await ln.cancel({notifications:pending.notifications.map(x=>({id:x.id}))});
   if(plan.length&&notifPermState==="granted")
    await ln.schedule({notifications:plan.map(p=>({id:p.id,title:p.title,body:p.body,
     schedule:{at:p.at,allowWhileIdle:true,...(p.every?{repeats:true,every:p.every}:{})},
     smallIcon:"ic_launcher",extra:{key:p.key}}))});
  }catch(e){console.warn("scheduleNotifications",e)}
 }else if("Notification" in window&&Notification.permission==="granted"){
  plan.forEach(p=>{const ms=p.at-Date.now();
   if(ms>0&&ms<864e5)webTimers.push(setTimeout(()=>{new Notification(p.title,{body:p.body});
    if(p.every)scheduleNotifications()},ms))});
 }
}
async function testNotification(){
 if(notifPermState!=="granted")await enableNotifications();
 const ln=LN(),at=new Date(Date.now()+3000);
 if(isNative()&&ln&&notifPermState==="granted"){
  await ln.schedule({notifications:[{id:900002,title:"احسبلي",body:t("notifTestBody"),
   schedule:{at,allowWhileIdle:true},smallIcon:"ic_launcher"}]});toast(t("saved"));
 }else if("Notification" in window&&Notification.permission==="granted"){
  setTimeout(()=>new Notification("احسبلي",{body:t("notifTestBody")}),1000);toast(t("saved"));
 }else toast(t("notifPermDenied"));
}
save();render();refreshNotifState().then(scheduleNotifications);
if(demoMigrationPending)showDemoMigration();
if(S.settings.wa.mode==="cloud"&&S.settings.wa.serverUrl)fetchInbox(true);
