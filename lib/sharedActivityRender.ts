import 'server-only';
import sharp from 'sharp';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import type {ActivityCreatorState,ActivityCreatorFrame} from '@/types/activity';
const W=600,H=800;
const n=(v:unknown,f=0,min=-100000,max=100000)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):f;
const esc=(v:unknown)=>String(v??'').slice(0,500).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
function color(v:unknown,f:string):string{
 if(typeof v==='string'&&(/^#[0-9a-f]{3,8}$/i.test(v)||/^rgba?\(\s*[\d.,%\s]+\)$/i.test(v)))return v;
 if(v&&typeof v==='object'&&'red' in v&&'green' in v&&'blue' in v){const a=v as {red:unknown;green:unknown;blue:unknown;opacity?:unknown};return `rgba(${Math.round(n(a.red,0,0,1)*255)},${Math.round(n(a.green,0,0,1)*255)},${Math.round(n(a.blue,0,0,1)*255)},${n(a.opacity,1,0,1)})`;}
 return f;
}
const assets={ball:'soccer_ball.png',mannequin:'mannequin.png',miniGoal:'mini_goal.png',fullGoal:'full_goal.png',greenBlank:'green_blank_ios.png'};
const assetCache=new Map<string,Promise<string>>();
function asset(key:keyof typeof assets){let result=assetCache.get(key);if(!result){result=readFile(path.join(process.cwd(),'public','activity-assets',assets[key])).then(b=>sharp(b).resize({width:key==='greenBlank'?600:192,height:key==='greenBlank'?800:192,fit:'inside',withoutEnlargement:true}).png().toBuffer()).then(b=>`data:image/png;base64,${b.toString('base64')}`);assetCache.set(key,result);}return result;}
function pitchLines(tilted:boolean,white:boolean){return `<g transform="scale(6)" stroke="${white?'#111827':'#fff'}" stroke-width=".55" stroke-linejoin="round" fill="none">${tilted?'<path d="M18 7 L82 7 L94 127.333 L6 127.333 Z M12 66.6667 H88 M28 7 L72 7 L73.5 23.5 L26.5 23.5 Z M39 7 L61 7 L61.5 14.333 L38.5 14.333 Z M24 108 L76 108 L78 127.333 L22 127.333 Z M36 120 L64 120 L64.5 127.333 L35.5 127.333 Z M43.5 23.5 C45.8 28.1 54.2 28.1 56.5 23.5 M41.5 108 C44 104 56 104 58.5 108"/><ellipse cx="50" cy="66.6667" rx="9.5" ry="7.2"/>':'<rect x="8" y="6" width="84" height="121.333"/><path d="M8 66.6667 H92 M26 6 H74 V25.333 H26 Z M38 6 H62 V13.333 H38 Z M26 127.333 H74 V108 H26 Z M38 127.333 H62 V120 H38 Z M43.04 25.333 A8.5 8.5 0 0 0 56.96 25.333 M43.04 108 A8.5 8.5 0 0 1 56.96 108"/><circle cx="50" cy="66.6667" r="9.5"/>'}<g fill="${white?'#111827':'#fff'}" stroke="none"><circle cx="50" cy="66.6667" r=".65"/><circle cx="50" cy="18.6667" r=".65"/><circle cx="50" cy="114.6667" r=".65"/></g></g>`;}
export async function renderSharedActivityFrame(state:ActivityCreatorState,frame:ActivityCreatorFrame){
 if(frame.lines.length>2000||frame.objects.length>3000||frame.lines.reduce((sum,line)=>sum+line.points.length,0)>50000)throw new Error('Shared diagram exceeds renderer limits.');
 const legacy=!( 'pitch' in state);const p='pitch' in state?state.pitch as typeof state.pitch & {viewportWidth?:number;viewportHeight?:number}:null;
 const bg=p?.background??('selectedPitchBackground' in state?state.selectedPitchBackground:'pitchGreen');
 const green=bg.startsWith('green')||bg.startsWith('pitchGreen');const blank=bg==='greenBlank'||bg==='whiteBlank';
 const settings=state.settings;const modern='team1DefaultColor' in settings;
 const s1=color(modern?settings.team1DefaultColor:settings.team1Color,'#2563eb'),s2=color(modern?settings.team2DefaultColor:settings.team2Color,'#dc2626'),cone=color(modern?settings.coneDefaultColor:settings.coneColor,'#f97316'),txt=color(modern?settings.playerTextDefaultColor:null,'#ffffff');
 const coord=(v:unknown,extent:number)=>n(v,0,0,legacy?100:1)*extent/(legacy?100:1);
 const svg:string[]=[`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="grass" x2="0" y2="1"><stop offset="0" stop-color="#168807"/><stop offset=".5" stop-color="#27c20d"/><stop offset="1" stop-color="#147506"/></linearGradient></defs><rect width="600" height="800" fill="white"/><g transform="translate(${n(p?.offsetX)*W/n(p?.viewportWidth,1000,1,100000)},${n(p?.offsetY)*H/n(p?.viewportHeight,1333.3333,1,100000)}) rotate(${n(p?.rotationDegrees,0,-3600,3600)}) scale(${n(p?.zoom,1,.25,8)})"><rect width="600" height="800" fill="${green?'url(#grass)':'white'}"/>`];
 if(bg==='greenBlank')svg.push(`<image xlink:href="${await asset('greenBlank')}" width="600" height="800" preserveAspectRatio="xMidYMid slice"/>`);
 else if(green)for(let i=0;i<14;i++)svg.push(`<rect y="${i*H/14}" width="600" height="${H/14}" fill="${i%2?'black':'white'}" opacity=".08"/>`);
 if(!blank)svg.push(pitchLines(bg.endsWith('Tilted'),!green));
 for(const [index,l] of frame.lines.entries()){
  const pts=l.points.map(q=>[coord(q.x,W),coord(q.y,H)]);if(pts.length<2)continue;
  const c=color(l.color,'#111827'),w=n(l.lineWidth,4,1,100)*.6;const dash=l.dashed??l.isDashed?` stroke-dasharray="${w*2.5} ${w*2}"`:'';
  const stroke=`stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${dash}`;
  const a=pts[0],b=pts[pts.length-1];
  if(l.lineStyle==='rectangle'||l.lineStyle==='circle'){
   let fill=color(l.fillColor,'none');if(l.stripedFill&&fill!=='none'){svg.push(`<defs><pattern id="stripe${index}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="12" fill="${fill}"/></pattern></defs>`);fill=`url(#stripe${index})`;}
   const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),sw=Math.abs(a[0]-b[0]),sh=Math.abs(a[1]-b[1]);
   svg.push(l.lineStyle==='rectangle'?`<rect x="${x}" y="${y}" width="${sw}" height="${sh}" fill="${fill}" ${stroke}/>`:`<ellipse cx="${x+sw/2}" cy="${y+sh/2}" rx="${sw/2}" ry="${sh/2}" fill="${fill}" ${stroke}/>`);continue;
  }
  let draw=pts;
  if(l.lineStyle==='dribble'){
   draw=[pts[0]];let sign=1;for(let i=1;i<pts.length;i++){const from=pts[i-1],to=pts[i],dx=to[0]-from[0],dy=to[1]-from[1],d=Math.hypot(dx,dy);if(!d)continue;const count=Math.min(200,Math.floor(d/5));for(let j=1;j<count;j++){if(draw.length>100000)throw new Error("Dribble path exceeds renderer limits.");const t=j/count;draw.push([from[0]+dx*t-dy/d*2.4*sign,from[1]+dy*t+dx/d*2.4*sign]);sign=-sign;}draw.push(to);}
  }
  svg.push(`<polyline points="${draw.map(q=>q.join(',')).join(' ')}" fill="none" ${stroke}/>`);
  if(l.arrow??l.isArrow??(l.lineStyle==='dribble')){const prev=pts[pts.length-2],ang=Math.atan2(b[1]-prev[1],b[0]-prev[0]),len=18;svg.push(`<path d="M${b[0]-len*Math.cos(ang-.524)} ${b[1]-len*Math.sin(ang-.524)} L${b.join(' ')} L${b[0]-len*Math.cos(ang+.524)} ${b[1]-len*Math.sin(ang+.524)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`);}
 }
 for(const o of frame.objects){
  const x=coord(o.x,W),y=coord(o.y,H),fallback=o.type==='textBox'?120:o.type==='miniGoal'?64:o.type==='fullGoal'?112:o.type==='mannequin'?44:o.type==='cone'?17:30;
  const size=n(o.size,fallback,1,1000)*.6,r=size/2;const c=color(o.fillColor,o.type==='team1'?s1:o.type==='team2'?s2:cone);
  if(o.type==='team1'||o.type==='team2'||o.type==='cone'){
   const attrs=`fill="${c}" stroke="black" stroke-width="1.5"`;const shape=o.type==='cone'?'circle':o.playerShape;
   svg.push(shape==='square'?`<rect x="${x-r}" y="${y-r}" width="${size}" height="${size}" ${attrs}/>`:shape==='triangle'?`<polygon points="${x},${y-r} ${x+r},${y+r} ${x-r},${y+r}" ${attrs}/>`:shape==='diamond'?`<polygon points="${x},${y-r} ${x+r},${y} ${x},${y+r} ${x-r},${y}" ${attrs}/>`:`<circle cx="${x}" cy="${y}" r="${r}" ${attrs}/>`);
   if(o.type==='cone'){svg.push(`<circle cx="${x}" cy="${y}" r="${size*.175}" fill="white"/>`);continue;}
   const mode=o.playerDisplayModeOverride??settings.playerDisplayMode??'number';const label=esc(o.label??o.number),name=esc(o.playerName??o.name),fs=Math.max(7,size*.42);
   if(label&&(mode==='number'||mode==='both'))svg.push(`<text x="${x}" y="${y+fs*.34}" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="${fs}" fill="${color(o.textColor,txt)}">${label}</text>`);
   if(name&&(mode==='name'||mode==='both')){const fs=n(o.nameFontSize,Math.max(9,(o.size??30)*.3),4,100)*.6;const width=Math.min(400,(o.playerName??o.name??'').length*fs*.65+6);svg.push(`<rect x="${x-width/2}" y="${y+r+3}" width="${width}" height="${fs+6}" fill="white" opacity=".88"/><text x="${x}" y="${y+r+fs+5}" text-anchor="middle" font-family="sans-serif" font-size="${fs}" font-weight="bold" fill="#0f172a">${name}</text>`);}
  }else if(o.type==='textBox'){
   const fs=n(o.fontSize,20,6,100)*.6;const text=String(o.textContent??'Text').slice(0,500);const width=Math.max(size,30),maxChars=Math.max(1,Math.floor((width-8)/(fs*.55)));const lines=text.split('\n').flatMap(s=>s.match(new RegExp(`.{1,${maxChars}}`,'g'))??['']).slice(0,30);const height=lines.length*fs*1.25+8;
   svg.push(`<g transform="rotate(${n(o.rotationDegrees??o.rotation)} ${x} ${y})"><rect x="${x-width/2}" y="${y-height/2}" width="${width}" height="${height}" rx="2" fill="white" opacity=".76" stroke="#64748b"/>${lines.map((line,i)=>`<text x="${x}" y="${y-height/2+fs+4+i*fs*1.25}" text-anchor="middle" font-size="${fs}" font-family="sans-serif" font-weight="bold" fill="${color(o.textColor,'#111827')}">${esc(line)}</text>`).join('')}</g>`);
  }else if(o.type==='ball'||o.type==='mannequin'||o.type==='miniGoal'||o.type==='fullGoal'){
   const height=size*(o.type==='mannequin'?1.6:o.type==='miniGoal'?.625:o.type==='fullGoal'?.5:1);
   svg.push(`<image xlink:href="${await asset(o.type)}" x="${x-r}" y="${y-height/2}" width="${size}" height="${height}" transform="rotate(${n(o.rotationDegrees??o.rotation)} ${x} ${y})"/>`);
  }
 }
 svg.push('</g></svg>');
 return sharp(Buffer.from(svg.join('')), {limitInputPixels:W*H*4}).png().toBuffer();
}
