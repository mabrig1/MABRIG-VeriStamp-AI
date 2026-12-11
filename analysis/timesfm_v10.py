"""VeriStamp V10. Research-only. All forecasts use observations strictly before origin."""
import argparse, json, platform
from pathlib import Path
from importlib.metadata import version
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
MODEL_ID='google/timesfm-2.5-200m-pytorch'
ORIGINS=(24,36,48,60); H=12

def load_cases(data):
    cases=[]
    for (task,session),g in data.groupby(['task','session']):
        g=g.sort_values('bin_index'); idx=g.bin_index.to_numpy(); y=g.event_count.to_numpy(float)
        assert np.array_equal(idx,np.arange(len(idx))) and np.array_equal(g.start_second,idx*5) and np.array_equal(g.end_second,(idx+1)*5)
        assert np.isfinite(y).all() and (y>=0).all() and (y==np.floor(y)).all()
        for origin in ORIGINS:
            if len(y)>=origin+H: cases.append((task,session,origin,y[:origin].copy(),y[origin:origin+H].copy(),len(y)>=72))
    return cases

def baselines(x):
    lag=5; a=np.array([x[i-lag:i] for i in range(lag,len(x))]); b=x[lag:]; m=Ridge(alpha=10).fit(a,b); hist=x.tolist(); ar=[]
    for _ in range(H):
        pred=max(0.,float(m.predict([hist[-lag:]])[0])); ar.append(pred);hist.append(pred)
    level=x[0]
    for v in x[1:]:level=.2*v+.8*level
    return {'Persistence':np.repeat(x[-1],H),'History mean':np.repeat(x.mean(),H),'Recent mean (60 s)':np.repeat(x[-12:].mean(),H),'Recent median (60 s)':np.repeat(np.median(x[-12:]),H),'Ridge AR(5)':np.array(ar),'Exponential smoothing (0.2)':np.repeat(level,H)}

def run(data_path,output,use_timesfm=False):
    output=Path(output);output.mkdir(parents=True,exist_ok=True);cases=load_cases(pd.read_csv(data_path));assert cases
    rows=[]
    def add(case,model,p,lo=None,hi=None):
        t,s,o,x,y,matched=case;p=np.asarray(p).reshape(-1);assert p.shape==(H,) and np.isfinite(p).all()
        for j,(actual,forecast) in enumerate(zip(y,p)):
            rows.append(dict(task=t,session=s,origin_seconds=o*5,matched=matched,horizon_step=j+1,start_second=(o+j)*5,model=model,actual=actual,forecast=forecast,q10=None if lo is None else lo[j],q90=None if hi is None else hi[j]))
    for case in cases:
        for name,p in baselines(case[3]).items():add(case,name,p)
    status={'timesfm':'not requested','model_id':MODEL_ID,'python':platform.python_version(),'numpy':version('numpy'),'pandas':version('pandas'),'scikit_learn':version('scikit-learn'),'cases':len(cases),'sessions':len(set(c[1] for c in cases)),'origins_seconds':[v*5 for v in ORIGINS],'horizon_seconds':H*5}
    if use_timesfm:
        try:
            import torch,timesfm
            from huggingface_hub import HfApi
            torch.set_float32_matmul_precision('high'); revision=HfApi().model_info(MODEL_ID).sha
            status.update(timesfm_package=version('timesfm'),torch=version('torch'),model_revision=revision)
            model=timesfm.TimesFM_2p5_200M_torch.from_pretrained(MODEL_ID,revision=revision)
            model.compile(timesfm.ForecastConfig(max_context=64,max_horizon=32,normalize_inputs=True,use_continuous_quantile_head=True,force_flip_invariance=True,infer_is_positive=True,fix_quantile_crossing=True,per_core_batch_size=4))
            for k in range(0,len(cases),16):
                batch=cases[k:k+16];point,q=model.forecast(horizon=H,inputs=[c[3].astype(np.float32) for c in batch]);point=np.asarray(point);q=np.asarray(q)
                assert point.shape==(len(batch),H) and q.shape==(len(batch),H,10) and np.isfinite(point).all() and np.isfinite(q).all() and (q[:,:,1]<=q[:,:,9]).all()
                for i,c in enumerate(batch):add(c,'TimesFM 2.5',np.maximum(point[i],0),np.maximum(q[i,:,1],0),np.maximum(q[i,:,9],0))
            status['timesfm']='executed'
        except Exception as e:
            rows=[r for r in rows if r['model']!='TimesFM 2.5'];status['timesfm']='failed';status['error']=str(e)
    d=pd.DataFrame(rows);d['abs_error']=(d.actual-d.forecast).abs();d['sq_error']=(d.actual-d.forecast)**2;d.to_csv(output/'forecast_predictions.csv',index=False)
    def summarize(g,keys):
        a=[]
        for k,z in g.groupby(keys):
            if not isinstance(k,tuple):k=(k,)
            q=z.q10.notna()&z.q90.notna(); per=z.groupby(['task','session']).abs_error.mean()
            a.append(dict(zip(keys,k))|dict(sessions=z.session.nunique(),forecast_cases=len(z)//H,test_bins=len(z),MAE=z.abs_error.mean(),RMSE=np.sqrt(z.sq_error.mean()),session_macro_MAE=per.mean(),bias=(z.forecast-z.actual).mean(),coverage_80=((z.loc[q,'actual']>=z.loc[q,'q10'])&(z.loc[q,'actual']<=z.loc[q,'q90'])).mean() if q.any() else None))
        return pd.DataFrame(a).sort_values('MAE')
    summarize(d,['model']).to_csv(output/'forecast_summary.csv',index=False)
    summarize(d,['task','model']).to_csv(output/'task_summary.csv',index=False)
    summarize(d,['origin_seconds','model']).to_csv(output/'origin_summary.csv',index=False)
    matched=d[d.matched];summarize(matched,['origin_seconds','model']).to_csv(output/'matched_origin_summary.csv',index=False)
    summarize(matched,['model']).to_csv(output/'matched_summary.csv',index=False)
    # Paired session-cluster bootstrap, by task only: cross-task participant overlap unknown.
    rng=np.random.default_rng(20261208);out=[]
    for task,g in d.groupby('task'):
        p=g.groupby(['session','model']).abs_error.mean().unstack();base=p['History mean'].to_numpy();draw=rng.integers(0,len(p),(5000,len(p)))
        for model in p.columns:
            if model=='History mean':continue
            delta=p[model].to_numpy()-base;lo,hi=np.quantile(delta[draw].mean(axis=1),[.025,.975]);out.append(dict(task=task,model=model,n_sessions=len(p),mean_paired_MAE_difference=delta.mean(),ci95_lower=lo,ci95_upper=hi))
    pd.DataFrame(out).to_csv(output/'task_paired_bootstrap.csv',index=False)
    (output/'run_status.json').write_text(json.dumps(status,indent=2));print(summarize(d,['model']).to_string(index=False));print(json.dumps(status,indent=2));return status
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--data',default=str(Path(__file__).with_name('event_counts.csv')));ap.add_argument('--output',default='results');ap.add_argument('--timesfm',action='store_true');a=ap.parse_args();run(a.data,a.output,a.timesfm)
