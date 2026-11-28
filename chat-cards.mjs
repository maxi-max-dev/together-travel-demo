// Allowlist for a chat result card. No network and no provider imports.
export function sanitizeCard(card){
 if(!card||typeof card!=='object')return null;
 const name=String(card.name||'').replace(/\s+/g,' ').trim().slice(0,80);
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
 const priceLabel=/^参考价( ¥\d{1,7})?$/.test(card.priceLabel||'')?card.priceLabel:'参考价';
 return {name,when:String(card.when||'').slice(0,40),place:String(card.place||'').slice(0,60),priceLabel,wish:String(card.wish||name).slice(0,40),apply};
}
