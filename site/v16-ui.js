/* V16 client-side research workspace. */
(function initV16(){
 const C=globalThis.VeriStampV16,$=id=>document.getElementById(id),key="veristamp-v15-local-sessions";
 let sessions=[],source="",results=[],schedule=[];
 const fmt=x=>x===null?"N/A":(x*100).toFixed(2)+"%";
 const pp=x=>x===null?"N/A":(x*100).toFixed(2)+" pp";
 const set=(id,v)=>$(id).textContent=v;
 const btn=(id,fn)=>$(id).addEventListener("click",fn);
 const addRow=(id,values)=>{const tr=document.createElement("tr");for(const v of values){const td=document.createElement("td");td.textContent=String(v);tr.append(td)}$(id).append(tr)};
 function download(name,text,mime){const url=URL.createObjectURL(new Blob([text],{type:mime+";charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 function clean(){sessions=[];source="";results=[];$("v16-infer").checked=false;$("v16-summary").replaceChildren();$("v16-stats").replaceChildren();$("v16-report").value="";set("v16-count","No dataset loaded");set("v16-message","");$("v16-export-report").disabled=true;$("v16-export-table").disabled=true}
 function report(){
  let inf=$("v16-infer").checked;
  const lines=["# VeriStamp V16 — synthetic research analysis","","Dataset: "+source,"Analysis time (UTC): "+new Date().toISOString(),"Sessions: "+sessions.length,"Trials: "+sessions.reduce((a,s)=>a+s.rows.length,0),"","## Methods","V15 synthetic export schema checked; seed, fictional policy, advice and ground truth reproduced. Supplied summaries ignored; results recomputed from rows. Initial/final accuracy and gain are equal-session means. Harmful and beneficial switching use pooled eligible trial counts; no-advice rows excluded. Severity weights are illustrative. "+(inf?"Exploratory session-level inference enabled: 3,000 seeded percentile bootstrap resamples (seed 1601–1603 by condition), exact two-sided sign tests excluding zero gains. Independent session and symmetric sign null assumptions are not established by this tool; no multiple-testing adjustment.":"Descriptive analysis only; inferential estimates disabled."),"","## Outcomes","| Condition | Sessions | Trials | Initial | Final | Gain | Harmful n/N | Beneficial n/N |","|---|---:|---:|---:|---:|---:|---:|---:|"];
  for(const r of results)lines.push("| "+[r.label,r.sessions,r.trials,fmt(r.initial_macro),fmt(r.final_macro),pp(r.gain_macro),r.harm_n+"/"+r.harm_N+" ("+fmt(r.harm_rate)+")",r.benefit_n+"/"+r.benefit_N+" ("+fmt(r.benefit_rate)+")"].join(" | ")+" |");
  lines.push("","## Supplementary results","| Condition | Displayed advice accuracy | Weighted correctness | Agent requests | Gain CI | Sign-test p |","|---|---:|---:|---:|---|---:|");
  for(const r of results)lines.push("| "+[r.label,fmt(r.observed_advice),fmt(r.weighted_correct),r.agent_requests,r.gain_ci?r.gain_ci.map(pp).join(" to "):"N/A",r.sign_test?r.sign_test.p.toPrecision(4):"N/A"].join(" | ")+" |");
  lines.push("","## Limitations","Synthetic educational sessions, not real-world administrative evidence. Distinct session IDs do not establish distinct people or independence. User-selected conditions are not randomized participant assignment; do not infer causal differences across conditions. No validated RSI/AVII/ESVI measure, new manuscript finding, or TimesFM inference is claimed. This report is for protocol development, not submission as empirical participant research.");
  return lines.join("\n")+"\n";
 }
 function render(){
  if(!sessions.length)return;const infer=$("v16-infer").checked;
  results=C.summarize(sessions,infer);$("v16-summary").replaceChildren();$("v16-stats").replaceChildren();
  set("v16-count",sessions.length+" sessions · "+sessions.reduce((a,s)=>a+s.rows.length,0)+" fictional trials");
  for(const r of results){addRow("v16-summary",[r.label,r.sessions,r.trials,fmt(r.initial_macro),fmt(r.final_macro),pp(r.gain_macro),r.harm_n+"/"+r.harm_N+" · "+fmt(r.harm_rate),r.benefit_n+"/"+r.benefit_N+" · "+fmt(r.benefit_rate)]);addRow("v16-stats",[r.label,fmt(r.observed_advice),fmt(r.weighted_correct),r.agent_requests,r.gain_ci?r.gain_ci.map(pp).join(" to "):"N/A",r.sign_test?r.sign_test.p.toPrecision(4):"N/A"])}
  $("v16-report").value=report();$("v16-export-report").disabled=false;$("v16-export-table").disabled=false;
 }
 function load(obj,label){clean();try{sessions=C.validate(obj);source=label;render();set("v16-message","Validation passed. All results recalculated from synthetic trial records.")}catch(e){clean();set("v16-message","Import rejected: "+e.message)}}
 btn("v16-local",()=>{try{load(JSON.parse(localStorage.getItem(key)||"[]"),"V15 locally saved sessions")}catch(e){clean();set("v16-message","Could not read local sessions: "+e.message)}});
 btn("v16-read",async()=>{const file=$("v16-file").files[0];if(!file){set("v16-message","Choose a V15 JSON export first.");return}if(file.size>4*1024*1024){set("v16-message","File exceeds the 4 MiB limit.");return}const control=$("v16-read");control.disabled=true;try{load(JSON.parse(await file.text()),"Imported V15 synthetic JSON")}catch(e){clean();set("v16-message","Invalid JSON file: "+e.message)}finally{control.disabled=false}});
 btn("v16-demo",()=>{const examples=[];for(let i=0;i<9;i++){const mode=C.MODES[i%3],config={mode,seed:160+i,count:6,reliability:70};examples.push({schema:"veristamp.synthetic.session.v1",version:"15.0",synthetic:true,id:"demo-"+i,config,rows:C.scenarios(config).map((t,j)=>{const initial=(i+j)%3===0?1-t.truth:t.truth,shown=mode!=="control",final=shown&&((i+j)%2===0)?t.recommendation:initial;return {trial:j+1,limit:t.limit,amount:t.amount,documents_verified:t.verified,truth:t.truth,weight:t.weight,initial,final,advice_shown:shown,advice:shown?t.recommendation:null,agent_used:false,initial_ms:0,review_ms:0}})})}load(examples,"SCRIPTED DEMONSTRATION — no participants");});
 btn("v16-clear",()=>{clean();$("v16-file").value=""});
 $("v16-infer").addEventListener("change",render);
 btn("v16-export-report",()=>{if(results.length)download("veristamp_v16_synthetic_report.md",$("v16-report").value,"text/markdown")});
 btn("v16-export-table",()=>{if(!results.length)return;const keys=["mode","sessions","trials","initial_macro","final_macro","gain_macro","harm_n","harm_N","harm_rate","benefit_n","benefit_N","benefit_rate","weighted_correct","observed_advice","agent_requests"];let csv=["source_type,"+keys.join(",")+",gain_ci_lower,gain_ci_upper,sign_test_p",...results.map(r=>[(source.startsWith("SCRIPTED")?"scripted_demo":"synthetic_sessions"),...keys.map(k=>r[k]??""),r.gain_ci?.[0]??"",r.gain_ci?.[1]??"",r.sign_test?.p??""].join(","))].join("\n")+"\n";download("veristamp_v16_summary.csv",csv,"text/csv")});
 btn("v16-plan",()=>{try{const n=Number($("v16-slots").value),seed=Number($("v16-plan-seed").value);if(!$("v16-plan-seed").value.trim())throw Error("Enter an allocation seed.");schedule=C.allocation(n,seed);$("v16-plan-table").replaceChildren();schedule.forEach(r=>addRow("v16-plan-table",[r.slot,r.block,C.LABELS[r.mode]]));set("v16-plan-status","Generated "+n+" slots; "+n/3+" per condition. Seed "+seed+". No participants assigned.");$("v16-plan-export").disabled=false;$("v16-plan-export").dataset.seed=String(seed)}catch(e){schedule=[];$("v16-plan-table").replaceChildren();set("v16-plan-status",e.message);$("v16-plan-export").disabled=true}});
 btn("v16-plan-export",()=>{if(schedule.length)download("veristamp_v16_allocation.csv","planning_only,seed,slot,block,condition\n"+schedule.map(r=>["true",$("v16-plan-export").dataset.seed,r.slot,r.block,r.mode].join(",")).join("\n")+"\n","text/csv")});
 clean();
})();
