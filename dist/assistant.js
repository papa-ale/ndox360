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
function stopAssistantVoice(){
  if(activeRecognition){const recognition=activeRecognition;activeRecognition=null;recognition.abort();}
  window.speechSynthesis?.cancel();
}
function resetAssistant(){stopAssistantVoice();turns=[];pendingReport=null;assistantDraft='';}
function topicButton(topic){
  return `<button class="as-topic" data-topic="${topic.id}"><img src="assets/${topic.image}.webp" alt=""><span><strong lang="wo">${topic.wo}</strong><small>${topic.fr}</small></span>${icon('chevron',16)}</button>`;
}
function asReply(wo,fr,controls=''){turns.push({wo,fr,controls});}
function turnMarkup(turn,i){
  if(turn.user)return `<div class="as-user"><span class="sr">Vous · </span>${esc(turn.user)}</div>`;
  return `<div class="as-answer"><strong lang="wo">${esc(turn.wo)}</strong><p>${esc(turn.fr)}</p><div class="as-choices">${i===turns.length-1?turn.controls:''}${wolofVoice()?'<button data-read="'+i+'">'+icon('audio',16)+' Écouter en wolof</button>':''}</div></div>`;
}
function wolofVoice(){return window.speechSynthesis?.getVoices().find(v=>/^wo(?:[-_]|$)/i.test(v.lang));}
function voiceControls(){
  return `<button class="as-mic" type="button" data-voice aria-pressed="false">${icon('mic',19)} <span><b lang="wo">Waxal</b> · Parler</span></button><select id="as-language" aria-label="Langue de dictée">${options([['wo-SN','Wolof'],['fr-SN','Français']],voiceLanguage)}</select>`;
}
function assistantView(){
  const talking=turns.length>0;
  const canDictate=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
  return `<div class="assistant">
    <header class="as-hero ${talking?'as-small':''}"><div class="as-heading"><span class="as-identity">${icon('chat',19)} SamaGox <span> / </span> Assistant wolof</span>
    <h1 lang="wo">${talking?'Sunu waxtaan':'Dalal ak jàmm !'}</h1>
    <p>${talking?'Notre conversation': '<span lang="wo">Wax ma li xew ci sa gox.</span><br>Racontez-moi ce qui se passe dans votre quartier.'}</p>
    ${!talking&&canDictate?'<div class="as-voice-start">'+voiceControls()+'</div>':''}</div>
    <div class="as-art" aria-hidden="true"><div class="as-disc">${icon('chat',72)}</div></div></header>
    <section class="as-panel" aria-label="Conversation avec SamaGox">
    ${talking?`<div class="as-log" role="log" aria-label="Messages">${turns.map(turnMarkup).join('')}</div>`:''}
    <form id="assistantForm"><label for="as-message"><span lang="wo">Sa bataaxal</span> <span class="as-gloss">/ Votre message</span></label>
    <div class="as-entry"><input id="as-message" type="text" maxlength="500" autocomplete="off" value="${esc(assistantDraft)}" placeholder="Ex. Ndox mi dafa dagg" enterkeyhint="send"><button class="as-send" type="submit"><span lang="wo">Yónnee</span>${icon('send',18)}<span class="sr"> · Envoyer</span></button></div>
    </form><div class="as-tools">${canDictate?(talking?voiceControls():''):'<small>Dictée indisponible sur ce navigateur.</small>'}
    ${talking?'<button class="as-restart" data-fresh>Recommencer</button>':''}</div><p id="as-status" role="status"></p></section>
    <section class="as-examples"><h2 lang="wo">Tànnal benn mbir</h2><p>Choisissez une situation pour commencer.</p>
    <div class="as-grid">${assistantTopics.filter(t=>t.image).map(topicButton).join('')}</div></section>
    <p class="as-note">${icon('flask',15)} Démonstration · Les signalements sont enregistrés sur cet appareil.</p></div>`;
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
    '<button class="as-positive" data-confirm><span lang="wo">Waaw, denc ko</span> · Confirmer</button><button data-zone-change>Changer de quartier</button><button data-fresh>Annuler</button>');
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
      '<a href="#dossiers">Voir les signalements '+icon('chevron',15)+'</a>');
  }else if(topic){
    if(db.role!=='citizen'){
      pendingReport=null;
      asReply(topic.wo, 'Consultez les dossiers correspondants dans '+MODULES[topic.mod].name+'.',`<a href="#${topic.mod}">Ouvrir ${MODULES[topic.mod].name}</a>`);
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
  const recognition=new Recognition();
  activeRecognition=recognition;
  recognition.lang=voiceLanguage;
  recognition.interimResults=false;
  const restore=()=>{if(activeRecognition!==recognition)return;activeRecognition=null;button.setAttribute('aria-pressed','false');button.querySelector('span').innerHTML='<b lang="wo">Waxal</b> · Parler';};
  recognition.onresult=e=>{
    if(recognition!==activeRecognition)return;
    const message=$('#as-message');
    message.value=(message.value+' '+e.results[e.resultIndex][0].transcript).trim().slice(0,500);
    assistantDraft=message.value;status.textContent='Relisez votre message, puis appuyez sur Yónnee pour l’envoyer.';message.focus();
  };
  recognition.onerror=e=>{
    if(activeRecognition!==recognition)return;
    status.textContent=e.error==='not-allowed'?'Accès au micro refusé. Vous pouvez toucher une image ou écrire.':
      e.error==='no-speech'?'Aucune parole détectée. Réessayez ou touchez une image.':'La dictée ne fonctionne pas dans cette langue sur cet appareil. Touchez une image ou écrivez.';
    restore();
  };
  recognition.onend=()=>{if(activeRecognition!==recognition)return;restore();if(status.dataset.listening===status.textContent)status.textContent='Dictée terminée. Vous pouvez réessayer ou écrire.';};
  try{
    button.setAttribute('aria-pressed','true');button.querySelector('span').textContent='Arrêter';
    status.textContent=status.dataset.listening='Parlez maintenant. Appuyez sur Arrêter quand vous avez terminé.';
    recognition.start();
  }catch{restore();status.textContent='Micro indisponible. Touchez une image ou écrivez.';}
}
document.addEventListener('input',e=>{if(e.target.id==='as-message')assistantDraft=e.target.value;});
document.addEventListener('change',e=>{if(e.target.id==='as-language'){activeRecognition?.stop();voiceLanguage=e.target.value;}});
document.addEventListener('submit',e=>{
  if(e.target.id!=='assistantForm')return;
  e.preventDefault();const input=$('#as-message'),message=input.value.trim();
  if(message)answerAssistant(message);
  else {$('#as-status').textContent='Écrivez un message ou choisissez une image.';input.focus();}
});
document.addEventListener('click',e=>{
  const t=e.target.closest('.assistant button');if(!t)return;
  if(t.dataset.topic){const topic=assistantTopics.find(v=>v.id===t.dataset.topic);answerAssistant(topic.wo,topic);}
  if(t.hasAttribute('data-fresh')){resetAssistant();updateConversation();$('#as-message').focus();}
  if(t.hasAttribute('data-voice'))toggleDictation();
  if(t.dataset.read!==undefined && wolofVoice()){
    const speech=new SpeechSynthesisUtterance(turns[Number(t.dataset.read)].wo);
    speech.voice=wolofVoice();speech.lang=speech.voice.lang;window.speechSynthesis.cancel();window.speechSynthesis.speak(speech);
  }
  if(t.dataset.zone && pendingReport)answerAssistant(t.dataset.zone);
  if(t.hasAttribute('data-zone-change') && pendingReport){askZone();updateConversation();}
  if(t.hasAttribute('data-confirm') && db.role==='citizen' && pendingReport?.zone){
    const {topic,zone,description}=pendingReport;
    const record=addCitizenReport(topic.mod,CATS[topic.mod][topic.category],zone,topic.fr,description);
    pendingReport=null;save();
    asReply('Denc nañu sa yégle.', 'Signalement '+record.id+' enregistré dans la démo · '+zone+'.',
      `<button data-record="${esc(record.id)}">Voir mon signalement ${icon('chevron',15)}</button>`);
    updateConversation();
  }
});
