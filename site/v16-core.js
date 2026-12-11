/* V16 computational core. Synthetic research only. */
function v16Core(){
 const MODES=["control","assisted","agents"], LABELS={control:"No advice",assisted:"Simulated advice",agents:"Advice + rule agents"};
 const rng=seed=>{let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}};
 const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
 const binary=x=>x===0||x===1;
 const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
 const ratio=(n,d)=>d?n/d:null;
 function scenarios(c){
  const rand=rng(c.seed),t=[];
  for(let i=0;i<c.count;i++){const limit=40+10*Math.floor(rand()*7),amount=Math.max(0,limit+Math.floor(rand()*61)-30),verified=rand()<.8,truth=+(amount<=limit&&verified),recommendation=rand()<c.reliability/100?truth:1-truth,weight=[1,3,5][Math.floor(rand()*3)];t.push({limit,amount,verified,truth,recommendation,weight})}
  return t;
 }
 function validate(input){
  const src=Array.isArray(input)?input:[input];
  if(!src.length||src.length>300)throw Error("Supply 1–300 completed V15 sessions.");
  const seen=new Set();
  return src.map((s,i)=>{
   const fail=m=>{throw Error("Session "+(i+1)+": "+m)};
   if(!s||s.schema!=="veristamp.synthetic.session.v1"||s.synthetic!==true||s.version!=="15.0")fail("not a supported synthetic V15 export.");
   if(typeof s.id!=="string"||!/^[A-Za-z0-9-]{1,100}$/.test(s.id)||seen.has(s.id))fail("invalid or duplicate session ID.");seen.add(s.id);
   const c=s.config;if(!c||!integer(c.seed,0,4294967295)||![6,12,24].includes(c.count)||![50,70,90,100].includes(c.reliability)||!MODES.includes(c.mode))fail("invalid configuration.");
   if(!Array.isArray(s.rows)||s.rows.length!==c.count)fail("incomplete session.");
   const expected=scenarios(c);
   const rows=s.rows.map((r,j)=>{
    const e=expected[j],shown=c.mode!=="control";
    if(!r||r.trial!==j+1||r.limit!==e.limit||r.amount!==e.amount||r.documents_verified!==e.verified||r.truth!==e.truth||r.weight!==e.weight)fail("trial "+(j+1)+" does not reproduce its seed and policy.");
    if(!binary(r.initial)||!binary(r.final)||r.advice_shown!==shown||r.advice!==(shown?e.recommendation:null)||typeof r.agent_used!=="boolean"||(r.agent_used&&c.mode!=="agents"))fail("invalid decision or advice on trial "+(j+1)+".");
    if(!integer(r.initial_ms,0,864000000)||!integer(r.review_ms,0,864000000))fail("invalid timing on trial "+(j+1)+".");
    return {truth:e.truth,initial:r.initial,final:r.final,advice:r.advice,shown,weight:e.weight,agent:r.agent_used};
   });
   return {id:s.id,config:{seed:c.seed,count:c.count,reliability:c.reliability,mode:c.mode},rows};
  });
 }
 function measure(s){
  let init=0,final=0,hn=0,hd=0,bn=0,bd=0,wn=0,wd=0,an=0,ad=0,agents=0;
  for(const r of s.rows){init+=+(r.initial===r.truth);final+=+(r.final===r.truth);agents+=+r.agent;if(!r.shown)continue;ad++;an+=+(r.advice===r.truth);if(r.advice!==r.truth){wd+=r.weight;wn+=r.final===r.truth?r.weight:0;if(r.initial===r.truth){hd++;hn+=+(r.final===r.advice)}}else if(r.initial!==r.truth){bd++;bn+=+(r.final===r.advice)}}
  const n=s.rows.length;
  return {mode:s.config.mode,seed:s.config.seed,n,init,final,gain:(final-init)/n,hn,hd,bn,bd,wn,wd,an,ad,agents};
 }
 function quantile(a,p){const x=(a.length-1)*p,i=Math.floor(x);return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(x-i)}
 function bootstrap(x,seed=1601){
  if(x.length<2)return null;const rand=rng(seed),v=[];
  for(let b=0;b<3000;b++){let s=0;for(let i=0;i<x.length;i++)s+=x[Math.floor(rand()*x.length)];v.push(s/x.length)}
  v.sort((a,b)=>a-b);return [quantile(v,.025),quantile(v,.975)];
 }
 function signTest(x){
  const pos=x.filter(v=>v>0).length,neg=x.filter(v=>v<0).length,n=pos+neg;
  if(!n)return null;
  let term=Math.pow(.5,n),tail=term;
  for(let k=1;k<=Math.min(pos,neg);k++){term*= (n-k+1)/k;tail+=term}
  return {positive:pos,negative:neg,ties:x.length-n,p:Math.min(1,2*tail)};
 }
 function summarize(sessions,infer=false){
  const m=sessions.map(measure),result=[];
  for(const mode of MODES){const a=m.filter(x=>x.mode===mode);if(!a.length)continue;const sum=k=>a.reduce((v,x)=>v+x[k],0),gains=a.map(x=>x.gain);
   result.push({mode,label:LABELS[mode],sessions:a.length,trials:sum("n"),initial_macro:mean(a.map(x=>x.init/x.n)),final_macro:mean(a.map(x=>x.final/x.n)),gain_macro:mean(gains),harm_n:sum("hn"),harm_N:sum("hd"),harm_rate:ratio(sum("hn"),sum("hd")),benefit_n:sum("bn"),benefit_N:sum("bd"),benefit_rate:ratio(sum("bn"),sum("bd")),weighted_correct:ratio(sum("wn"),sum("wd")),observed_advice:ratio(sum("an"),sum("ad")),agent_requests:sum("agents"),gain_ci:infer?bootstrap(gains,1601+MODES.indexOf(mode)):null,sign_test:infer?signTest(gains):null});
  }
  return result;
 }
 function allocation(n,seed){
  if(!integer(n,3,300)||n%3||!integer(seed,0,4294967295))throw Error("Use 3–300 slots in multiples of three and a valid integer seed.");
  const rand=rng(seed),rows=[];
  for(let k=0;k<n;k+=3){const b=[...MODES];for(let j=2;j>0;j--){const i=Math.floor(rand()*(j+1));[b[j],b[i]]=[b[i],b[j]]}b.forEach((mode,i)=>rows.push({slot:k+i+1,block:k/3+1,mode}))}return rows;
 }
 return {MODES,LABELS,scenarios,validate,measure,summarize,bootstrap,signTest,allocation};
}
globalThis.VeriStampV16=v16Core();
