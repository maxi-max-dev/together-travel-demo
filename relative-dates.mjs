// Beijing-calendar dates for colloquial trip talk. Pure: no clock and no I/O.
const DAY = 86400000;
const WEEKDAY = {日:0,天:0,一:1,二:2,三:3,四:4,五:5,六:6};
const NAMES = '日一二三四五六';
const DEPART_CLOCK = {凌晨:'05:00',清晨:'06:00',早上:'08:00',早晨:'08:00',上午:'09:00',中午:'12:00',下午:'14:00',傍晚:'18:00',晚上:'19:00'};
const RETURN_CLOCK = {...DEPART_CLOCK,早上:'12:00',早晨:'12:00',上午:'12:00'};
const FILLER = /^(?:[，,。；;\s呃哦啊呀]|不对|不是|改成|就是)*$/;
const MENTION = /(?:(?<qual>这|本|下)(?:个)?(?:周|星期|礼拜)(?<qday>日|天|一|二|三|四|五|六))|(?:(?<bare>周|星期|礼拜)(?<bday>日|天|一|二|三|四|五|六))|(?<wknd>这|下)(?:个)?周末|(?<plain>周末)|(?<rel>今天|明天|后天|大后天)|(?:(?<y>\d{4})年)?(?<mo>\d{1,2})月(?<da>\d{1,2})[日号]|(?<dom>\d{1,2})[日号]/g;

export function beijingToday(now = Date.now()) {
 return new Date(now + 8 * 3600000).toISOString().slice(0, 10);
}
export function atBeijing(iso) {return Date.parse(`${iso}T00:00:00+08:00`);}
export function addDays(iso, n) {
 return new Date(atBeijing(iso) + n * DAY + 8 * 3600000).toISOString().slice(0, 10);
}
export function weekdayOf(iso) {return new Date(atBeijing(iso) + 8 * 3600000).getUTCDay();}
const pad = n => String(n).padStart(2, '0');
function weekDate(today, target, offset) {
 const w = weekdayOf(today);
 const monday = addDays(today, w === 0 ? -6 : 1 - w);
 return addDays(addDays(monday, offset * 7), target === 0 ? 6 : target - 1);
}
function upcoming(today, target) {
 return addDays(today, (target - weekdayOf(today) + 7) % 7);
}
// Saturday and Sunday only. 下周末 is the following week, not this Friday and not the soonest Saturday.
export function nextWeekend(now) {
 const start = addDays(weekDate(beijingToday(now), 6, 0), 7);
 return {start, end: addDays(start, 1)};
}
export function thisWeekend(now) {
 const today = beijingToday(now);
 const saturday = weekDate(today, 6, 0), sunday = addDays(saturday, 1);
 if (today > saturday) return {start: saturday, end: sunday, past: true};
 return {start: saturday, end: sunday};
}
export function dateLabel(iso) {
 if (!iso) return '';
 const [, m, d] = iso.split('-');
 return `${Number(m)}月${Number(d)}日（周${NAMES[weekdayOf(iso)]}）`;
}
const showPart = part => part === '早晨' ? '早上' : (part || '');
export function confirmQuestion(p = {}) {
 if (!p.start) return '';
 const go = `${dateLabel(p.start)}${showPart(p.departPart)}出发`;
 if (!p.end) return `我理解成 ${go}，哪天回来？`;
 return `我理解成 ${go}、${dateLabel(p.end)}${showPart(p.returnPart)}回，对吗？`;
}
function daypartOf(text) {
 let found = '', at = -1;
 for (const part of Object.keys(DEPART_CLOCK)) {
  const i = text.lastIndexOf(part);
  if (i > at) {at = i; found = part;}
 }
 return found;
}
function resolveMention(match, today, now) {
 const g = match.groups;
 if (g.qday) {
  const target = WEEKDAY[g.qday];
  return {date: weekDate(today, target, g.qual === '下' ? 1 : 0), relative: true, qualified: true, weekday: target, raw: match[0]};
 }
 if (g.bday) {
  const target = WEEKDAY[g.bday];
  return {date: upcoming(today, target), relative: true, qualified: false, weekday: target, raw: match[0]};
 }
 if (g.wknd || g.plain) {
  const range = g.wknd === '下' ? nextWeekend(now) : thisWeekend(now);
  const useNext = g.plain && range.past;
  const picked = useNext ? nextWeekend(now) : range;
  return {start: picked.start, end: picked.end, weekend: true, relative: true, qualified: true, raw: match[0], past: !useNext && !!picked.past};
 }
 if (g.rel) return {date: addDays(today, {今天:0,明天:1,后天:2,大后天:3}[g.rel]), relative: true, qualified: true, raw: match[0]};
 if (g.mo) {
  const date = `${g.y || today.slice(0, 4)}-${pad(g.mo)}-${pad(g.da)}`;
  return {date, explicit: true, qualified: true, raw: match[0]};
 }
 if (g.dom) {
  const day = Number(g.dom);
  let date = `${today.slice(0, 4)}-${today.slice(5, 7)}-${pad(day)}`;
  if (date < today) {
   const [y, mo] = today.split('-').map(Number);
   date = `${mo === 12 ? y + 1 : y}-${pad(mo === 12 ? 1 : mo + 1)}-${pad(day)}`;
  }
  return {date, relative: true, qualified: false, raw: match[0]};
 }
 return null;
}
const numberWord = s => ({一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10}[s] ?? Number(s));

export function resolveSpokenDates(text, now = Date.now()) {
 const today = beijingToday(now);
 const source = String(text || '');
 const spans = [];
 const range = source.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]?\s*(?:到|至|—|～|~|-)\s*(?:(\d{1,2})月)?(\d{1,2})[日号]?/);
 if (range) {
  const y = range[1] || today.slice(0, 4);
  spans.push({index: range.index, raw: range[0], resolved: {start: `${y}-${pad(range[2])}-${pad(range[3])}`, end: `${y}-${pad(range[4] || range[2])}-${pad(range[5])}`, explicit: true, qualified: true, range: true, raw: range[0]}});
 }
 const hidden = spans.reduce((s, span) => s.slice(0, span.index) + ' '.repeat(span.raw.length) + s.slice(span.index + span.raw.length), source);
 for (const match of hidden.matchAll(MENTION)) {
  const resolved = resolveMention(match, today, now);
  if (resolved) spans.push({index: match.index, raw: match[0], resolved});
 }
 spans.sort((a, b) => a.index - b.index);
 const groups = [];
 for (const span of spans) {
  const prev = groups.at(-1);
  const gap = prev ? source.slice(prev.at(-1).index + prev.at(-1).raw.length, span.index) : '';
  if (prev && gap.length <= 8 && FILLER.test(gap)) prev.push(span);
  else groups.push([span]);
 }
 let start, end, earliest, latest, departPart = '', returnPart = '', relative = false, explicit = false, past = false, pastPhrase = '';
 let endFromWeekend = false;
 for (let i = 0; i < groups.length; i++) {
  const group = groups[i];
  const item = group.at(-1).resolved;
  const blob = source.slice(group[0].index, groups[i + 1]?.[0].index ?? source.length);
  const role = /回/.test(blob) ? 'return' : 'depart';
  const part = daypartOf(blob);
  const firstFlight = /最早的?一[班趟]|最早的航班/.test(blob);
  if (item.relative) relative = true;
  if (item.explicit) explicit = true;
  if (role === 'return') {
   if (item.range || item.weekend) end = item.end;
   else {
    let date = item.date;
    while (start && date <= start) date = addDays(date, 7);
    end = date;
   }
   endFromWeekend = !!item.weekend;
   if (part) {returnPart = showPart(part); latest = RETURN_CLOCK[part];}
  } else if (item.weekend || item.range) {
   start = item.start; end = item.end; endFromWeekend = !!item.weekend;
   if (item.past || (item.start && item.start < today)) {past = true; pastPhrase = item.raw;}
   if (part) {departPart = showPart(part); earliest = firstFlight ? '06:00' : DEPART_CLOCK[part];}
  } else if (!item.qualified && start && item.weekday != null && weekdayOf(start) === item.weekday) {
   if (part) {departPart = showPart(part); earliest = firstFlight ? '06:00' : DEPART_CLOCK[part];}
  } else {
   if (start && start !== item.date && endFromWeekend) end = undefined;
   start = item.date; endFromWeekend = false;
   if (item.date < today) {past = true; pastPhrase = item.raw;}
   if (part) {departPart = showPart(part); earliest = firstFlight ? '06:00' : DEPART_CLOCK[part];}
   if (firstFlight) earliest = '06:00';
  }
 }
 const stay = [...source.matchAll(/(?:待|玩|住)(?:上|个)?([0-9一二两三四五六七八九十]+)天/g)].at(-1);
 if (start && !end && stay) {
  const n = numberWord(stay[1]);
  if (n >= 1 && n <= 14) end = addDays(start, n);
 }
 if (start && end && end <= start) end = undefined;
 if (start && start < today) past = true;
 return {start, end, earliest, latest, departPart, returnPart, relative: relative && !!(start || end), explicit: explicit && !relative, past, pastPhrase, label: dateLabel(start)};
}
