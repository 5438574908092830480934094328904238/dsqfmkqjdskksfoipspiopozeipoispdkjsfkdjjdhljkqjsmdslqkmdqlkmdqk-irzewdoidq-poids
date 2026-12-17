function convert(text){
  const j=JSON.parse(text.replace(/^\uFEFF/,'').replace(/\0+$/,''));
  const s=j.song&&typeof j.song==='object'?j.song:j;
  if(!Array.isArray(s.notes)) throw new Error('No "notes" array of sections. Is this a Psych chart (not events.json or metadata)?');
  const v1=String(s.format||j.format||'').startsWith('psych_v1');
  const warn=new Set(), events=[...(s.events||[])];
  let count=0, sustains=0, bpmChanges=0;
  const notes=s.notes.map((sec,i)=>{
    const must=!!sec.mustHitSection, out=[];
    for(const n of sec.sectionNotes||[]){
      const t=n[0]; let lane=n[1]; const len=Number(n[2])||0;
      if(!Number.isFinite(t)||!Number.isInteger(lane)) throw new Error('Bad note in section '+(i+1)+': '+JSON.stringify(n));
      if(lane<0){events.push(n);continue}
      if(lane>7){warn.add('Lanes above 7 (multikey) are not supported; those notes were removed.');continue}
      if(n[3]){
        if(/hurt|mine|death/i.test(n[3])){warn.add('Removed "'+n[3]+'" notes (the game has no hazard notes).');continue}
        warn.add('Note type "'+n[3]+'" plays as a normal note.');
      }
      if(v1&&!must) lane=(lane+4)%8;
      out.push([t,lane,Math.max(0,len)]); count++; if(len>0) sustains++;
    }
    if(sec.changeBPM){bpmChanges++}
    if(sec.gfSection) warn.add('GF sections are kept in the file but ignored by the game.');
    return {...sec,mustHitSection:must,sectionNotes:out.sort((a,b)=>a[0]-b[0])};
  });
  if(events.length) warn.add(events.length+' event(s) kept in the file, but the game does not run them.');
  if(bpmChanges) warn.add('BPM changes are kept and note timing stays correct, but the camera beat uses the starting BPM.');
  if(s.stage||s.player1) warn.add('Characters and stage are kept in the file; the game does not switch them.');
  if(!count) warn.add('The converted chart has no notes.');
  const song={...s,format:'roblox_fnf',bpm:Number(s.bpm)||120,speed:Number(s.speed)||1,notes,events};
  return {json:JSON.stringify({song}),warnings:[...warn],info:`${count} notes (${sustains} sustains), ${notes.length} sections, BPM ${song.bpm}, speed ${song.speed}, ${bpmChanges} BPM changes`};
}
if(typeof document!=='undefined'){
  const $=id=>document.getElementById(id);
  const btns=on=>['dl','copy','mod'].forEach(i=>$(i).disabled=!on);
  const reset=()=>{$('out').value='';$('err').textContent='';$('warn').innerHTML='';btns(false)};
  const load=async f=>{if(!f)return;reset();$('in').value=await f.text();$('status').textContent='Loaded '+f.name;
    const m=f.name.match(/-(easy|hard)\.json$/i);$('diff').value=m?(m[1].toLowerCase()==='easy'?'Easy':'Hard'):'Normal'};
  $('file').onchange=e=>load(e.target.files[0]);
  $('in').oninput=reset;
  document.ondragover=e=>e.preventDefault();
  document.ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])};
  $('go').onclick=()=>{reset();try{const r=convert($('in').value);$('out').value=r.json;btns(true);
    $('status').textContent='Converted: '+r.info;
    r.warnings.forEach(w=>{const li=document.createElement('li');li.textContent=w;$('warn').append(li)})}
    catch(e){$('err').textContent=e.message;$('status').textContent='Conversion failed.'}};
  $('dl').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('out').value],{type:'application/json'}));a.download=$('diff').value+'.json';a.click()};
  const copy=async t=>{try{await navigator.clipboard.writeText(t)}catch(e){const x=document.createElement('textarea');x.value=t;document.body.append(x);x.select();document.execCommand('copy');x.remove()}$('status').textContent='Copied.'};
  $('copy').onclick=()=>copy($('out').value);
  $('mod').onclick=()=>copy('return [==['+$('out').value+']==]');
}
