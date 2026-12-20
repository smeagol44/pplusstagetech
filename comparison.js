// The active stage is always the first column. Other stages retain their chosen
// file, position, collision sets and object when the user changes the baseline.
const pens = [
  {color:'#f3f8ff', dash:[]},
  {color:'#c2a0ff', dash:[9,5]},
  {color:'#ffb453', dash:[2,5]},
  {color:'#62d9ff', dash:[10,5,2,5]}
];
const poses = new Map();
let compareIds = [], compared = [], panels = [], draft = [];
let splitView = false, measureGroup = 'Summary', terrainView = false;

function positionFor(f, v) {
  if (!String(v.position).startsWith('c')) return f.positions[v.position];
  const p = f.clipBounds[Number(v.position.slice(1))];
  return {...p, points:{}, blastWidth:p.right-p.left, blastHeight:p.top-p.bottom};
}

function poseFor(r, k=r.files[0], v=r.views[k]) {
  const f = D.files[k];
  return {r, k, f, v, p:positionFor(f,v)};
}

function sameTerrain({r,k,v}) {
  const d = r.views[k];
  return k===r.files[0] && v.dy===d.dy && String(v.sets)===String(d.sets) &&
         v.object===d.object && (v.objSet==null || d.sets.length===1);
}

function poseName({r,k,f,v,p}) {
  const parts = [];
  if (r.files.length>1) parts.push('file '+(r.files.indexOf(k)+1));
  const phase = f.phases?.find(q=>q.position===v.position && String(q.sets)===String(v.sets));
  if (phase) parts.push(phase.name);
  if (p.mode) parts.push('hazards '+p.mode.toLowerCase());
  else if (!phase && v.position!==r.views[k].position) parts.push(p.animation || 'bounds '+p.id);
  if (!phase && v.choice!=null) parts.push(v.choice==='all'?'all sets':'set '+v.choice);
  if (v.object!=null && v.object!==r.views[k].object) parts.push('object '+v.object);
  return parts.join(' · ');
}

// A plain #Battlefield URL remains valid. Only non-default pose options need
// a suffix. Accept known indices only, so malformed shared links fall back safely.
function encodePose({r,k,v}) {
  const d=r.views[k];
  if (k===r.files[0] && v.position===d.position && !v.choice && v.object===d.object && v.objSet==null) return r.param;
  const choice=v.choice==='phase'?'p'+v.sets.join('-'):(v.choice??'');
  const obj=v.object==null?'':(v.objSet??'')+'-'+v.object;
  return [r.param,r.files.indexOf(k),v.position,choice,obj].join('~');
}

function decodePose(code) {
  const [id,file,pos,choice,obj] = code.split('~');
  if (!Object.hasOwn(by,id)) return null;
  const r=by[id], fallback=()=>poseFor(r);
  if (!/^\d+$/.test(file)) return fallback();
  const k=r.files[Number(file)];
  if (!k) return fallback();
  const f=D.files[k], v={...r.views[k]};
  if (/^\d+$/.test(pos) && f.positions[Number(pos)]?.valid) v.position=Number(pos);
  else if (/^c\d+$/.test(pos) && f.clipBounds[Number(pos.slice(1))]) v.position=pos;
  else return fallback();
  v.dy=k==='STGPLANETZEBES' && v.position===0?120:0;
  if (choice) {
    v.choice=choice;
    if (choice==='all') v.sets=f.collisions.map((_,i)=>i);
    else if (/^\d+$/.test(choice) && f.collisions[Number(choice)]) v.sets=[Number(choice)];
    else {
      const phase=f.phases?.find(t=>'p'+t.sets.join('-')===choice);
      if (!phase) return fallback();
      v.choice='phase';
      v.sets=phase.sets;
    }
  }
  v.object=null;
  if (obj) {
    if (!/^\d*-\d+$/.test(obj)) return fallback();
    const [set,id]=obj.split('-');
    const i=set===''?v.sets[0]:Number(set);
    if (!v.sets.includes(i) || !f.collisions[i].objects.some(o=>o.id===Number(id))) return fallback();
    v.object=Number(id);
    if (set!=='') v.objSet=i;
  }
  return poseFor(r,k,v);
}

function loadRoster() {
  poses.clear();
  const [roster,opts]=location.hash.slice(1).split('?');
  for (const code of roster.split(',')) {
    const item=decodePose(code);
    if (item) poses.set(item.r.param,item);
    if (poses.size===pens.length) break;
  }
  const [first,...others]=poses.keys();
  stage=null;
  compareIds=others;
  splitView=others.length>0 && new URLSearchParams(opts).get('layout')==='split';
  setStage(first||'Battlefield',false);
}

function rosterHash() {
  return '#'+compared.map(encodePose).join(',')+(splitView?'?layout=split':'');
}

function tag(r,i,editing=false) {
  const {color,dash}=pens[i];
  const sample='<svg width="20" height="6" aria-hidden="true"><path d="M0 3h20" stroke="currentColor" stroke-width="3" stroke-dasharray="'+(dash.join(' ')||'none')+'"/></svg>';
  const text=sample+h(r.name)+(i===0?'<small>Base</small>':'');
  const name=!i||editing ? '<span class="tagName">'+text+'</span>' :
    '<button class="tagName" data-base="'+h(r.param)+'" title="Make baseline" aria-label="Use '+h(r.name)+' as baseline">'+text+'</button>';
  const remove=i?'<button type="button" class="remove" data-remove="'+h(r.param)+'" aria-label="Remove '+h(r.name)+'">×</button>':'';
  return '<span class="stageTag" style="--tone:'+color+'">'+name+remove+'</span>';
}

function renderPicker(reset=false) {
  const q=$('findCompare').value.trim();
  const full=draft.length===pens.length-1;
  const n=draft.length+1;
  $('pickCount').textContent=n+' of '+pens.length+' stages';
  $('pickTray').innerHTML=[stage.param,...draft].map((id,i)=>tag(by[id],i,true)).join('');
  const matches=all.filter(r=>r!==stage && search(r,q));
  function rank(r) {
    const starts=norm(r.name).startsWith(norm(q));
    return (starts?0:2)+(r.button==='Default'&&r.group==='Versus'?0:1);
  }
  matches.sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
  $('pickResults').innerHTML=matches.map(r=>{
    const on=draft.includes(r.param);
    const sub=r.group!=='Versus'?r.group:r.button==='Default'?'Base stage':r.baseTitle+' / '+r.button;
    return '<button type="button" aria-pressed="'+on+'" data-pick="'+h(r.param)+'" '+(full&&!on?'disabled':'')+'>'+
      '<span class="pickIcon" aria-hidden="true">'+(on?'✓':'+')+'</span><span>'+h(r.name)+'</span><small>'+h(sub)+'</small></button>';
  }).join('')||'<p class="empty">No other stages match this search.</p>';
  if(reset) $('pickResults').scrollTop=0;
  $('applyCompare').disabled=!draft.length&&!compareIds.length;
  $('applyCompare').textContent=draft.length?'Compare '+n+' stages':compareIds.length?'Clear comparison':'Select another stage';
}

function togglePick(id) {
  if (draft.includes(id)) draft=draft.filter(x=>x!==id);
  else if (id!==stage.param && draft.length<pens.length-1) draft.push(id);
  renderPicker();
  const input=$('findCompare');
  if (draft.length===pens.length-1) $('applyCompare').focus();
  else { input.focus({preventScroll:true}); input.select(); }
}

function updateComparison() {
  const ids=[stage.param,...compareIds];
  poses.set(stage.param,poseFor(stage,key,view));
  for (const id of poses.keys()) if (!ids.includes(id)) poses.delete(id);
  compared=ids.map(id=>poses.get(id)||poseFor(by[id]));
  const active=compareIds.length>0;
  if (!active) {
    splitView=false;
    measureGroup='Summary';
    $('different').checked=false;
  }
  $('compareBar').hidden=$('comparison').hidden=!active;
  $('compareText').textContent=active?'Compare ('+ids.length+')':'Compare';
  $('stageTags').innerHTML=compared.map(({r},i)=>tag(r,i)).join('');
  $('overlayMode').setAttribute('aria-pressed',String(!splitView));
  $('splitMode').setAttribute('aria-pressed',String(splitView));
  $('overlayKey').textContent=!active?'':splitView?'Linked scale · Ctrl + scroll to zoom':'Dashed lines show other stages';
  $('shareURL').hidden=true;
  $('copyCompare').textContent='Copy link';
  $('baselabel').textContent=stage.name+' details';
  if (active) renderMeasures();
  try {history.replaceState(null,'',rosterHash())} catch {}
  hover=null;
  if (!marks.length) $('desc').textContent='';
  fit(terrainView);
}

function setupCompare() {
  $('compare').onclick=()=>{
    draft=compareIds.slice();
    $('findCompare').value='';
    renderPicker(true);
    $('stagePicker').showModal();
    $('findCompare').focus();
  };
  $('cancelCompare').onclick=()=>$('stagePicker').close();
  $('findCompare').oninput=()=>renderPicker(true);
  $('findCompare').onkeydown=e=>{
    if(e.key==='Enter') {
      e.preventDefault();
      const first=$('pickResults').querySelector('button:not(:disabled)');
      if (first && e.target.value.trim()) togglePick(first.dataset.pick);
      else if (draft.length) $('compareForm').requestSubmit();
    }
  };
  $('pickResults').onclick=e=>{
    const item=e.target.closest('[data-pick]');
    if(item&&!item.disabled) togglePick(item.dataset.pick);
  };
  $('pickTray').onclick=e=>{if (e.target.dataset.remove) togglePick(e.target.dataset.remove)};
  $('compareForm').onsubmit=e=>{
    e.preventDefault();
    compareIds=draft.slice();
    $('stagePicker').close();
    updateComparison();
  };
  $('stageTags').onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn) return;
    if(btn.dataset.base) setStage(btn.dataset.base,false);
    else if(btn.dataset.remove) {
      compareIds=compareIds.filter(id=>id!==btn.dataset.remove);
      updateComparison();
    }
  };
  $('overlayMode').onclick=()=>{splitView=false;updateComparison()};
  $('splitMode').onclick=()=>{splitView=true;updateComparison()};
  $('jumpTable').onclick=()=>$('comparison').scrollIntoView({block:'start'});
  $('jumpPlot').onclick=()=>$('compareBar').scrollIntoView({block:'start'});
  $('endCompare').onclick=()=>{compareIds=[];updateComparison()};
  $('different').onchange=renderMeasures;
  $('measureGroup').onclick=e=>{
    if (!e.target.dataset.group) return;
    measureGroup=e.target.dataset.group;
    renderMeasures();
  };
  $('saveCompare').onclick=exportMeasures;
  $('copyCompare').onclick=async()=>{
    const link=(location.protocol==='file:'?'https://smeagol44.github.io/pplusstagetech/':location.href.split('#')[0])+rosterHash();
    try {
      await navigator.clipboard.writeText(link);
      $('copyCompare').textContent='Copied';
      setTimeout(()=>$('copyCompare').textContent='Copy link',1800);
    } catch {
      const input=$('shareURL');
      input.hidden=false;input.value=link;input.select();
    }
  };
}


// Compute each column from the selected collision records, including custom
// poses. Only use the published floor reference when its terrain still applies.
function measurePose(item) {
  const {r,f,v,p}=item;
  const records=sets(f,v);
  const rows=field=>records.flatMap(c=>c[field].filter(l=>include(l.obj,v)));
  const xs=rows('ledges').filter(l=>l.x>=p.left && l.x<=p.right &&
    l.y+v.dy>=p.bottom && l.y+v.dy<=p.top).map(l=>l.x);
  const left=xs.length>1?Math.min(...xs):null;
  const right=xs.length>1?Math.max(...xs):null;
  const solid=rows('surfaces').filter(s=>s.kind==='Floor');
  const platforms=rows('surfaces').filter(s=>s.kind==='Platform')
    .map(s=>({...s,yMin:s.yMin+v.dy,yMax:s.yMax+v.dy}))
    .sort((a,b)=>a.yMin-b.yMin || a.left-b.left);
  const blocks=v.object==null?f.blockMarkers?.platforms||[]:[];
  const y=sameTerrain(item)?r.metrics.floorY:null;
  const uncertain=records.some(c=>c.objects.some(o=>include(o.id,v) &&
    ['Ambiguous','Unresolved','Inferred model'].includes(o.basis))) || !!v.dy;
  const distance=(high,low)=>high==null||low==null?null:high-low;
  return {
    ...p,platforms,blocks,uncertain,
    ledgeSpan:distance(right,left),leftGap:distance(left,p.left),rightGap:distance(p.right,right),
    floorY:y,above:distance(p.top,y),below:distance(y,p.bottom),
    floorWidth:solid.length?Math.max(...solid.map(s=>s.width)):null,
    solidCount:solid.length,platformCount:platforms.length,blockCount:blocks.length,
    camWidth:distance(p.camRight,p.camLeft),camHeight:distance(p.camTop,p.camBottom)
  };
}

function measurementGroups(items) {
  const data=items.map(measurePose);
  const fields=definitions=>definitions.map(([label,key])=>({label,values:data.map(m=>m[key]??null)}));
  const summary=fields([
    ['Ledge span','ledgeSpan'],['Widest solid run','floorWidth'],
    ['Left gap','leftGap'],['Right gap','rightGap'],
    ['Drop-through runs','platformCount'],['Solid runs','solidCount'],
    ['Blast width','blastWidth'],['Blast height','blastHeight'],
    ['Left X','left'],['Right X','right'],['Top Y','top'],['Bottom Y','bottom'],
    ['Floor Y','floorY'],['Above floor','above'],['Below floor','below']
  ]);
  const platforms=fields([['Drop-through runs','platformCount']]);
  if (data.some(m=>m.blockCount)) {
    const count=fields([['Block rows','blockCount']])[0];
    summary.splice(6,0,count);
    platforms.push(count);
  }
  for (const [key,name] of [['platforms','Platform'],['blocks','Block row']]) {
    const n=Math.max(...data.map(m=>m[key].length));
    for(let i=0;i<n;i++) {
      const values=data.map(m=>m[key][i]);
      const sloped=values.some(v=>v && v.yMax-v.yMin>0.0001);
      const entries=[['Width','width'],['Left X','left'],['Right X','right']];
      if(key==='blocks') entries.splice(1,2,['Top Y','top'],['Left X','x1'],['Right X','x2']);
      else if(sloped) entries.splice(1,0,['Min Y','yMin'],['Max Y','yMax']);
      else entries.splice(1,0,['Height Y','yMin']);
      for (const [label,k] of entries) platforms.push({
        group:name+' '+(i+1),label,values:values.map(v=>v?.[k]??null)
      });
    }
  }
  const camera=fields([['Camera width','camWidth'],['Camera height','camHeight'],
    ['Left X','camLeft'],['Right X','camRight'],['Top Y','camTop'],['Bottom Y','camBottom']]);
  return {groups:{Summary:summary,Platforms:platforms,Camera:camera},
    warnings:items.filter((_,i)=>data[i].uncertain).map(o=>o.r.name)};
}

function difference(value,base) {
  return value==null || base==null?null:Number((value-base).toFixed(3));
}

function renderMeasures() {
  const {groups,warnings}=measurementGroups(compared);
  for (const button of $('measureGroup').children)
    button.setAttribute('aria-pressed',String(button.dataset.group===measureGroup));
  $('compareSummary').textContent='Changes are relative to '+stage.name+'. Select a colored stage name above the plot to change the baseline.';
  const heading=compared.map((o,i)=>{
    const sub=poseName(o);
    return '<th scope="col" style="color:'+pens[i].color+'">'+h(o.r.name)+
      (sub?'<br><small>'+h(sub)+'</small>':'')+'</th>';
  }).join('');
  const different=$('different').checked;
  let body='',lastGroup='';
  for (const {label,values,group} of groups[measureGroup]) {
    const base=values[0];
    if(different && values.every(v=>v===base || difference(v,base)===0)) continue;
    if(group && group!==lastGroup) {
      body+='<tr><td colspan="'+(values.length+1)+'" class="metricGroup"><span>'+h(group)+'</span></td></tr>';
      lastGroup=group;
    }
    const cells=values.map((value,i)=>{
      const delta=difference(value,base);
      const change=i && delta!=null?'<small class="'+(delta===0?'equal':'')+'">'+
        (delta>0?'+':'')+(delta===0?'=':fmt(delta,3))+'</small>':'';
      return '<td style="--tone:'+pens[i].color+'">'+fmt(value,3)+change+'</td>';
    });
    body+='<tr><th scope="row">'+label+'</th>'+cells.join('')+'</tr>';
  }
  if (!body) body='<tr><td class="empty" colspan="'+(compared.length+1)+'">No differences in these measurements.</td></tr>';
  const width=matchMedia('(max-width:640px)').matches?112+compared.length*104:162+compared.length*156;
  $('comparisonTable').innerHTML='<div class="scroller" tabindex="0"><table aria-label="'+measureGroup+' comparison" style="--tableWidth:'+width+'px"><thead><tr><th scope="col">Game units</th>'+
    heading+'</tr></thead><tbody>'+body+'</tbody></table></div>';
  const notes=['A dash means unavailable. An equals sign means equal to three decimal places.'];
  if(measureGroup==='Platforms') notes.unshift('Drop-through runs are sorted by lowest Y, then left to right. Row numbers describe order within each stage. Heights use stage coordinates.');
  if(measureGroup!=='Camera') notes.push('Tables use stored poses, including potentially inactive terrain. Playback affects the baseline drawing only.');
  if(warnings.length) notes.push('Some placements are inferred or unresolved on '+warnings.join(', ')+'.');
  $('cmpNotes').textContent=notes.join(' ');
}

function comparisonCSV(items) {
  const {groups}=measurementGroups(items);
  const labels=items.map(o=>[o.r.name,poseName(o)].filter(Boolean).join(' · '));
  const rows=[['Section','Metric',...labels,...labels.slice(1).map(n=>n+' minus '+labels[0])]];
  for (const [section,list] of Object.entries(groups)) for (const {label,values,group} of list) {
    rows.push([section,[group,label].filter(Boolean).join(' · '),
      ...values.map(v=>v==null?'':fmt(v,6)),...values.slice(1).map(v=>difference(v,values[0])??'')]);
  }
  return '\ufeff'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}

function exportMeasures() {
  save('Stage-comparison-'+compared.map(o=>o.r.param).join('-')+'.csv',comparisonCSV(compared),'text/csv');
}


// Panels share a world-to-pixel transform. Only the viewport offset changes.
function layoutPanels() {
  const plot=$('plot'), width=plot.clientWidth;
  const count=splitView?compared.length:1;
  const cols=count===1 || width<570?1:count===3 && width>=970?3:2;
  const rows=Math.ceil(count/cols);
  const gutter=2, header=splitView?30:0;
  const maxHeight=rows>1 && cols>1?Math.max(218,(window.innerHeight-435)/rows):450;
  const height=splitView?Math.max(218,Math.min(maxHeight,(width/cols)*.69)):0;
  C.style.touchAction=splitView?'pan-y':'';
  plot.style.height=splitView?Math.round(rows*(height+header)+(rows-1)*gutter)+'px':'';
  const total=plot.clientHeight, dpr=Math.min(devicePixelRatio||1,2);
  C.width=Math.round(width*dpr);
  C.height=Math.round(total*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  W=(width-gutter*(cols-1))/cols;
  H=(total-gutter*(rows-1))/rows-header;
  panels=Array.from({length:count},(_,i)=>{
    const centered=i===count-1 && count%cols===1 && cols===2;
    return {
      x:centered?(width-W)/2:(i%cols)*(W+gutter),
      y:Math.floor(i/cols)*(H+header+gutter)+header,
      indices:splitView?[i]:compared.map((_,j)=>j)
    };
  });
}

function fit(terrain) {
  if (!P || !compared.length) return;
  terrainView=terrain;
  layoutPanels();
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  function extend(x,y) {
    left=Math.min(left,x);right=Math.max(right,x);
    bottom=Math.min(bottom,y);top=Math.max(top,y);
  }
  for(const {f,v,p} of compared) {
    const lines=terrain?listLines(f,v):[];
    if(!lines.length) {extend(p.left,p.bottom);extend(p.right,p.top)}
    for(const l of lines) {extend(l.x1,l.y1);extend(l.x2,l.y2)}
    if(terrain && f.blockMarkers && v.object==null) {
      for(const b of f.blockMarkers.platforms){extend(b.x1,b.bottom);extend(b.x2,b.top)}
    }
  }
  scale=Math.min((W-90)/Math.max(12,right-left),(H-64)/Math.max(12,top-bottom));
  ox=W/2-(right+left)/2*scale;
  oy=H/2+(bottom+top)/2*scale;
  draw();
}

function draw() {
  if (!P || !(scale>0)) return;
  segments=[];
  ctx.clearRect(0,0,C.clientWidth,C.clientHeight);
  for (const panel of panels) {
    const {x,y,indices}=panel;
    if(splitView) {
      const i=indices[0];
      ctx.fillStyle='#112131';ctx.fillRect(x,y-30,W,30);
      ctx.fillStyle=pens[i].color;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='600 14px system-ui';
      ctx.fillText(compared[i].r.name,x+W/2,y-15,W-16);
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.beginPath();
    ctx.rect(0,0,W,H);
    ctx.clip();
    drawPanel(indices);
    ctx.restore();
  }
}
