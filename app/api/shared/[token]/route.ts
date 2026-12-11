import {NextRequest,NextResponse} from 'next/server';
import {resolveShare,recordShareEvent,shareHeaders} from '@/lib/activityShareServer';
import {getActivityCreatorFrames} from '@/lib/activityCreatorFrames';
export const dynamic='force-dynamic';
type Context={params:Promise<{token:string}>};
const unavailable=()=>NextResponse.json({error:'This shareable link is expired, revoked or unavailable.'},{status:404,headers:shareHeaders});
export async function GET(req:NextRequest,{params}:Context){try{
 const {token}=await params;const r=await resolveShare(token);if(!r)return unavailable();
 if(req.nextUrl.searchParams.get('status')==='1')return NextResponse.json({expiresAt:r.link.expires_at,updatedAt:r.activity.updated_at},{headers:shareHeaders});
 const a=r.activity,frames=getActivityCreatorFrames(a.creator_state??undefined);
 if(req.nextUrl.searchParams.get('view')==='1')await recordShareEvent(r,'view');
 return NextResponse.json({name:a.activity_name,details:a.activity_details,gamePhase:a.game_phase,category:a.category,fieldLocation:a.field_location,positions:a.positions_involved,players:a.number_of_players,expiresAt:r.link.expires_at,updatedAt:a.updated_at,frames:frames.map((f,i)=>({name:f.name||`Slide ${i+1}`,durationMs:Math.max(250,Math.min(10000,f.durationMs??1500))})),media:frames.length?'image':a.file_path?(a.file_type==='application/pdf'?'pdf':'image'):'none'},{headers:shareHeaders});
}catch(e){console.error('Shared activity lookup failed');return NextResponse.json({error:'Unable to load the shared activity.'},{status:503,headers:shareHeaders});}}
export async function POST(req:NextRequest,{params}:Context){try{
 const origin=req.headers.get('origin'),host=req.headers.get('host');if(!origin||(origin!==req.nextUrl.origin&&origin!==`https://${host}`))return new NextResponse(null,{status:403,headers:shareHeaders});
 const {token}=await params;const r=await resolveShare(token);if(!r)return unavailable();
 await recordShareEvent(r,'registration');return new NextResponse(null,{status:204,headers:shareHeaders});
}catch{return new NextResponse(null,{status:503,headers:shareHeaders});}}
