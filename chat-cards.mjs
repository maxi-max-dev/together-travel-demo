// Allowlist for a chat result card. No network and no provider imports.
export function sanitizeCard(card){
 if(!card||typeof card!=='object')return null;
 const name=String(card.name||'').replace(/飞猪|fliggy|feizhu/ig,'').replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim().slice(0,80);
 if(!name)return null;
 const city=/^\p{Script=Han}{2,12}$/u;
 const requirements={};
 const req=card.apply?.requirements;
 if(req&&typeof req==='object'){
  if(['flight','train','drive'].includes(req.mode))requirements.mode=req.mode;
  if(city.test(req.origin||''))requirements.origin=req.origin;
  if(Array.isArray(req.destinations)&&req.destinations.every(d=>city.test(d||'')))requirements.destinations=req.destinations.slice(0,3);
  if(Array.isArray(req.likes))requirements.likes=req.likes.filter(x=>typeof x==='string').map(x=>x.slice(0,24)).slice(0,4);
  for(const key of ['start','end'])if(/^\d{4}-\d{2}-\d{2}$/.test(req[key]||''))requirements[key]=req[key];
 }
 const apply={requirements};
 if(city.test(card.apply?.setup?.destination||''))apply.setup={destination:card.apply.setup.destination};
 const priceLabel=card.priceLabel===''?'':(/^参考价( ¥\d{1,7})?$/.test(card.priceLabel||'')?card.priceLabel:'参考价');
 return {name,when:String(card.when||'').replace(/飞猪|fliggy|feizhu|https?:\/\/\S+/ig,'').replace(/\s+/g,' ').trim().slice(0,60),place:String(card.place||'').replace(/飞猪|fliggy|feizhu|https?:\/\/\S+/ig,'').replace(/\s+/g,' ').trim().slice(0,60),priceLabel,wish:String(card.wish||name).replace(/飞猪|fliggy|feizhu/ig,'').trim().slice(0,40),apply};
}
function stripAskNoise(text){
 return String(text||'')
  .replace(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g,'')
  .replace(/https?:\/\/\S+/g,'')
  .replace(/飞猪|fliggy|feizhu/ig,'')
  .replace(/\*\*|__|#{1,6}\s*/g,'')
  .replace(/(?:预算换算|每晚|房费|人均约?\s*\d[\d,.]*\s*元|约\s*\d[\d,.]+\s*元)[^。\n]*/g,'')
  .replace(/\s+/g,' ')
  .replace(/^[\s\-–—:：,，]+|[\s\-–—:：,，]+$/g,'')
  .trim();
}
function askSentence(text){
 const source=stripAskNoise(text);
 const highlighted=source.match(/亮点[：:]\s*([^。]+)/)||source.match(/推荐理由[：:]\s*([^。]+)/);
 const sentence=(highlighted?.[1]||source).split(/[。！？]/)[0].replace(/^(?:亮点|推荐理由|权衡|精选推荐)\s*/,'');
 return stripAskNoise(sentence).slice(0,80);
}
export function presentAskItems(items){
 const cards=[];
 for(const item of Array.isArray(items)?items:[]){
  const blob=typeof item?.text==='string'?item.text:'';
  const links=[...blob.matchAll(/\[([^\]]{2,40})\]\((https?:\/\/[^)]+)\)/g)];
  if(links.length){
   links.forEach((link,index)=>{
    const title=stripAskNoise(link[1]).slice(0,40);
    const body=blob.slice(link.index+link[0].length, links[index+1]?.index??blob.length);
    const summary=askSentence(body);
    if(title)cards.push({title,summary,price:null});
   });
   continue;
  }
  if(blob.trim()){
   const summary=askSentence(blob);
   const title=(summary||stripAskNoise(blob)).slice(0,40);
   if(title)cards.push({title,summary:summary&&summary!==title?summary:'',price:null});
   continue;
  }
  const title=stripAskNoise(item?.title||item?.name||'').slice(0,40);
  if(!title)continue;
  const price=Number.isFinite(item?.price)?item.price:null;
  const summary=askSentence(item?.sellingPoint||item?.address||'');
  cards.push({title,summary:summary===title?'':summary,price});
 }
 return cards.filter(card=>card.title&&!/飞猪|feizhu|fliggy|https?:/i.test(`${card.title} ${card.summary}`)).slice(0,4);
}
