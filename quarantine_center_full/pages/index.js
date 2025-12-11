
import { useEffect, useMemo, useState } from 'react';

const TODAY = (()=>{ const d=new Date(); d.setHours(0,0,0,0); return d.toISOString().slice(0,10); })();
const CAPACITY = 74;
const FEVER_THRESHOLD_F = 100.4;

function uid(prefix='p'){ return prefix+'_'+Math.random().toString(36).slice(2,9); }

function seedPatients(n=30){
  const arr=[];
  for(let i=1;i<=n;i++){
    arr.push({
      id: uid('p'),
      name: `Patient ${i}`,
      bed: i,
      age: 25 + (i%30),
      admittedAt: new Date(Date.now() - (i%8)*86400000).toISOString(),
      tempRecords:{}, // date -> [{value, time, nurse}]
      doctorVisits:{}, // date -> {doctor, note, at}
      status:'admitted',
      outcome:null
    });
  }
  return arr;
}

function load(){
  try {
    const raw = localStorage.getItem('qc_full_v1');
    if(!raw) return null;
    return JSON.parse(raw);
  } catch(e){ return null; }
}

function save(state){
  localStorage.setItem('qc_full_v1', JSON.stringify(state));
}

export default function Home(){
  const [state, setState] = useState(()=> load() || { patients: seedPatients(30), users: { nurses:['Nurse A'], doctors:['Dr. Rao'], admins:['Admin'] } });
  const [role, setRole] = useState('nurse'); // nurse | doctor | admin
  const [view, setView] = useState('dashboard'); // dashboard | patients | patient:id
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('');

  useEffect(()=> save(state), [state]);

  const occupancy = useMemo(()=> state.patients.filter(p=>p.status==='admitted').length, [state.patients]);

  function addTemp(pid, date, temp, nurse){
    setState(prev=>{
      const patients = prev.patients.map(p=>{
        if(p.id!==pid) return p;
        const tr = {...p.tempRecords};
        const arr = tr[date] ? [...tr[date]] : [];
        arr.push({value: Number(temp), time: new Date().toISOString(), nurse});
        tr[date] = arr;
        return {...p, tempRecords: tr};
      });
      return {...prev, patients};
    });
  }

  function markVisit(pid, date, doctor, note=''){
    setState(prev=>{
      const patients = prev.patients.map(p=>{
        if(p.id!==pid) return p;
        const dr = {...p.doctorVisits};
        dr[date] = { doctor, note, at: new Date().toISOString() };
        return {...p, doctorVisits: dr};
      });
      return {...prev, patients};
    });
  }

  function discharge(pid, outcome='success'){
    setState(prev=>{
      const patients = prev.patients.map(p=> p.id===pid ? {...p, status:'discharged', outcome, dischargedAt: new Date().toISOString()} : p );
      return {...prev, patients};
    });
  }

  function markDeceased(pid){
    setState(prev=>{
      const patients = prev.patients.map(p=> p.id===pid ? {...p, status:'deceased', outcome:'deceased', deceasedAt: new Date().toISOString()} : p );
      return {...prev, patients};
    });
  }

  function dateHadFever(arr=[]){
    if(!arr || arr.length===0) return true;
    return arr.some(t=> Number(t.value) >= FEVER_THRESHOLD_F);
  }

  function hasThreeConsecutiveFeverFree(p){
    const dates = [];
    for(let i=0;i<7;i++){
      const d = new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      dates.push(d.toISOString().slice(0,10));
    }
    let c=0;
    for(const d of dates){
      const arr = p.tempRecords[d] || [];
      const had = dateHadFever(arr);
      if(!had) c++; else c=0;
      if(c>=3) return true;
    }
    return false;
  }

  const missingToday = useMemo(()=>{
    const arr=[];
    for(const p of state.patients){
      if(p.status!=='admitted') continue;
      const temps = p.tempRecords[TODAY] || [];
      const visited = !!p.doctorVisits[TODAY];
      if(temps.length===0 || !visited) arr.push({p, tempsRecorded: temps.length>0, visited});
    }
    return arr;
  }, [state.patients]);

  const metrics = useMemo(()=>{
    const total = state.patients.length;
    const deceased = state.patients.filter(x=>x.outcome==='deceased').length;
    const success = state.patients.filter(x=>x.outcome==='success').length;
    const mortality = total===0?0:(deceased/total*100);
    const successRate = total===0?0:(success/total*100);
    return { total, deceased, success, mortality: mortality.toFixed(1), successRate: successRate.toFixed(1) };
  }, [state.patients]);

  function openPatient(p){
    setSelected(p); setView('patient'); window.scrollTo(0,0);
  }

  function admitNew(){
    const p = { id: uid('p'), name:`Patient ${state.patients.length+1}`, bed: state.patients.length+1, age: 30, admittedAt: new Date().toISOString(), tempRecords:{}, doctorVisits:{}, status:'admitted', outcome:null };
    setState(prev=> ({...prev, patients:[p, ...prev.patients]}));
  }

  const visible = state.patients.filter(p=> !filter || p.name.toLowerCase().includes(filter.toLowerCase()) || String(p.bed).includes(filter)).slice(0,200);

  return (
    <div className="container">
      <div className="topbar">
        <div style={{display:'flex',gap:12,alignItems:'center'}}>
          <div style={{fontWeight:700}}>Quarantine Center — Full Prototype</div>
          <div className="small">Role:</div>
          <select value={role} onChange={e=>setRole(e.target.value)} className="input">
            <option value="nurse">Nurse</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
          </select>
          <div className="small">Occupancy: <b>{occupancy}</b> / {CAPACITY}</div>
        </div>
        <div style={{display:'flex',gap:8}}>
          <button className="btn" onClick={()=>{setView('dashboard'); setSelected(null);}}>Dashboard</button>
          <button className="btn-outline" onClick={()=>setView('patients')}>Patients</button>
          <button className="btn-outline" onClick={()=>{ navigator.clipboard && navigator.clipboard.writeText(location.href); alert('Page URL copied to clipboard'); }}>Copy Link</button>
        </div>
      </div>

      {view==='dashboard' && (
        <div style={{marginTop:16}} className="grid cols-3">
          <div>
            <div className="card" style={{marginBottom:12}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <div><div style={{fontSize:18,fontWeight:700}}>Dashboard</div><div className="small">Today: {TODAY}</div></div>
                <div style={{textAlign:'right'}}><div className="small">Total Patients</div><div style={{fontWeight:700,fontSize:20}}>{metrics.total}</div></div>
              </div>
            </div>

            <div className="card" style={{marginBottom:12}}>
              <div style={{fontWeight:700}}>Metrics</div>
              <div style={{display:'flex',gap:12,marginTop:8}}>
                <div className="card small" style={{flex:1}}>Mortality<br/><b>{metrics.mortality}%</b></div>
                <div className="card small" style={{flex:1}}>Success<br/><b>{metrics.successRate}%</b></div>
                <div className="card small" style={{flex:1}}>Admitted<br/><b>{state.patients.filter(p=>p.status==='admitted').length}</b></div>
              </div>
            </div>

            <div className="card">
              <div style={{fontWeight:700, marginBottom:8}}>Patients missing today's tasks ({missingToday.length})</div>
              <div className="list">
                {missingToday.slice(0,80).map(({p, tempsRecorded, visited})=>(
                  <div key={p.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 0',borderBottom:'1px solid #f3f4f6'}}>
                    <div>
                      <div style={{fontWeight:600}}>{p.name} <span className="small">Bed {p.bed}</span></div>
                      <div className="small">Temp: {tempsRecorded?'Yes':'No'} — Visit: {visited?'Yes':'No'}</div>
                    </div>
                    <div style={{display:'flex',gap:8}}>
                      {!tempsRecorded && role==='nurse' && <button className="btn" onClick={()=>{ openPatient(p); }}>Record Temp</button>}
                      {!visited && role==='doctor' && <button className="btn" onClick={()=>{ openPatient(p); }}>Mark Visit</button>}
                      <button className="btn-outline" onClick={()=>openPatient(p)}>Open</button>
                    </div>
                  </div>
                ))}
                {missingToday.length===0 && <div className="small">All good — all patients have temp & doctor visit recorded today.</div>}
              </div>
            </div>
          </div>

          <div>
            <div className="card" style={{marginBottom:12}}>
              <div style={{fontWeight:700}}>Quick Actions</div>
              <div style={{marginTop:8,display:'flex',flexDirection:'column',gap:8}}>
                <button className="btn" onClick={admitNew}>Admit New Patient</button>
                <button className="btn-outline" onClick={()=>{ const p = state.patients.find(x=>x.status==='admitted'); if(p) openPatient(p); }}>Open first admitted</button>
              </div>
            </div>

            <div className="card">
              <div style={{fontWeight:700}}>Suggested discharges</div>
              <div style={{marginTop:8}} className="list">
                {state.patients.filter(p=>p.status==='admitted' && hasThreeConsecutiveFeverFree(p)).map(p=>(
                  <div key={p.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 0',borderBottom:'1px solid #f3f4f6'}}>
                    <div><div style={{fontWeight:700}}>{p.name} <span className="small">Bed {p.bed}</span></div><div className="small">3 consecutive fever-free days</div></div>
                    <div style={{display:'flex',gap:8}}>
                      <button className="btn" onClick={()=>{ markVisit(p.id,TODAY,state.users.doctors[0],'Suggest discharge'); }}>Doctor note</button>
                      <button className="btn" onClick={()=>discharge(p.id,'success')}>Discharge</button>
                    </div>
                  </div>
                ))}
                {state.patients.filter(p=>p.status==='admitted' && hasThreeConsecutiveFeverFree(p)).length===0 && <div className="small">No suggested discharges.</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {view==='patients' && (
        <div style={{marginTop:16}}>
          <div style={{display:'flex',gap:8,marginBottom:12}}>
            <input placeholder="Search by name or bed" className="input" value={filter} onChange={e=>setFilter(e.target.value)} />
            <button className="btn" onClick={admitNew}>Admit New</button>
            <button className="btn-outline" onClick={()=>{ setState(prev=> ({...prev, patients: prev.patients.slice().sort((a,b)=> a.bed - b.bed)}) ) }}>Sort by bed</button>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12}}>
            {visible.map(p=>(
              <div key={p.id} className="card">
                <div style={{display:'flex',justifyContent:'space-between'}}><div style={{fontWeight:700}}>{p.name}</div><div className="small">Bed {p.bed}</div></div>
                <div className="small">Status: {p.status}</div>
                <div style={{marginTop:8,display:'flex',gap:8}}>
                  <button className="btn" onClick={()=>openPatient(p)}>Open</button>
                  <button className="btn-outline" onClick={()=>{ navigator.clipboard && navigator.clipboard.writeText(p.id); alert('Patient id copied'); }}>Copy ID</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view==='patient' && selected && (
        <div style={{marginTop:16,display:'grid',gridTemplateColumns:'1fr 360px',gap:12}}>
          <div className="card">
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <div>
                <div style={{fontSize:18,fontWeight:700}}>{selected.name}</div>
                <div className="small">Bed {selected.bed} • Age {selected.age}</div>
              </div>
              <div style={{textAlign:'right'}}>
                <div className="small">Admitted: {new Date(selected.admittedAt).toLocaleDateString()}</div>
                <div className="small">Status: {selected.status}</div>
              </div>
            </div>

            <div style={{marginTop:12}}>
              <h4 style={{margin:0,fontSize:15,fontWeight:700}}>Temperatures</h4>
              <div className="small" style={{marginTop:6}}>Record a temperature reading (°F). Fever threshold: {FEVER_THRESHOLD_F}°F</div>
              <div style={{display:'flex',gap:8,marginTop:8,alignItems:'flex-end'}}>
                <input id="tempVal" type="number" defaultValue={98.6} className="input" style={{width:120}} />
                <input id="tempDate" type="date" defaultValue={TODAY} className="input" />
                {role==='nurse' && <button className="btn" onClick={()=>{
                  const v = document.getElementById('tempVal').value;
                  const d = document.getElementById('tempDate').value || TODAY;
                  addTemp(selected.id,d,v,state.users.nurses[0]);
                  // refresh selected
                  setSelected(state.patients.find(x=>x.id===selected.id));
                }}>Save Temp</button>}
                <button className="btn-outline" onClick={()=>{ setView('patients'); setSelected(null); }}>Back</button>
              </div>

              <div style={{marginTop:12}} className="list">
                {Object.keys(selected.tempRecords).length===0 && <div className="small">No temp records yet.</div>}
                {Object.entries(selected.tempRecords).sort((a,b)=>b[0].localeCompare(a[0])).map(([d, arr])=>(
                  <div key={d} style={{padding:8,borderBottom:'1px solid #f3f4f6'}}>
                    <div style={{fontWeight:700}}>{d}</div>
                    <div className="small">Readings: {arr.map(x=>x.value).join(', ')}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{marginTop:12}}>
              <h4 style={{fontSize:15,fontWeight:700}}>Doctor visits</h4>
              <div style={{display:'flex',gap:8,marginTop:8,alignItems:'flex-end'}}>
                <input id="docNote" placeholder="Note" className="input" />
                <input id="docDate" type="date" defaultValue={TODAY} className="input" />
                {role==='doctor' && <button className="btn" onClick={()=>{
                  const note = document.getElementById('docNote').value;
                  const d = document.getElementById('docDate').value || TODAY;
                  markVisit(selected.id,d,state.users.doctors[0],note);
                  setSelected(state.patients.find(x=>x.id===selected.id));
                  document.getElementById('docNote').value='';
                }}>Mark Visit</button>}
              </div>

              <div style={{marginTop:8}} className="list">
                {Object.entries(selected.doctorVisits).length===0 && <div className="small">No visits</div>}
                {Object.entries(selected.doctorVisits).sort((a,b)=>b[0].localeCompare(a[0])).map(([d,v])=>(
                  <div key={d} style={{padding:8,borderBottom:'1px solid #f3f4f6'}}>
                    <div style={{fontWeight:700}}>{d}</div>
                    <div className="small">{v.doctor} — {v.note}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{marginTop:12,display:'flex',gap:8}}>
              {role==='admin' && selected.status==='admitted' && <button className="btn" onClick={()=>{ discharge(selected.id,'success'); setSelected(state.patients.find(x=>x.id===selected.id)); }}>Discharge</button>}
              {role==='admin' && selected.status==='admitted' && <button className="btn" onClick={()=>{ markDeceased(selected.id); setSelected(state.patients.find(x=>x.id===selected.id)); }}>Mark Deceased</button>}
              <div style={{marginLeft:'auto'}} className="small">Eligible for discharge: {hasThreeConsecutiveFeverFree(selected) ? 'Yes' : 'No'}</div>
            </div>
          </div>

          <div className="card">
            <div style={{fontWeight:700}}>Patient Summary</div>
            <div style={{marginTop:8}} className="small">
              <div>Doctor visits: {Object.keys(selected.doctorVisits).length}</div>
              <div style={{marginTop:8}}>Recent temps:</div>
              <div style={{marginTop:6}}>
                {Object.entries(selected.tempRecords).slice(-3).reverse().map(([d,arr])=>(
                  <div key={d} className="small">{d}: {arr.map(x=>x.value).join(', ')}</div>
                ))}
                {Object.keys(selected.tempRecords).length===0 && <div className="small">—</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{marginTop:20}} className="card">
        <div style={{fontWeight:700}}>Mortality Monitor</div>
        <div style={{marginTop:8}} className="small">Expected mortality: 15% — Current: {metrics.mortality}%</div>
        <div style={{marginTop:12}}>
          <MortalityChart patients={state.patients} />
        </div>
      </div>

    </div>
  );
}

function MortalityChart({patients}){
  const total = patients.length || 1;
  const deaths = patients.filter(p=>p.outcome==='deceased').length;
  const percent = Math.round((deaths/total)*100);
  // simple bar
  return (
    <div style={{display:'flex',alignItems:'center',gap:12}}>
      <div style={{width:200,height:20,background:'#f3f4f6',borderRadius:6,overflow:'hidden'}}>
        <div style={{width:`${percent}%`,height:'100%',background:'#ef4444'}} />
      </div>
      <div className="small">{deaths} deaths / {total} patients — {percent}%</div>
    </div>
  );
}
