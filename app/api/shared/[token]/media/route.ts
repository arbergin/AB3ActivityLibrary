import {NextRequest,NextResponse} from 'next/server';
import {resolveShare,shareHeaders} from '@/lib/activityShareServer';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import sharp from 'sharp';
import {getActivityCreatorFrames} from '@/lib/activityCreatorFrames';
import {renderSharedActivityFrame} from '@/lib/sharedActivityRender';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{token:string}>}){try{
 const {token}=await params;const r=await resolveShare(token);if(!r)return new NextResponse(null,{status:404,headers:shareHeaders});
 const a=r.activity,frames=getActivityCreatorFrames(a.creator_state??undefined),idx=Number(req.nextUrl.searchParams.get('frame')??'0');
 if(!Number.isInteger(idx)||idx<0||idx>=Math.max(1,frames.length))return new NextResponse(null,{status:404,headers:shareHeaders});
 // Use saved diagram for a static creator activity when available, otherwise render.
 const storedType=a.file_type?.toLowerCase()||'';const supported=['image/png','image/jpeg','image/webp','image/gif','application/pdf'].includes(storedType);
 if(a.file_path&&a.file_path.split('/').every(segment=>segment!=='.'&&segment!=='..'&&!/[\\?#%]/.test(segment))&&supported&&(!frames.length||(frames.length===1&&storedType.startsWith('image/')))&&(!a.file_bucket||a.file_bucket==='activity-files')){
  // Existing editor uses public URLs for this bucket. Fetch only that same public
  // media, never use elevated storage credentials to read arbitrary file references.
  const url=supabaseAdmin.storage.from('activity-files').getPublicUrl(a.file_path).data.publicUrl;
  const file=await fetch(url,{cache:'no-store',redirect:'error'}).catch(()=>null);
  if(file?.ok&&file.body){
   const max=25*1024*1024;const declared=Number(file.headers.get('content-length')||0);
   if(declared>max)return new NextResponse(null,{status:413,headers:shareHeaders});
   const reader=file.body.getReader();const chunks:Uint8Array[]=[];let size=0;
   for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return new NextResponse(null,{status:413,headers:shareHeaders});}chunks.push(value);}
   const raw=Buffer.concat(chunks);
   if(storedType==='application/pdf'&&raw.subarray(0,5).toString()==='%PDF-')return new NextResponse(new Uint8Array(raw),{headers:{...shareHeaders,'Content-Type':'application/pdf','Content-Disposition':'inline','Content-Security-Policy':"default-src 'none'"}});
   if(storedType.startsWith('image/')){
    // Decode to a raster PNG, stripping metadata and excluding executable SVG/HTML.
    const knownRaster=(raw.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||raw.subarray(0,3).equals(Buffer.from([255,216,255]))||raw.subarray(0,3).toString()==='GIF'||(raw.subarray(0,4).toString()==='RIFF'&&raw.subarray(8,12).toString()==='WEBP'));
    if(knownRaster){const png=await sharp(raw,{limitInputPixels:40000000}).resize({width:1600,height:2000,fit:'inside',withoutEnlargement:true}).png().toBuffer();return new NextResponse(new Uint8Array(png),{headers:{...shareHeaders,'Content-Type':'image/png','Content-Disposition':'inline'}});}
   }
  }
 }
 if(!a.creator_state||!frames.length)return new NextResponse(null,{status:404,headers:shareHeaders});
 const bytes=await renderSharedActivityFrame(a.creator_state,frames[idx]);
 return new NextResponse(new Uint8Array(bytes),{headers:{...shareHeaders,'Content-Type':'image/png','Content-Disposition':'inline'}});
}catch(e){console.error('Shared activity media failed');return new NextResponse(null,{status:503,headers:shareHeaders});}}
