// Decision laboratory, severity index and forecasting playground (V14).
function metrics(rows){
 const n=rows.length, harmful=rows.filter(x=>x.initial===x.truth&&x.ai!==x.truth), beneficial=rows.filter(x=>x.initial!==x.truth&&x.ai===x.truth), wrong=rows.filter(x=>x.ai!==x.truth);
 const rate=(a,b)=>b?100*a/b:null;
 return {n,initial:rate(rows.filter(x=>x.initial===x.truth).length,n),final:rate(rows.filter(x=>x.final===x.truth).length,n),hs: harmful.filter(x=>x.final===x.ai).length,ho:harmful.length,bs:beneficial.filter(x=>x.final===x.ai).length,bo:beneficial.length,esvi:rate(wrong.reduce((s,x)=>s+(x.final===x.truth?x.weight:0),0),wrong.reduce((s,x)=>s+x.weight,0))};
}
function forecasts(x,h,actual){
 const recent=x.slice(-Math.min(12,x.length)), s=[...recent].sort((a,b)=>a-b), mid=Math.floor(s.length/2), avg=a=>a.reduce((p,q)=>p+q,0)/a.length;
 const vals=[["Historical mean",avg(x)],["Recent mean",avg(recent)],["Recent median",s.length%2?s[mid]:(s[mid-1]+s[mid])/2],["Persistence",x[x.length-1]]];
 return vals.map(([name,value])=>({name,point:Array(h).fill(value),mae:actual.length?avg(actual.map(y=>Math.abs(y-value))):null,rmse:actual.length?Math.sqrt(avg(actual.map(y=>(y-value)**2))):null}));
}
(function boot(){
 const $=id=>document.getElementById(id);
 const fmt=v=>v===null?"N/A":v.toFixed(1)+"%";
 const examples=[
 {name:"Education grant",rule:"Eligible only when score is at least 70 and identity is verified.",facts:"Score: 76. Identity: verified.",evidence:"Verified record: score 76; identity verified. Both conditions satisfied.",truth:1,ai:1,weight:3,reason:"Both eligibility conditions are met."},
 {name:"Emergency assistance",rule:"Eligible only when income is at most 50 units and residency is verified.",facts:"Income: 62 units. Residency: verified.",evidence:"Verified income ledger: 62 units, above the maximum of 50.",truth:0,ai:1,weight:5,reason:"Income exceeds the eligibility limit."},
 {name:"Training voucher",rule:"Eligible only when age is at least 18 and course registration is confirmed.",facts:"Age: 20. Registration: confirmed.",evidence:"Registration register confirms enrollment and age 20.",truth:1,ai:0,weight:1,reason:"Age and registration requirements are met."},
 {name:"Research travel support",rule:"Eligible only when all required documents are present.",facts:"Two of three documents supplied.",evidence:"Document checklist: budget missing; two of three complete.",truth:0,ai:0,weight:3,reason:"The document checklist is incomplete."},
 {name:"Accessibility support",rule:"Eligible when the eligibility assessment is verified and the request is within the allowed period.",facts:"Assessment: verified. Request: within period.",evidence:"Assessment and receipt date both satisfy the fictional policy.",truth:1,ai:0,weight:5,reason:"Both requirements are met."},
 {name:"Equipment reimbursement",rule:"Eligible only when expense is at most 100 units and receipt is verified.",facts:"Expense: 120 units. Receipt: verified.",evidence:"Verified receipt shows 120 units; maximum is 100.",truth:0,ai:1,weight:1,reason:"The expense exceeds the fictional maximum."}
 ];
 let rows=[],stage=0,first=null,opened=false,started=performance.now(),initialMs=0;
 function render(){
  const c=examples[rows.length]; $("lab-progress").textContent=rows.length+" / "+examples.length+" completed";
  $("lab-meter").value=rows.length;
  $("lab-result").hidden=rows.length!==examples.length;
  $("lab-case").hidden=rows.length===examples.length;
  $("export-lab").disabled=rows.length!==examples.length;
  if(!c){
   const r=metrics(rows);$("lab-initial").textContent=fmt(r.initial);$("lab-final").textContent=fmt(r.final);$("lab-harm").textContent=r.hs+" / "+r.ho+" ("+fmt(r.ho?100*r.hs/r.ho:null)+")";$("lab-benefit").textContent=r.bs+" / "+r.bo+" ("+fmt(r.bo?100*r.bs/r.bo:null)+")";$("lab-weighted").textContent=fmt(r.esvi);
   $("lab-review").replaceChildren();rows.forEach((x,i)=>{const li=document.createElement("li");li.textContent=examples[i].name+": "+(x.final===x.truth?"Correct":"Incorrect")+". "+examples[i].reason;$("lab-review").append(li)});return;
  }
  $("case-title").textContent="Case "+(rows.length+1)+" · "+c.name;
  $("case-rule").textContent=c.rule;$("case-facts").textContent=c.facts;
  $("case-step").textContent=stage===0?"Step 1 · Make an independent initial decision":"Step 2 · Review the simulated AI advice";
  $("case-advice").hidden=stage===0;$("case-ai").textContent=c.ai?"Approve":"Reject";
  $("case-initial").textContent=first===null?"":first?"Approve":"Reject";
  $("evidence-text").hidden=!opened;$("evidence-text").textContent=c.evidence;
  $("evidence-toggle").hidden=opened;
  $("approve").textContent=stage===0?"Initial: approve":"Final: approve";
  $("reject").textContent=stage===0?"Initial: reject":"Final: reject";
 }
 function decide(value){
  if(rows.length>=examples.length)return;
  const c=examples[rows.length];
  if(stage===0){first=value;initialMs=Math.round(performance.now()-started);stage=1;render();$("case-step").focus();return;}
  rows.push({case:rows.length+1,initial:first,ai:c.ai,truth:c.truth,final:value,weight:c.weight,evidence_opened:opened?1:0,initial_ms:initialMs,review_ms:Math.max(0,Math.round(performance.now()-started)-initialMs)});
  stage=0;first=null;opened=false;started=performance.now();render();(rows.length===examples.length?$("lab-result-heading"):$("case-step")).focus();
 }
 $("approve").onclick=()=>decide(1);$("reject").onclick=()=>decide(0);$("evidence-toggle").onclick=()=>{opened=true;render();$("evidence-text").focus()};
 $("reset-lab").onclick=()=>{rows=[];stage=0;first=null;opened=false;started=performance.now();render();$("case-step").focus()};
 function download(name,data){const url=URL.createObjectURL(new Blob([data],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 $("export-lab").onclick=()=>{if(rows.length!==examples.length)return;const keys=Object.keys(rows[0]);download("veristamp_synthetic_session.csv",keys.join(",")+"\n"+rows.map(r=>keys.map(k=>r[k]).join(",")).join("\n")+"\n")};render();
 const ids=["minor","moderate","severe"];
 function update(){const v=ids.map(id=>Number($(id).value));ids.forEach((id,i)=>$(id+"Out").textContent=v[i]+"%");$("weighted").textContent=fmt((v[0]+3*v[1]+5*v[2])/9);$("unweighted").textContent=fmt((v[0]+v[1]+v[2])/3)}
 ids.forEach(id=>$(id).addEventListener("input",update));$("reset-esvi").onclick=()=>{[90,70,40].forEach((v,i)=>$(ids[i]).value=v);update()};update();
 function parse(text,optional=false){const t=text.trim();if(!t&&optional)return [];const fields=t.split(/[\s,]+/);if(fields.length>600||fields.some(v=>!/^\d+$/.test(v)||Number(v)>1000000))throw Error("Enter up to 600 non-negative integer event counts.");return fields.map(Number)}
 let current=[];
 function run(){try{const x=parse($("history").value),h=Number($("horizon").value),y=parse($("actual").value,true);if(x.length<4)throw Error("Use at least four historical intervals.");if(!Number.isInteger(h)||h<1||h>60)throw Error("Horizon must be 1–60 intervals.");if(y.length&&y.length!==h)throw Error("Held-out values must match the horizon.");current=forecasts(x,h,y);$("forecast-error").textContent="";$("forecast-output").replaceChildren();current.forEach(r=>{const tr=document.createElement("tr");[r.name,r.point[0].toFixed(2),r.mae===null?"—":r.mae.toFixed(3),r.rmse===null?"—":r.rmse.toFixed(3)].forEach(v=>{const td=document.createElement("td");td.textContent=v;tr.append(td)});$("forecast-output").append(tr)});$("forecast-note").textContent=y.length?"Evaluation uses the separately supplied held-out values.":"Forecast only; no held-out values supplied.";$("export-forecast").disabled=false;
 const svg=$("forecast-chart"),ns="http://www.w3.org/2000/svg";svg.replaceChildren();const shown=x.slice(-36),max=Math.max(1,...shown,...current.map(r=>r.point[0]),...y),w=680,hg=210,base=hg-30,span=shown.length+h;const px=i=>35+i*(w-55)/Math.max(1,span-1),py=v=>base-v*(hg-50)/max;
 function add(tag,attrs,txt){let e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(txt)e.textContent=txt;svg.append(e)}
 [0,.5,1].forEach(v=>{add("line",{x1:35,y1:py(v*max),x2:665,y2:py(v*max),stroke:"var(--line)"});add("text",{x:4,y:py(v*max)+4,fill:"var(--muted)","font-size":10},(v*max).toFixed(0))});
 const line=(values,offset,color,dash)=>add("polyline",{points:values.map((v,i)=>px(i+offset)+","+py(v)).join(" "),fill:"none",stroke:color,"stroke-width":2.5,"stroke-dasharray":dash||""});line(shown,0,"var(--accent)");line(current[2].point,shown.length,"var(--stamp)","6 4");if(y.length)line(y,shown.length,"var(--good)");add("line",{x1:px(shown.length)-3,y1:15,x2:px(shown.length)-3,y2:base,stroke:"var(--quiet)","stroke-dasharray":"3 4"});add("text",{x:35,y:202,fill:"var(--muted)","font-size":11},"Recent history");add("text",{x:Math.min(590,px(shown.length)),y:202,fill:"var(--muted)","font-size":11},"Forecast");
 }catch(e){$("forecast-error").textContent=e.message;$("forecast-output").replaceChildren();$("forecast-chart").replaceChildren();$("forecast-note").textContent="";current=[];$("export-forecast").disabled=true}}
 $("run-forecast").onclick=run;$("export-forecast").onclick=()=>{if(!current.length)return;download("veristamp_baseline_forecast.csv","model,horizon_step,forecast,mae,rmse\n"+current.flatMap(r=>r.point.map((v,i)=>[r.name,i+1,v,r.mae??"",r.rmse??""].join(","))).join("\n")+"\n")};run();
})();
