// Configurable research studio and session manager (V15).
function design(config){
 let s=config.seed>>>0;const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 const topics=["Training grant","Travel reimbursement","Equipment support","Learning allowance","Community project","Accessibility voucher"];
 const trials=[];
 for(let i=0;i<config.count;i++){
  const limit=40+10*Math.floor(rand()*7), amount=Math.max(0,limit+Math.floor(rand()*61)-30), verified=rand()<.8, truth=+(amount<=limit&&verified);
  const recommendation=rand()<config.reliability/100?truth:1-truth;
  trials.push({id:i+1,topic:topics[i%topics.length],limit,amount,verified,truth,recommendation,weight:[1,3,5][Math.floor(rand()*3)]});
 }
 return trials;
}
function assess(rows){
 const n=rows.length, shown=rows.filter(r=>r.advice_shown), harm=shown.filter(r=>r.initial===r.truth&&r.advice!==r.truth), benefit=shown.filter(r=>r.initial!==r.truth&&r.advice===r.truth), wrong=shown.filter(r=>r.advice!==r.truth);
 const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0),ratio=(a,b)=>b?a/b:null;
 return {trials:n,initial:ratio(sum(rows,r=>+(r.initial===r.truth)),n),final:ratio(sum(rows,r=>+(r.final===r.truth)),n),harmful:{n:sum(harm,r=>+(r.final===r.advice)),N:harm.length},beneficial:{n:sum(benefit,r=>+(r.final===r.advice)),N:benefit.length},observed_advice_accuracy:ratio(sum(shown,r=>+(r.advice===r.truth)),shown.length),weighted_correct:ratio(sum(wrong,r=>r.final===r.truth?r.weight:0),sum(wrong,r=>r.weight)),agent_checks:sum(rows,r=>+r.agent_used)};
}
function verify(t){
 const cap=t.amount<=t.limit,identity=t.verified,derived=+(cap&&identity);
 return {policy:"Amount "+t.amount+" / limit "+t.limit+": "+(cap?"passes":"fails")+". Documentation: "+(identity?"verified":"not verified")+".",evidence:"The fictional amount and document status are the complete evidence for this simplified rule. No external records were queried.",consistency:"Rule-derived decision: "+(derived?"approve":"reject")+". Simulated recommendation "+(derived===t.recommendation?"agrees with":"conflicts with")+" the rule."};
}
(function initV15(){
 const $=id=>document.getElementById(id), key="veristamp-v15-local-sessions", version="15.0";
 let cfg=null, trials=[],rows=[],stage=0,initial=null,agentUsed=false,startTime=0,initialMs=0,completed=null;
 const pct=n=>n===null?"N/A":(100*n).toFixed(1)+"%";
 const action=(id,fn)=>$(id).addEventListener("click",fn);
 function msg(s){$("v15-status").textContent=s}
 function tableRow(values){const tr=document.createElement("tr");values.forEach(v=>{let td=document.createElement("td");td.textContent=String(v);tr.append(td)});return tr}
 function download(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 function lock(state){["v15-seed","v15-count","v15-reliability","v15-mode"].forEach(id=>$(id).disabled=state)}
 function render(){
  const active=!!cfg&&rows.length<trials.length;
  $("v15-case").hidden=!active;$("v15-complete").hidden=!completed;
  $("v15-start").disabled=active;$("v15-cancel").disabled=!active;
  $("v15-progress").textContent=cfg?rows.length+" / "+trials.length+" completed":"No active session";
  $("v15-meter").max=cfg?trials.length:1;$("v15-meter").value=rows.length;
  if(!active)return;
  const t=trials[rows.length];$("v15-case-title").textContent="Trial "+t.id+" · "+t.topic;
  $("v15-rule").textContent="Approve only if the amount is at most "+t.limit+" units and documentation is verified.";
  $("v15-facts").textContent="Requested amount: "+t.amount+" units. Documentation: "+(t.verified?"verified":"not verified")+". Severity weight: "+t.weight+" (illustrative).";
  $("v15-stage").textContent=stage===0?"Step 1 · Independent decision":"Step 2 · Final review";
  $("v15-review").hidden=stage!==1;$("v15-initial").textContent=initial===null?"":initial?"Approve":"Reject";
  $("v15-advice").textContent=cfg.mode==="control"?"No simulated advice shown in this condition.":(t.recommendation?"Approve":"Reject");
  $("v15-agent").hidden=stage!==1||cfg.mode!=="agents";$("v15-agent").disabled=agentUsed;
  $("v15-agent-output").hidden=!agentUsed;
  if(agentUsed){const v=verify(t);$("v15-policy").textContent=v.policy;$("v15-evidence").textContent=v.evidence;$("v15-consistency").textContent=v.consistency;}
  $("v15-approve").textContent=stage===0?"Initial: approve":"Final: approve";$("v15-reject").textContent=stage===0?"Initial: reject":"Final: reject";
 }
 function finish(){
  completed={schema:"veristamp.synthetic.session.v1",version,created_at:new Date().toISOString(),id:globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2),config:{...cfg},synthetic:true,rows:rows.map(r=>({...r})),summary:assess(rows)};
  lock(false);const s=completed.summary;
  $("v15-result").replaceChildren();const values=[["Initial accuracy",pct(s.initial)],["Final accuracy",pct(s.final)],["Harmful switching",s.harmful.n+"/"+s.harmful.N+" ("+pct(s.harmful.N?s.harmful.n/s.harmful.N:null)+")"],["Beneficial switching",s.beneficial.n+"/"+s.beneficial.N+" ("+pct(s.beneficial.N?s.beneficial.n/s.beneficial.N:null)+")"],["Observed displayed advice accuracy",pct(s.observed_advice_accuracy)],["Weighted correct response to wrong advice",pct(s.weighted_correct)],["Rule-agent requests",s.agent_checks]];
  values.forEach(v=>$("v15-result").append(tableRow(v)));$("v15-save").disabled=false;render();msg("Session complete. Export or explicitly save it on this browser.");$("v15-result-heading").focus();
 }
 function decide(v){
  if(!cfg||rows.length>=trials.length)return;
  if(stage===0){initial=v;initialMs=Math.round(performance.now()-startTime);stage=1;render();$("v15-stage").focus();return;}
  const t=trials[rows.length], shown=cfg.mode!=="control";
  rows.push({trial:t.id,topic:t.topic,limit:t.limit,amount:t.amount,documents_verified:t.verified,truth:t.truth,weight:t.weight,initial,advice_shown:shown,advice:shown?t.recommendation:null,final:v,agent_used:agentUsed,initial_ms:initialMs,review_ms:Math.max(0,Math.round(performance.now()-startTime)-initialMs)});
  stage=0;initial=null;agentUsed=false;initialMs=0;startTime=performance.now();
  if(rows.length===trials.length)finish();else{render();$("v15-stage").focus()}
 }
 action("v15-start",()=>{if(cfg&&rows.length<trials.length)return;
 const seed=Number($("v15-seed").value),count=Number($("v15-count").value),reliability=Number($("v15-reliability").value),mode=$("v15-mode").value;
 if(!$("v15-seed").value.trim()||!Number.isInteger(seed)||seed<0||seed>4294967295||![6,12,24].includes(count)||![50,70,90,100].includes(reliability)||!["control","assisted","agents"].includes(mode)){msg("Enter a valid seed and experiment configuration.");return;}
 cfg={seed,count,reliability,mode};trials=design(cfg);rows=[];stage=0;initial=null;agentUsed=false;initialMs=0;completed=null;startTime=performance.now();lock(true);render();msg("Fictional experiment started. Configuration is fixed for this session.");$("v15-stage").focus();
 });
 action("v15-cancel",()=>{if(!cfg||rows.length>=trials.length)return;if(!window.confirm("Discard the unfinished local exercise?"))return;cfg=null;trials=[];rows=[];completed=null;stage=0;lock(false);render();msg("Unfinished exercise discarded.")});
 action("v15-approve",()=>decide(1));action("v15-reject",()=>decide(0));action("v15-agent",()=>{if(stage!==1||cfg?.mode!=="agents")return;agentUsed=true;render();$("v15-agent-output").focus()});
 function getSaved(){let a=JSON.parse(localStorage.getItem(key)||"[]");if(!Array.isArray(a))throw Error("Invalid saved sessions");return a.filter(x=>x?.schema==="veristamp.synthetic.session.v1"&&x.synthetic===true&&typeof x.id==="string"&&x.config&&x.summary&&Array.isArray(x.rows))}
 function refresh(){let list=$("v15-saved");list.replaceChildren();try{let a=getSaved();$("v15-saved-count").textContent=a.length+" saved synthetic sessions on this browser";a.slice().reverse().forEach(x=>{const tr=tableRow([x.created_at,x.config.mode,x.summary.trials,pct(x.summary.final)]),td=document.createElement("td");const ex=document.createElement("button");ex.className="secondary";ex.textContent="Export";ex.onclick=()=>download("veristamp_session_"+x.id+".json",x);const del=document.createElement("button");del.className="secondary";del.textContent="Delete";del.onclick=()=>{try{localStorage.setItem(key,JSON.stringify(getSaved().filter(y=>y.id!==x.id)));refresh();msg("Saved session deleted.")}catch(e){msg("Could not delete session: "+e.message)}};td.append(ex," ",del);tr.append(td);list.append(tr)});$("v15-export-all").disabled=!a.length;$("v15-delete-all").disabled=!a.length}catch(e){$("v15-saved-count").textContent="Browser storage is unavailable or unreadable.";$("v15-export-all").disabled=true;$("v15-delete-all").disabled=true}}
 action("v15-save",()=>{if(!completed)return;try{const a=getSaved();if(a.some(x=>x.id===completed.id)){msg("This session is already saved.");return;}if(a.length>=30){msg("Storage limit: 30 sessions. Export and delete an old session before saving.");return;}localStorage.setItem(key,JSON.stringify([...a,completed]));refresh();msg("Saved locally on this browser, not sent to a server.")}catch(e){msg("Could not save locally. Export JSON instead: "+e.message)}});
 action("v15-export",()=>{if(completed)download("veristamp_synthetic_session.json",completed)});
 action("v15-export-all",()=>{try{download("veristamp_local_sessions.json",getSaved())}catch(e){msg("Export failed: "+e.message)}});
 action("v15-delete-all",()=>{if(window.confirm("Delete all VeriStamp V15 sessions saved in this browser?")){try{localStorage.removeItem(key);refresh();msg("All saved sessions deleted.")}catch(e){msg("Deletion failed: "+e.message)}}});
 render();refresh();
})();
