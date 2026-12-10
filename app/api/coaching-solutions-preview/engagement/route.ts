import {NextRequest,NextResponse} from 'next/server';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
const types=new Set(['page_view','preview_search','locked_click','registration_click']);
const ages=new Set(['U8','U9','U10','U11','U12','U13']);
const choices=new Set(['0','1','2','4','5']);
const features=new Set(['custom_challenge','focused_practice','final_play','another_session','expanded_search','view_more','create_session','download','edit']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(request:NextRequest){
 const origin=request.headers.get('origin'),host=request.headers.get('host');
 if(!origin||(origin!==request.nextUrl.origin&&origin!==`https://${host}`))return new NextResponse(null,{status:403});
 if(!request.headers.get('content-type')?.startsWith('application/json'))return new NextResponse(null,{status:415});
 try{const reader=request.body?.getReader();if(!reader)return new NextResponse(null,{status:400});let size=0,body='';const decoder=new TextDecoder();for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024){await reader.cancel();return new NextResponse(null,{status:413});}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();const e=JSON.parse(body);
 if(!e||typeof e.id!=='string'||!uuid.test(e.id)||!types.has(e.type)||!ages.has(e.age)||!choices.has(e.challenge)||(e.type==='locked_click'?!features.has(e.feature):e.feature!==''))return new NextResponse(null,{status:400});
 const {error}=await supabaseAdmin.rpc('ab3_record_coaching_preview_event',{p_id:e.id,p_type:e.type,p_age:e.age,p_challenge:e.challenge,p_feature:e.feature||null});return new NextResponse(null,{status:error?503:204});}catch{return new NextResponse(null,{status:400});}
}
