const assistantTopics = [
  {id:'drain', mod:'clean', category:0, wo:'Yoonu ndox mi dafa fatt', fr:'Caniveau bouché', image:'caniveau-avant', examples:[
    'caniveau bouché', 'caniveau bi dafa fatt', 'caniveau bi dafa fees ak mbalit', 'égout obstrué', 'yoonu ndox mi dafa fatt']},
  {id:'flood', mod:'flood', category:1, wo:'Mbedd mi dafa fees ak ndox', fr:'Rue inondée', image:'rue-inondee', examples:[
    'mbedd mi dafa fees ak ndox', 'mbedd mi dafa tàbbi ci ndox', 'rue inondée', 'inondation dans mon quartier', 'la route est sous les eaux', 'ndox mi dafa taa ci mbedd mi']},
  {id:'water', mod:'aqua', category:1, wo:'Ndox mi dafa dagg', fr:'Coupure d’eau', image:'borne-fontaine', examples:[
    'ndox mi dafa dagg', 'ndox amul', 'robine bi amul ndox', 'coupure eau', 'plus d’eau au robinet', 'pas d’eau potable']},
  {id:'waste', mod:'clean', category:1, wo:'Mbalit mi dafa bari', fr:'Dépôt de déchets', examples:[
    'mbalit mi dafa bari', 'tas ordures', 'dépôt de déchets', 'des poubelles débordent', 'mbalit ci mbedd mi']},
  {id:'track',wo:'Sama yégle yi',fr:'Suivre mes signalements',examples:[
    'sama yégle yi', 'suivre mon signalement', 'mes signalements', 'où en est mon dossier', 'statut dossier']}
];

function assistantWords(value){
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9ñŋ]+/gu)||[];
}

// Nearest-example intent classification, with inverse document frequency to
// give distinctive words more weight than words shared by several topics.
const intentSamples=assistantTopics.flatMap(topic=>topic.examples.map(example=>({topic,words:new Set(assistantWords(example))})));
const wordWeight=new Map();
for(const {words} of intentSamples) for(const w of words) wordWeight.set(w,(wordWeight.get(w)||0)+1);
for(const [w,count] of wordWeight) wordWeight.set(w,Math.log((intentSamples.length+1)/(count+1))**2);
function matchAssistantTopic(input){
  const words=new Set(assistantWords(input));
  const weight=set=>[...set].reduce((sum,w)=>sum+(wordWeight.get(w)||0),0);
  const scores=new Map();
  for(const sample of intentSamples){
    const common=[...sample.words].filter(w=>words.has(w));
    if(!common.some(w=>!['ndox','mi','bi','dafa','ci','ak','mon','des','dans','eau','la','de','sama','est','ma','au','les','le','mes','une','d','yoonu','am','yi'].includes(w)))continue;
    const score=weight(common)/Math.sqrt(weight(words)*weight(sample.words));
    scores.set(sample.topic,Math.max(scores.get(sample.topic)||0,score));
  }
  const [first,second]=[...scores].sort((a,b)=>b[1]-a[1]);
  return first && first[1]>=0.38 && first[1]-(second?.[1]||0)>=0.08 ? first[0]:null;
}

let turns=[], pendingReport=null, activeRecognition=null, voiceLanguage='wo-SN', assistantDraft='';
try {if(localStorage.getItem('samagox-language')==='fr')voiceLanguage='fr-SN';} catch {}
const localText=(wo,fr)=>voiceLanguage==='wo-SN'?wo:fr;
function stopAssistantVoice(){
  if(activeRecognition){const recognition=activeRecognition;activeRecognition=null;recognition.abort();}
  window.speechSynthesis?.cancel();
}
function resetAssistant(){stopAssistantVoice();turns=[];pendingReport=null;assistantDraft='';}
function topicButton(topic){
  return `<button class="as-topic" data-topic="${topic.id}"><img src="assets/${topic.image}.webp" alt=""><span><strong>${localText(topic.wo,topic.fr)}</strong></span>${icon('chevron',16)}</button>`;
}
function asReply(wo,fr,controls=''){turns.push({wo,fr,controls});}
function turnMarkup(turn,i){
  if(turn.user)return `<div class="as-user"><span class="sr">${localText("Yow","Vous")} · </span>${esc(turn.user)}</div>`;
  return `<div class="as-answer"><strong>${esc(localText(turn.wo,turn.fr))}</strong><div class="as-choices">${i===turns.length-1?(typeof turn.controls==='function'?turn.controls():turn.controls):''}${wolofVoice()?'<button data-read="'+i+'">'+icon('audio',16)+' '+localText('Déglu','Écouter')+'</button>':''}</div></div>`;
}
function wolofVoice(){return window.speechSynthesis?.getVoices().find(v=>v.lang.split(/[-_]/)[0]===voiceLanguage.slice(0,2));}
function assistantView(){
  const lang=voiceLanguage.slice(0,2);
  return `<div class="assistant" lang="${lang}">
    <header class="as-hero">
    <select id="as-language" aria-label="${localText('Làkku xët wi','Langue d’affichage')}">${options([['wo-SN','Wolof'],['fr-SN','Français']],voiceLanguage)}</select>
    <div class="as-welcome"><h1>${localText('Dalal ak jàmm !','Bienvenue sur SamaGox !')}</h1>
    <p>${localText('Bësal mikro bi, wax ma li xew ci sa gox.','Appuyez sur le micro et racontez-moi ce qui se passe dans votre quartier.')}</p></div>
    <button class="as-talk" data-voice aria-pressed="false">${icon('mic',54)}<span>${localText('Waxal','Parler')}</span></button>
    <p id="as-status" role="status"></p></header>
    <section class="as-panel" aria-label="SamaGox">
    ${turns.length?`<div class="as-log" role="log" aria-label="${localText('Waxtaan','Conversation')}">${turns.map(turnMarkup).join('')}</div>`:''}
    <form id="assistantForm"><div class="as-entry"><input id="as-message" aria-label="${localText('Sa bataaxal','Votre message')}" placeholder="${localText('Bindal fii…','Écrire un message…')}" maxlength="500" autocomplete="off" value="${esc(assistantDraft)}" enterkeyhint="send"><button class="as-send" aria-label="${localText('Yónnee','Envoyer')}">${icon('send',20)}</button></div></form>
    ${turns.length?`<button class="as-restart" data-fresh>${localText('Doorati','Recommencer')}</button>`:''}</section>
    <section class="as-examples"><h2>${localText('Tànnal benn mbir','Choisir une situation')}</h2><div class="as-grid">${assistantTopics.filter(t=>t.image).map(topicButton).join('')}</div></section>
    <p class="as-note">${icon('flask',15)} ${localText('Nattukaay · Fii ci sa aparey lañuy denc sa yégle yi.','Démo · Vos signalements restent sur cet appareil.')}</p></div>`;
}
function updateConversation(){
  stopAssistantVoice();
  $('#main .assistant').outerHTML=assistantView();
  const latest=$('.as-log > :last-child');
  if(latest){latest.tabIndex=-1;latest.focus();}
}
function reportSummary(){
  const {topic,zone}=pendingReport;
  asReply(topic.wo+' · '+zone+'. Ndax nu denc ko ?',topic.fr+' · '+zone+'. Enregistrer ce signalement sur cet appareil ?',
    ()=>`<button class="as-positive" data-confirm>${localText('Denc ko','Confirmer')}</button><button data-zone-change>${localText('Soppi gox bi','Changer de quartier')}</button><button data-fresh>${localText('Bàyyi','Annuler')}</button>`);
}
function askZone(){
  pendingReport.zone=null;
  asReply('Ci ban gox la ?', 'Dans quel quartier avez-vous observé ce problème ?',
    ZONES.map(zone=>`<button data-zone="${esc(zone)}">${esc(zone)}</button>`).join(''));
}
function findZone(input){
  const words=' '+assistantWords(input).join(' ')+' ';
  return ZONES.find(z=>[z,z.replace(/^Pikine /,'')].some(name=>words.includes(' '+assistantWords(name).join(' ')+' ')));
}
function answerAssistant(input,selected){
  const topic=selected||matchAssistantTopic(input);
  turns.push({user:input});
  if(topic?.id==='track'){
    pendingReport=null;
    asReply('Man nga xool sa yégle yi fii.', 'Ouvrez la liste pour consulter les dossiers et leur statut.',
      ()=>'<a href="#dossiers">'+localText('Xool yégle yi','Voir les signalements')+' '+icon('chevron',15)+'</a>');
  }else if(topic){
    if(db.role!=='citizen'){
      pendingReport=null;
      asReply(topic.wo, 'Consultez les dossiers correspondants dans '+MODULES[topic.mod].name+'.',()=>`<a href="#${topic.mod}">${localText("Ubbi","Ouvrir")} ${MODULES[topic.mod].name}</a>`);
    }else{
      pendingReport={topic,description:input,zone:findZone(input)};
      if(pendingReport.zone)reportSummary();else askZone();
    }
  }else if(pendingReport){
    const zone=findZone(input);
    if(zone){pendingReport.zone=zone;reportSummary();}
    else if(pendingReport.zone)reportSummary();else askZone();
  }else{
    asReply('Man naa la dimbali ci ndox, mbënn ak mbalit.','Je peux vous aider pour une coupure d’eau, une rue inondée ou des déchets. Touchez une image ou précisez le problème.');
  }
  assistantDraft='';updateConversation();
}
function toggleDictation(){
  if(activeRecognition){activeRecognition.stop();return;}
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  const status=$('#as-status'),button=$('[data-voice]');
  if(!Recognition){status.textContent=localText('Mikro bi doxul fii. Bindal wala tànn nataal.','Micro indisponible. Écrivez ou choisissez une image.');return;}
  const recognition=new Recognition();
  activeRecognition=recognition;
  recognition.lang=voiceLanguage;
  recognition.interimResults=false;
  const restore=()=>{if(activeRecognition!==recognition)return;activeRecognition=null;button.setAttribute('aria-pressed','false');button.querySelector('span').textContent=localText('Waxal','Parler');};
  recognition.onresult=e=>{
    if(recognition!==activeRecognition)return;
    const message=$('#as-message');
    message.value=(message.value+' '+e.results[e.resultIndex][0].transcript).trim().slice(0,500);
    assistantDraft=message.value;status.textContent=localText('Jàngal sa bataaxal, ba noppi yónnee ko.','Relisez votre message, puis appuyez sur Envoyer pour l’envoyer.');message.focus();
  };
  recognition.onerror=e=>{
    if(activeRecognition!==recognition)return;
    status.textContent=e.error==='not-allowed'?localText('Kenn mayul mikro bi. Bindal wala tànn nataal.','Accès au micro refusé. Vous pouvez toucher une image ou écrire.'):
      e.error==='no-speech'?localText('Dégguma dara. Jéemaatal wala tànn nataal.','Aucune parole détectée. Réessayez ou touchez une image.'):localText('Mikro bi doxul ci làkk wii. Bindal wala tànn nataal.','La dictée ne fonctionne pas dans cette langue sur cet appareil. Touchez une image ou écrivez.');
    restore();
  };
  recognition.onend=()=>{if(activeRecognition!==recognition)return;restore();if(status.dataset.listening===status.textContent)status.textContent=localText('Jeex na. Jéemaatal wala bind.','Dictée terminée. Vous pouvez réessayer ou écrire.');};
  try{
    button.setAttribute('aria-pressed','true');button.querySelector('span').textContent=localText('Taxawal','Arrêter');
    status.textContent=status.dataset.listening=localText('Waxal léegi.','Parlez maintenant. Appuyez sur Arrêter quand vous avez terminé.');
    recognition.start();
  }catch{restore();status.textContent=localText('Mikro bi doxul. Bindal wala tànn nataal.','Micro indisponible. Touchez une image ou écrivez.');}
}
document.addEventListener('input',e=>{if(e.target.id==='as-message')assistantDraft=e.target.value;});
document.addEventListener('change',e=>{if(e.target.id==='as-language'){stopAssistantVoice();voiceLanguage=e.target.value;try{localStorage.setItem('samagox-language',voiceLanguage.slice(0,2));}catch{}render();$('#as-language').focus();}});
document.addEventListener('submit',e=>{
  if(e.target.id!=='assistantForm')return;
  e.preventDefault();const input=$('#as-message'),message=input.value.trim();
  if(message)answerAssistant(message);
  else {$('#as-status').textContent=localText('Bindal wala tànn nataal.','Écrivez un message ou choisissez une image.');input.focus();}
});
document.addEventListener('click',e=>{
  const t=e.target.closest('.assistant button');if(!t)return;
  if(t.dataset.topic){const topic=assistantTopics.find(v=>v.id===t.dataset.topic);answerAssistant(localText(topic.wo,topic.fr),topic);}
  if(t.hasAttribute('data-fresh')){resetAssistant();updateConversation();$('#as-message').focus();}
  if(t.hasAttribute('data-voice'))toggleDictation();
  if(t.dataset.read!==undefined && wolofVoice()){
    const speech=new SpeechSynthesisUtterance(localText(turns[Number(t.dataset.read)].wo,turns[Number(t.dataset.read)].fr));
    speech.voice=wolofVoice();speech.lang=speech.voice.lang;window.speechSynthesis.cancel();window.speechSynthesis.speak(speech);
  }
  if(t.dataset.zone && pendingReport)answerAssistant(t.dataset.zone);
  if(t.hasAttribute('data-zone-change') && pendingReport){askZone();updateConversation();}
  if(t.hasAttribute('data-confirm') && db.role==='citizen' && pendingReport?.zone){
    const {topic,zone,description}=pendingReport;
    const record=addCitizenReport(topic.mod,CATS[topic.mod][topic.category],zone,topic.fr,description);
    pendingReport=null;save();
    asReply('Denc nañu sa yégle '+record.id+' · '+zone+'.', 'Signalement '+record.id+' enregistré dans la démo · '+zone+'.',
      ()=>`<button data-record="${esc(record.id)}">${localText("Xool sama yégle","Voir mon signalement")} ${icon('chevron',15)}</button>`);
    updateConversation();
  }
});
