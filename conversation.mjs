import {cleanDraft,ruleTurn} from './intake-model.mjs';
import {sanitizeCard} from './chat-cards.mjs';
function assistantTurn(next){
 const turn={role:'assistant',text:String(next?.answer||'请核对条件草稿。').slice(0,1800)};
 if(Array.isArray(next?.progress))turn.progress=next.progress.filter(item=>typeof item==='string').slice(0,3).map(item=>item.slice(0,80));
 if(Array.isArray(next?.cards))turn.cards=next.cards.map(sanitizeCard).filter(Boolean).slice(0,5);
 if(Array.isArray(next?.replies))turn.replies=next.replies.filter(item=>typeof item==='string'&&item.trim()).map(item=>item.trim().slice(0,24)).slice(0,3);
 return turn;
}
function cleanStoredTurn(turn){
 if(!turn||!['user','assistant'].includes(turn.role)||typeof turn.text!=='string')return null;
 if(turn.role==='user')return {role:'user',text:turn.text.slice(0,1800)};
 return assistantTurn(turn.text?{...turn,answer:turn.text}:turn);
}

// Only this member's confirmed profile and private draft enter the conversation.
export function conversationContext(room,member){
 const saved=member.conversation,openCities=room.dataMode==='live';
 const draft=saved?.profileRevision===(member.profileRevision||0)?saved.draft:
  {setup:{destination:room.destination},requirements:member.confirmed?member.profile:{destinations:[room.destination]}};
 return {draft:cleanDraft(draft,{openCities}),turns:saved?.turns||[],revision:saved?.revision||0,profileRevision:member.profileRevision||0};
}
export function validateTurn(member,input){
 const error=(message,status=400)=>{throw Object.assign(Error(message),{status});};
 if(typeof input?.text!=='string'||!input.text.trim()||input.text.length>1800)error('每次请说 1–1800 个字。');
 if(input.profileRevision!==(member.profileRevision||0))error('个人条件已改变，请刷新后继续对话。',409);
 if(input.chatRevision!==(member.conversation?.revision||0))error('你在另一个页面有新对话，请刷新后继续。',409);
}
export function makeConversation(room,member,input,result,now){
 validateTurn(member,input);
 const state=conversationContext(room,member);
 const openCities=room.dataMode==='live';
 const peers=room.members.filter(person=>person.confirmed&&person.id!==member.id&&person.profile?.start&&person.profile?.end).map(person=>({name:person.name,start:person.profile.start,end:person.profile.end}));
 const next=result||ruleTurn(state,input.text,{personal:true,now,openCities,peers});
 return {revision:state.revision+1,profileRevision:state.profileRevision,draft:cleanDraft(next.draft,{openCities}),pending:next.pending,
  turns:[...state.turns,{role:'user',text:input.text.trim()},assistantTurn(next)].slice(-80),
  source:next.source,receipt:next.receipt,fallback:next.fallback,updatedAt:now};
}
export function seedConversation(input,destination,options={}){
 if(!input)return undefined;
 const turns=Array.isArray(input.turns)?input.turns.slice(-20).map(cleanStoredTurn).filter(Boolean):[];
 return {revision:1,profileRevision:0,draft:cleanDraft({...input.draft,setup:{...input.draft?.setup,destination}},{openCities:options.openCities===true}),turns,source:'imported-draft'};
}
