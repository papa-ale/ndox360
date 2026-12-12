const MODULES = {
  clean: {name:'CleanWatch',icon:'clean',color:'green',desc:'Suivez les déchets et les problèmes d’assainissement signalés dans les quartiers.'},
  flood: {name:'FloodWatch',icon:'waves',color:'blue',desc:'Identifiez les situations à examiner grâce au score de priorité explicable.'},
  aqua: {name:'AquaWatch',icon:'drop',color:'cyan',desc:'Suivez les pannes, les points d’accès à l’eau et les actions de solidarité hydrique.'},
  rewards: {name:'NDOX Rewards',icon:'award',color:'amber',desc:'Retrouvez les crédits non monétaires accordés pour des actions citoyennes vérifiées.'}
};
const ZONES = ['Pikine Icotaf','Pikine Est','Pikine Ouest','Pikine Nord','Guinaw Rails','Dalifort','Thiaroye'];
const CENTRES = [[52,55],[80,41],[26,58],[48,23],[19,22],[16,78],[83,80]];
const CATS = {clean:['Caniveau bouché','Dépôt de déchets','Eaux usées'],flood:['Eau stagnante','Chaussée inondée','Point bas exposé'],aqua:['Panne de borne-fontaine','Coupure d’eau','Accès à l’eau difficile']};
const FACTORS = [['G','Gravité',.35],['R','Récurrence',.25],['M','Météo à 48 h',.25],['T','Vulnérabilité topographique',.15]];
const DEMO_FACTORS = [90,80,75,60];
const scoreOf = v => Math.round(v.reduce((s,n,i)=>s+n*[35,25,25,15][i],0))/100;
const level = s => s<40?'Veille':s<70?'Programmation':'Priorité élevée';
const fmt = n => n.toLocaleString('fr-FR',{maximumFractionDigits:2});
const isScored = r => Array.isArray(r.factors);
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function initialData(){
  const rows = [
    ['clean',0,0],['flood',1,1],['aqua',0,2],['clean',1,3],['flood',0,4],['aqua',1,5],
    ['clean',0,0],['flood',2,3],['clean',2,2],['aqua',2,0],['flood',1,6],['clean',1,4],
    ['clean',2,3],['aqua',0,6],['flood',0,1],['clean',0,2],['aqua',1,3],['clean',1,5],
    ['flood',2,0],['aqua',2,1],['clean',1,6],['aqua',0,4],['flood',1,5],['clean',2,3]
  ];
  const records=rows.map(([mod,cat,z],i)=>{
    const slot = Math.floor(i/6);
    const point=CENTRES[z];
    return {id:'PK-'+String(248-i),title:CATS[mod][cat],category:CATS[mod][cat],mod,zone:ZONES[z],
      x:point[0]+[-4,3,-2,5][slot],y:point[1]+[-6,4,8,-3][slot],
      date:new Date(Date.UTC(2026,11,11,9,42)-i*178*60000).toISOString(),
      status:i<2?'À vérifier':i===2?'En intervention':i>6&&i%6===0?'Clôturé':i%4===0?'En intervention':'Confirmé',
      desc:['La situation a été observée près d’un passage fréquenté du quartier.','Les habitants demandent une vérification sur place.','Le relais de quartier a enregistré une demande de suivi.'][i%3],
      factors:mod==='flood'||(mod==='clean'&&cat===0)?(i%3===0?[85,80,75,65]:i%3===1?[80,65,70,75]:[50,60,55,40]):null};
  });
  return {records,step:0,ledger:[{label:'Vérification de terrain',who:'Relais Icotaf',value:40},{label:'Nettoyage collectif validé',who:'Collectif Pikine Nord',value:50},{label:'Distribution d’eau confirmée',who:'Relais Pikine Est',value:30}],offers:[]};
}
const STORAGE='ndox360-pikine-demo-v1';
function readData(){try{const d=JSON.parse(localStorage.getItem(STORAGE));if(d&&Array.isArray(d.records)&&Array.isArray(d.ledger)&&Array.isArray(d.offers)&&Number.isInteger(d.step)&&d.step>=0&&d.step<=8)return d;}catch{}return initialData();}
let db=readData();
const ROLES = {citizen:'Citoyen', relay:'Relais de quartier', town:'Mairie'};
const CITIZEN = 'Awa Ndiaye';
if (!Object.hasOwn(ROLES,db.role)) db.role='citizen';
if (!Array.isArray(db.actions)) db.actions=[];
for (const record of db.records) {
  if (!record.owner && (record.guided || record.id.startsWith('SIG-'))) record.owner=CITIZEN;
}
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(db));}catch{toast('Enregistrement local indisponible. La session reste active.');}}
function nextDate(){return new Date(Math.max(Date.UTC(2026,11,11,10),...db.records.map(r=>Date.parse(r.date)))+60000).toISOString();}
function frDate(value){return new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Dakar'}).format(new Date(value));}

function addCitizenReport(mod,category,zone,title,desc){
  const centre=CENTRES[ZONES.indexOf(zone)];
  const n=db.records.reduce((max,r)=>Math.max(max,Number(/^SIG-(\d+)$/.exec(r.id)?.[1]||0)),0)+1;
  const record={id:'SIG-'+String(n).padStart(3,'0'),owner:CITIZEN,title,category,mod,zone,
    x:centre[0]+(n%3)*1.5,y:centre[1]+(n%4)*1.2,date:nextDate(),status:'À vérifier',desc,factors:null};
  db.records.unshift(record);
  return record;
}

