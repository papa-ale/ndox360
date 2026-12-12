const stageOwners = ['citizen','citizen','citizen','citizen','citizen','relay','town','relay'];
const stageRole = () => stageOwners[db.step];

function pageLabel(key) {
  if (key==='dossiers' && db.role==='citizen') return 'Mes signalements';
  return NAV[key];
}

function visibleRecords() {
  return db.role==='citizen' ? db.records.filter(r=>r.owner===CITIZEN) : db.records;
}

function switchProfile(role) {
  if (!Object.hasOwn(ROLES,role)) return;
  resetAssistant();
  db.role=role;
  selectedPin=null;
  if (dialog.open) dialog.close();
  save();
  go(page==='rewards'?'rewards':page==='assistant' && role==='citizen'?'assistant':'accueil');
}

function handoff() {
  const next=stageRole();
  const messages={
    citizen:'Awa peut déposer son observation et suivre le caniveau dans ses signalements.',
    relay:db.step===7?'Les photos avant et après sont disponibles. Le relais peut vérifier le résultat et clôturer le dossier.':'Le dossier d’Awa est prêt. Le relais peut maintenant confirmer l’obstruction sur place.',
    town:'Le relais a confirmé le signalement. La mairie peut maintenant choisir une équipe.'
  };
  openBox(head(steps[db.step],db.step?'Dossier IC-360 · Icotaf':'Scénario Icotaf','team')+
    `<div class="dlgBody"><p>${messages[next]}</p><button class="btn primary" data-handoff="${next}">Ouvrir l’espace ${ROLES[next].toLowerCase()}</button></div>`);
}

function queue(title,rows,empty) {
  return `<section class="card workQueue"><header class="panelHead"><div class="panelTitle"><h2>${title}</h2><span class="count">${rows.length}</span></div></header>${rows.map(r=>`<button class="queueItem" data-record="${esc(r.id)}"><span class="rowIcon ${MODULES[r.mod].color}">${icon(MODULES[r.mod].icon,17)}</span><span><strong>${esc(r.title)}</strong><small>${esc(r.id)} · ${esc(r.zone)}${isScored(r)?' · '+fmt(scoreOf(r.factors))+'/100':''}</small></span>${stateTag(r.status)}${icon('chevron',15)}</button>`).join('')||`<p class="queueEmpty">${empty}</p>`}</section>`;
}

function fieldDashboard() {
  if (db.role==='citizen') {
    const pending=db.actions.filter(a=>a.owner===CITIZEN&&!a.approved).length;
    return intro('Mon quartier','Awa Ndiaye · Pikine Icotaf',reportButton())+
      `<div class="profileGrid">${queue('Mes signalements',visibleRecords(),'Votre prochain signalement apparaîtra ici. Le scénario Icotaf permet de suivre celui d’Awa.')}${scenarioCard()}</div>`+
      rewardShortcut('Mes crédits NDOX',citizenBalance()+' crédits fictifs · '+pending+' action(s) en attente');
  }
  const waiting=db.records.filter(r=>r.guided ? stageRole()==='relay' : ['À vérifier','Preuve à valider'].includes(r.status));
  const pending=db.actions.filter(a=>!a.approved).length;
  return intro('Missions du relais','Fatou Sarr · Vérification des signalements et des preuves.')+
    `<div class="profileGrid">${queue('À vérifier sur le terrain',waiting,'Aucun dossier en attente de vérification.')}${scenarioCard()}</div>`+
    rewardShortcut('Actions citoyennes à vérifier',pending+' en attente de validation');
}

function rewardShortcut(title,summary) {
  return `<a class="card rewardShortcut" href="#rewards"><span class="rowIcon amber">${icon('award',20)}</span><span><strong>${title}</strong><small>${summary}</small></span>${icon('chevron',18)}</a>`;
}

function townQueue() {
  const rows=db.records.filter(r=>r.status==='Confirmé').sort((a,b)=>
    (isScored(b)?scoreOf(b.factors):0)-(isScored(a)?scoreOf(a.factors):0));
  return queue('Priorités à affecter',rows,'Aucun dossier confirmé en attente d’équipe.');
}

function recordControls(r) {
  if (r.guided) return '';
  let fields='', label='';
  if(db.role==='relay' && r.status==='À vérifier') label='Confirmer sur le terrain';
  if(db.role==='town' && r.status==='Confirmé') {
    label='Affecter cette équipe';
    fields=field('Équipe disponible','<select name="team"><option>Équipe assainissement Pikine</option><option>Brigade de quartier Icotaf</option><option>Équipe eau de proximité</option></select>');
  }
  if(db.role==='town' && r.status==='En intervention') {
    label='Transmettre la preuve au relais';
    fields=field('Photo après intervention','<input type="file" name="after" accept="image/*" required>');
  }
  const proof=r.afterPhoto?`<figure><img class="photo" src="${esc(r.afterPhoto)}" alt="Preuve après intervention"><figcaption>Après intervention</figcaption></figure>`:'';
  if(db.role==='relay' && r.status==='Preuve à valider' && r.afterPhoto) label='Valider la preuve et clôturer';
  if(!label)return proof;
  return proof+`<form id="recordAction" data-id="${esc(r.id)}" class="taskForm">${fields}<button class="btn primary">${label}</button><p class="formError" role="status"></p></form>`;
}

async function processRecord(form) {
  const r=db.records.find(item=>item.id===form.dataset.id);
  if(!r || r.guided)return;
  const input=new FormData(form);
  const changes={};
  if(db.role==='relay' && r.status==='À vérifier') Object.assign(changes,{status:'Confirmé',relay:'Fatou Sarr'});
  else if(db.role==='town' && r.status==='Confirmé') Object.assign(changes,{status:'En intervention',team:input.get('team')});
  else if(db.role==='relay' && r.status==='Preuve à valider' && r.afterPhoto) changes.status='Clôturé';
  else if(db.role==='town' && r.status==='En intervention') {
    form.querySelector('button').disabled=true;
    try { changes.afterPhoto=await compactPhoto(input.get('after')); }
    catch { return formError(form,'Cette photo est illisible. Choisissez une autre image.'); }
    if(!form.isConnected || !dialog.open || db.role!=='town')return;
    changes.status='Preuve à valider';
  } else return;
  const updated={...db,records:db.records.map(item=>item===r?{...r,...changes}:item)};
  if(!persistForm(updated,form))return;
  render();detail(r.id);toast('Dossier mis à jour.');
}
