// Run with node test-comparison.js after python3 build.py. Exercise the same
// JavaScript functions and embedded measurements that ship in the offline HTML.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const zlib = require('node:zlib');
const script = fs.readFileSync('dist/index.html','utf8').split('<script>')[1].split('</script>')[0];
const data = JSON.parse(zlib.gunzipSync(Buffer.from(script.match(/atob\('([^']+)'\)/)[1],'base64')));
const context = vm.createContext({data,assert,document:{getElementById:()=>({getContext:()=>({})})}});
vm.runInContext(script.split('(async()=>{try{')[0],context);
vm.runInContext('D=data; all=D.routes.filter(r=>r.files.length); by=Object.fromEntries(all.map(r=>[r.param,r]));',context);
const get = name=>vm.runInContext(name,context);
const {encodePose,decodePose,measurePose,comparisonCSV,difference,poseFor} = context;
const byId = get('by');
const close = (a,b,msg)=>{
  if (a==null||b==null) assert.ok(a==null && b==null,msg+' '+a+' vs '+b);
  else assert.ok(Math.abs(a-b)<0.00001,msg+' '+a+' vs '+b);
};
for(const r of Object.values(byId)) {
  const original=poseFor(r);
  assert.equal(encodePose(original),r.param);
  assert.equal(decodePose(r.param).r,r);
  for(const k of r.files) {
    const custom = poseFor(r,k);
    assert.equal(decodePose(encodePose(custom)).k,k);
  }
  if(r.group!=='Versus')continue;
  const m=measurePose(original);
  for(const key of ['ledgeSpan','leftGap','rightGap','floorY','blastHeight','blastWidth'])
    close(m[key],r.metrics[key],r.param+' '+key);
  close(m.floorWidth,r.metrics.longestFloorSpan,r.param+' widest solid');
  close(m.platformCount,r.metrics.platformRuns,r.param+' platforms');
}
const bf=decodePose('Battlefield'), fd=decodePose('Final_Destination');
const mario=decodePose('Metal_Cavern_L'), yoshi=decodePose('Yoshis_Story');
const summary=context.measurementGroups([bf,fd,mario,yoshi]).groups.Summary;
const values=label=>summary.find(m=>m.label===label).values;
const deltas=label=>values(label).map(n=>difference(n,values(label)[0]));
assert.equal(deltas('Blast width')[1],44);
assert.equal(deltas('Blast height')[1],19.2);
assert.equal(deltas('Bottom Y')[1],-31.2);
assert.equal(deltas('Ledge span')[1],34.321);
assert.equal(deltas('Ledge span')[2],null);
assert.equal(values('Block rows')[2],7);
assert.equal(values('Drop-through runs')[1],0);
close(values('Left gap')[3],119.7,'Yoshi left');
close(values('Right gap')[3],117.6,'Yoshi right');
assert.deepEqual(Array.from(measurePose(bf).platforms,s=>Number(s.yMin.toFixed(1))),[27.2,27.2,54.4]);
assert.ok(comparisonCSV([bf,fd]).includes('"448","492","44"'));
const dream=decodePose('Dream_Land');
const off=dream.f.positions.findIndex(p=>p.mode==='Off');
const hazardOff=poseFor(dream.r,dream.k,{...dream.v,position:off});
assert.equal(measurePose(decodePose(encodePose(hazardOff))).top,220);
const stadium=decodePose('Pokemon_Stadium_2_L');
const ground=poseFor(stadium.r,stadium.k,{...stadium.v,position:3,sets:[3],choice:'3'});
assert.equal(decodePose(encodePose(ground)).v.sets[0],3);
assert.equal(decodePose('Battlefield~99~2~all~').k,bf.k);
assert.equal(decodePose('__proto__'),null);
console.log('Checked all reference poses, signed changes, platforms, missing data, CSV, phases and link round trips.');
