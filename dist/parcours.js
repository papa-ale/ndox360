const CASE_ID='IC-360';
const caseRecord=()=>db.records.find(r=>r.id===CASE_ID);
function nearIcotaf(){return db.records.filter(r=>r.id!==CASE_ID&&r.mod==='clean'&&r.category==='Caniveau bouché'&&r.zone==='Pikine Icotaf'&&r.status!=='Clôturé'&&Math.hypot(r.x-52,r.y-55)<=12);}
function stageBody(s){
 const r=caseRecord();
 switch(s){
 case 0:return `<p>Awa Ndiaye, habitante de Pikine Icotaf, observe qu’un caniveau est obstrué et dépose un signalement.</p>${photo('caniveau-avant','Photo illustrative du caniveau obstrué')}<small class="caption">Photo illustrative générée pour la démonstration.</small>${field('Observation de l’habitante','<textarea name="desc" required maxlength="500" rows="2">Le caniveau est bouché près du passage piéton. L’eau ne s’écoule plus.</textarea>')}`;
 case 1:return `<p>Vérifiez la catégorie et le repère proposé pour l’observation d’Awa. La localisation est simulée.</p><dl><dt>Module</dt><dd>CleanWatch</dd><dt>Catégorie</dt><dd>Caniveau bouché</dd><dt>Repère du dossier</dt><dd>Passage piéton · Pikine Icotaf</dd></dl>`;
 case 2:{const near=nearIcotaf();return `<p>La maquette rapproche les dossiers ouverts de même catégorie situés au voisinage du repère d’Icotaf sur la carte illustrative.</p><div class="infoBox">${icon('layers')}<div><strong>${near.length} alerte(s) proche(s)</strong><p>${near.map(q=>esc(q.id+' · '+q.title)).join('<br>')||'Aucun autre dossier ouvert à proximité.'}</p></div></div><p class="hint">Les observations originales restent consultables après regroupement.</p>`;}
 case 3:return `<p>Les quatre valeurs fictives décrivent une obstruction importante et des épisodes répétés. La météo à 48 h et la topographie sont simulées.</p>${scorePanel(DEMO_FACTORS)}`;
 case 4:return `<p>Un habitant s’engage à suivre l’état du caniveau et à signaler toute évolution au relais de quartier.</p>${field('Habitant parrain · identité fictive','<input name="sponsor" required maxlength="60" value="Moussa Diop">')}<div class="infoBox">${icon('pin')}<div><strong>Caniveau d’Icotaf</strong><p>Dossier IC-360 · ${pill(level(scoreOf(r.factors)),'rust')}</p></div></div>`;
 case 5:return `<p>Le relais communautaire vérifie la présence de l’obstruction et confirme l’observation sur place dans le scénario.</p>${field('Relais communautaire','<input name="relay" required maxlength="60" value="Fatou Sarr">')}<label class="check"><input name="confirm" type="checkbox" required>Je confirme l’obstruction du caniveau dans la simulation.</label>`;
 case 6:return `<p>Choisissez l’équipe chargée de dégager le caniveau. L’affectation sera enregistrée dans le dossier.</p>${field('Équipe de démonstration','<select name="team"><option>Brigade de quartier Icotaf</option><option>Équipe assainissement Pikine</option></select>')}<p class="hint">Aucune demande d’intervention n’est envoyée à un service réel.</p>`;
 case 7:return `<p>L’équipe « ${esc(r.team)} » a transmis ses photos de démonstration. Comparez l’état du caniveau avant et après l’intervention.</p>${proofPair()}<label class="check"><input required type="checkbox" name="proof">Le relais valide la preuve et confirme le dégagement du caniveau.</label>`;
 default:return '';
 }
}
function scenario(){
 let s=db.step;
 if(s<8 && db.role!==stageRole())return handoff();
 if(s===8){
  const r=caseRecord();
  openBox(head('Dossier Icotaf clôturé','Parcours citoyen · 8 étapes sur 8','check')+`<div class="dlgBody"><div class="infoBox"><span class="rowIcon green">${icon('check')}</span><div><strong>Intervention validée</strong><p>${esc(r.relay)} a validé la preuve de l’équipe « ${esc(r.team)} ».</p></div></div>${proofPair()}<dl><dt>Priorité initiale</dt><dd>${fmt(scoreOf(r.factors))} / 100</dd><dt>Parrain du caniveau</dt><dd>${esc(r.sponsor)}</dd><dt>Action vérifiée du relais</dt><dd>+15 crédits non monétaires</dd></dl><div class="actionRow">${b('replay','Rejouer le scénario','','btn secondary')}${b('ledger','Voir les crédits','award','btn primary')}</div></div>`);return;
 }
 const ctas=['Déposer le signalement','Confirmer la localisation','Regrouper les alertes','Enregistrer le score','Parrainer le caniveau','Confirmer le signalement','Affecter cette équipe','Valider et clôturer'];
 openBox(head('Scénario Icotaf','Démonstration guidée · Pikine','play')+`<form class="dlgBody" id="stageForm" data-step="${s}"><div class="stepCaption"><strong>${ROLES[db.role]} · Étape ${s+1} sur 8</strong><span>Dossier IC-360</span></div><div class="segments light">${steps.map((_,i)=>`<i class="${i<=s?'done':''}"></i>`).join('')}</div><h3>${steps[s]}</h3>${stageBody(s)}<button class="btn primary full">${ctas[s]}</button></form>`);
}
function advance(form){
 const d=new FormData(form),s=Number(form.dataset.step);
 if(db.step!==s || db.role!==stageRole())return scenario();
 const r=caseRecord();
 if(s===0){db.records.unshift({id:CASE_ID,title:'Caniveau bouché à Icotaf',owner:CITIZEN,guided:true,mod:'clean',category:'À catégoriser',zone:'À localiser',x:null,y:null,status:'À vérifier',date:nextDate(),desc:d.get('desc').trim(),factors:null});}
 if(s===1)Object.assign(r,{zone:'Pikine Icotaf',category:'Caniveau bouché',x:52,y:55});
 if(s===2)r.related=nearIcotaf().map(q=>q.id);
 if(s===3)r.factors=[...DEMO_FACTORS];
 if(s===4)r.sponsor=d.get('sponsor').trim();
 if(s===5)Object.assign(r,{relay:d.get('relay').trim(),status:'Confirmé'});
 if(s===6)Object.assign(r,{team:d.get('team'),status:'En intervention'});
 if(s===7){Object.assign(r,{status:'Clôturé',proof:true});db.ledger.unshift({caseId:CASE_ID,label:'Vérification et validation du caniveau IC-360',who:r.relay,value:15});}
 db.step++;refresh();scenario();
}
function replay(){openBox(head('Rejouer le scénario','Dossier IC-360','play')+`<div class="dlgBody"><p>Le parcours reprendra à la première étape. Le dossier Icotaf et ses 15 crédits seront réinitialisés. Vos autres signalements et offres d’eau seront conservés.</p><div class="actionRow">${b('scenario','Annuler','','btn secondary')}${b('restart','Recommencer','','btn primary')}</div></div>`);}
function updateTable(){const host=$('#tableContent');if(host)host.innerHTML=table(filtered(visibleRecords().filter(r=>page==='dossiers'||r.mod===page)));}
function clampPan(vp){const bx=vp.clientWidth*(zoom-1)/2,by=vp.clientHeight*(zoom-1)/2;pan.x=Math.max(-bx,Math.min(bx,pan.x));pan.y=Math.max(-by,Math.min(by,pan.y));}
let drag=null;
document.addEventListener('pointerdown',e=>{const vp=e.target.closest('.mapViewport');if(!vp||zoom===1||e.target.closest('button,.mapBubble'))return;drag={vp,x:e.clientX,y:e.clientY,px:pan.x,py:pan.y};vp.setPointerCapture(e.pointerId);});
document.addEventListener('pointermove',e=>{if(!drag)return;pan={x:drag.px+e.clientX-drag.x,y:drag.py+e.clientY-drag.y};clampPan(drag.vp);document.querySelectorAll('.mapSurface').forEach(el=>el.style.transform=`translate(${pan.x}px,${pan.y}px) scale(${zoom})`);});
document.addEventListener('pointerup',()=>drag=null);document.addEventListener('pointercancel',()=>drag=null);
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');if(a&&!a.classList.contains('skip')){tableFilter='all';zoneFilter='all';searchText='';if(a.hash===location.hash){closeMenu();render();}return;}
 const t=e.target.closest('button');if(!t)return;
 if(t.dataset.record)return detail(t.dataset.record);
 if(t.dataset.handoff){switchProfile(t.dataset.handoff);return;}
 if(t.dataset.reward)return inspectReward(t.dataset.reward);
 if(t.dataset.pin){selectedPin=selectedPin===t.dataset.pin?null:t.dataset.pin;drawMaps();return;}
 if(t.dataset.layer){layer=layer===t.dataset.layer?'all':t.dataset.layer;selectedPin=null;document.querySelectorAll('[data-layer]').forEach(btn=>{btn.setAttribute('aria-pressed',String(btn.dataset.layer===layer));btn.classList.toggle('muted',layer!=='all'&&btn.dataset.layer!==layer);});drawMaps();return;}
 switch(t.dataset.act){
 case 'menu':document.body.classList.add('menu-open');$('#scrim').hidden=false;$('#sidebar a').focus();break;
 case 'close':dialog.close();break;
 case 'new':if(db.role==='citizen')report();break;
 case 'reward-new':if(db.role==='citizen')rewardForm();break;
 case 'demo-pair':setDemoEvidence();break;
 case 'approve-reward':approveReward(t.dataset.id);break;case 'sim':sim();break;case 'offer':offer();break;
 case 'scenario':scenario();break;case 'replay':replay();break;
 case 'restart':db.records=db.records.filter(r=>r.id!==CASE_ID);db.ledger=db.ledger.filter(l=>l.caseId!==CASE_ID);db.step=0;refresh();scenario();break;
 case 'ledger':dialog.close();go('rewards');break;
 case 'dossiers':case 'rewards':go(t.dataset.act);break;case 'high':go('dossiers','high');break;case 'doing':go('dossiers','En intervention');break;
 case 'expand':openBox(mapCard(true),true);drawMaps();break;
 case 'unpin':selectedPin=null;drawMaps();break;
 case 'center':zoom=1;pan={x:0,y:0};selectedPin=null;drawMaps();break;
 case 'zoomIn':case 'zoomOut':zoom=Math.max(1,Math.min(2.5,zoom+(t.dataset.act==='zoomIn'?.5:-.5)));clampPan(t.closest('.mapViewport'));drawMaps();break;
 }
});
document.addEventListener('change',e=>{
 if(e.target.closest('#rewardForm') && e.target.type==='file'){
  const f=e.target.form;delete f.dataset.demo;
  for(const key of ['before','after'])f.elements[key].required=true;
  $('#demoPreview').replaceChildren();
 }
 if(e.target.id==='roleSelect')switchProfile(e.target.value);
 if(e.target.id==='reportMod')$('#reportCat').innerHTML=options(CATS[e.target.value].map(x=>[x,x]));
 if(e.target.id==='filter'){tableFilter=e.target.value;updateTable();}
 if(e.target.id==='zoneFilter'){zoneFilter=e.target.value;updateTable();}
});
document.addEventListener('input',e=>{
 if(e.target.id==='search'){searchText=e.target.value;updateTable();}
 if(e.target.classList.contains('slider')){const vals=[...dialog.querySelectorAll('.slider')].map((el,i)=>{document.getElementById('val'+i).value=el.value;return Number(el.value);});$('#scoreOutput').innerHTML=scorePanel(vals);}
 if(e.target.setCustomValidity)e.target.setCustomValidity('');
});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target;
 for(const el of f.querySelectorAll('input[required]:not([type]),textarea[required]')){if(!el.value.trim()){el.setCustomValidity('Veuillez renseigner ce champ.');el.reportValidity();return;}}
 if(f.id==='rewardForm')return submitReward(f);
 if(f.id==='recordAction')return processRecord(f);
 if(f.id==='stageForm')return advance(f);
 const d=new FormData(f);
 if(f.id==='reportForm' && db.role==='citizen'){
  const m=d.get('mod'),zone=d.get('zone'),centre=CENTRES[ZONES.indexOf(zone)],n=db.records.filter(r=>r.id.startsWith('SIG-')).length+1;
  const rec={id:'SIG-'+String(n).padStart(3,'0'),owner:CITIZEN,title:d.get('title').trim(),category:d.get('category'),mod:m,zone,x:centre[0]+(n%3)*1.5,y:centre[1]+(n%4)*1.2,date:nextDate(),status:'À vérifier',desc:d.get('desc').trim(),factors:null};
  db.records.unshift(rec);tableFilter='all';zoneFilter='all';searchText='';refresh();detail(rec.id);toast('Signalement enregistré · '+rec.id);
 }else if(f.id==='offerForm'){db.offers.unshift({who:d.get('who').trim(),zone:d.get('zone'),volume:Number(d.get('volume'))});refresh();dialog.close();toast('Offre d’eau enregistrée dans la simulation.');}
});
$('#scrim').addEventListener('click',closeMenu);
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
window.addEventListener('hashchange',route);route();

