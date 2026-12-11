const rewardTypes = {
  collecte:{label:'Collecte de plastique trié',value:40},
  curage:{label:'Curage encadré d’une grille',value:60}
};

function citizenBalance() {
  return db.ledger.filter(entry=>entry.owner===CITIZEN).reduce((total,entry)=>total+entry.value,0);
}

function relayLedger() {
  const entries=db.ledger.filter(entry=>entry.caseId===CASE_ID || entry.who==='Relais Icotaf');
  if(!entries.length)return '';
  return `<section class="card relayLedger"><header class="panelHead"><h2>Crédits du relais d’Icotaf</h2></header>${entries.map(entry=>`<div class="ledgerRow"><span class="rowIcon amber">${icon('award',18)}</span><div><strong>${esc(entry.label)}</strong><small>${esc(entry.who)}</small></div><b>+${entry.value} crédits</b></div>`).join('')}</section>`;
}

function rewardView() {
  if(db.role==='town')return intro('NDOX Rewards','Bilan collectif des actions vérifiées à Pikine.')+collectiveRewards();
  const citizen=db.role==='citizen';
  const actions=citizen?db.actions.filter(a=>a.owner===CITIZEN):db.actions;
  const button=citizen?b('reward-new','Déclarer une action','plus','btn primary'):'';
  const subtitle=citizen?'Awa Ndiaye · Mes actions de quartier':'Fatou Sarr · Vérification des photos avant et après';
  const summary=citizen?`${citizenBalance()} crédits fictifs`:`${actions.filter(a=>!a.approved).length} à vérifier`;
  const rows=actions.slice().sort((a,b)=>Number(a.approved)-Number(b.approved)).map(a=>{
    const type=rewardTypes[a.kind];
    return `<button class="queueItem" data-reward="${esc(a.id)}"><span class="rowIcon amber">${icon('award',18)}</span><span><strong>${type.label}</strong><small>${esc(a.owner)} · ${esc(a.place)}</small></span>${a.approved?pill('+'+type.value+' crédits','green'):pill('En attente','amber')}${icon('chevron',16)}</button>`;
  }).join('');
  return intro('NDOX Rewards',subtitle,button)+
    `<div class="moduleBanner amber"><span class="bigicon">${icon('award',30)}</span><div><strong>${summary}</strong><p>${citizen?'Mon solde après validation par le relais':'Actions citoyennes en attente de validation'}</p></div></div>
    <section class="card"><header class="panelHead"><h2>${citizen?'Historique de mes actions':'Actions soumises au relais'}</h2></header>${rows||'<p class="queueEmpty">Aucune action déclarée pour le moment.</p>'}</section>${citizen?'':relayLedger()}`;
}

function rewardForm() {
  openBox(head('Déclarer une action',CITIZEN+' · NDOX Rewards','award')+
    `<form class="dlgBody" id="rewardForm">
    ${field('Action réalisée',`<select name="kind">${options(Object.entries(rewardTypes).map(([key,t])=>[key,t.label+' · '+t.value+' crédits']))}</select>`)}
    ${field('Lieu','<input name="place" value="Pikine Icotaf" required maxlength="80">')}
    <div class="fieldGrid">${field('Photo avant','<input type="file" name="before" accept="image/*" required>')}${field('Photo après','<input type="file" name="after" accept="image/*" required>')}</div>
    <button class="btn secondary" type="button" data-act="demo-pair">Utiliser les photos de démonstration</button><div id="demoPreview"></div>
    <p class="hint">Les deux photos seront visibles par le relais. Les crédits seront ajoutés à votre solde après sa validation.</p>
    <p class="formError" role="status"></p><button class="btn primary" type="submit">Soumettre au relais</button></form>`);
}

function setDemoEvidence() {
  const form=$('#rewardForm');
  if(!form)return;
  form.dataset.demo='true';
  for(const name of ['before','after']){form.elements[name].value='';form.elements[name].required=false;}
  $('#demoPreview').innerHTML=proofPair();
}

async function compactPhoto(file) {
  if(!file || !file.size)throw Error('Photo manquante');
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    const ratio=Math.min(1,640/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',0.72);
  } finally { URL.revokeObjectURL(url); }
}

function formError(form,message) {
  form.querySelector('.formError').textContent=message;
  form.querySelector('button[type=submit],button:not([type])').disabled=false;
}

function persistForm(updated,form) {
  try { localStorage.setItem(STORAGE,JSON.stringify(updated)); }
  catch { formError(form,'Enregistrement impossible dans ce navigateur. Vérifiez l’espace disponible et réessayez.');return false; }
  db=updated;
  return true;
}

async function submitReward(form) {
  if(db.role!=='citizen' || form.dataset.busy)return;
  const data=new FormData(form);
  const kind=data.get('kind'),place=data.get('place').trim();
  if(!Object.hasOwn(rewardTypes,kind)||!place)return;
  form.dataset.busy='true';
  form.querySelector('[type=submit]').disabled=true;
  try {
    const photos=await Promise.all(['before','after'].map((key,i)=>{
      const file=data.get(key);
      if(file?.size)return compactPhoto(file);
      if(form.dataset.demo==='true')return 'assets/caniveau-'+(i?'apres':'avant')+'.webp';
      throw Error('Photos requises');
    }));
    if(!form.isConnected || !dialog.open || db.role!=='citizen')return;
    const action={id:globalThis.crypto?.randomUUID?.() || 'action-'+Date.now()+'-'+Math.random().toString(36).slice(2),kind,place,owner:CITIZEN,photos,approved:false};
    if(!persistForm({...db,actions:[action,...db.actions]},form))return;
    dialog.close();render();toast('Action transmise au relais.');
  } catch { formError(form,'Joignez deux photos lisibles ou utilisez les photos de démonstration.'); }
  finally { delete form.dataset.busy; }
}

function inspectReward(id) {
  const a=db.actions.find(item=>item.id===id);
  if(!a || (db.role==='citizen' && a.owner!==CITIZEN))return;
  const type=rewardTypes[a.kind];
  const validate=db.role==='relay' && !a.approved;
  openBox(head(type.label,esc(a.owner)+' · '+esc(a.place),'award')+
    `<div class="dlgBody"><div class="detailTags">${pill(a.approved?'Validée par le relais':'En attente de validation',a.approved?'green':'amber')}<strong>${type.value} crédits fictifs</strong></div>
    <div class="photoPair">${a.photos.map((src,i)=>`<figure><img class="photo" src="${esc(src)}" alt="${i?'Après':'Avant'} l’action"><figcaption>${i?'Après':'Avant'} l’action</figcaption></figure>`).join('')}</div>
    ${validate?`<button class="btn primary" data-act="approve-reward" data-id="${esc(id)}">Valider et créditer ${type.value} crédits</button>`:''}<p class="formError" role="status"></p></div>`);
}

function approveReward(id) {
  const a=db.actions.find(item=>item.id===id);
  if(db.role!=='relay' || !a || a.approved || a.photos.length!==2)return;
  const type=rewardTypes[a.kind];
  const entry={actionId:id,owner:a.owner,who:a.owner,label:type.label,value:type.value};
  const updated={...db,actions:db.actions.map(item=>item===a?{...a,approved:true}:item),ledger:[entry,...db.ledger]};
  if(!persistForm(updated,dialog))return;
  dialog.close();render();toast(type.value+' crédits attribués à '+a.owner+'.');
}
