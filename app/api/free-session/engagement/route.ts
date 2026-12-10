import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

const types = new Set(['page_view','activity_download','session_download','registration_click']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(request: NextRequest) {
  // Only a same-origin browser request is expected; this is not bot authentication.
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || (origin !== request.nextUrl.origin && origin !== `https://${host}`)) return new NextResponse(null,{status:403});
  if (!request.headers.get('content-type')?.startsWith('application/json')) return new NextResponse(null,{status:415});
  try {
    const reader=request.body?.getReader();
    if(!reader)return new NextResponse(null,{status:400});
    let size=0;const decoder=new TextDecoder();let body='';
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024){await reader.cancel();return new NextResponse(null,{status:413});}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();
    const event=JSON.parse(body);
    if(!event||typeof event.id!=='string'||!uuid.test(event.id)||!types.has(event.type))return new NextResponse(null,{status:400});
    const index=event.type==='activity_download'?event.activityIndex:null;
    if(event.type==='activity_download'&&(!Number.isInteger(index)||index<0||index>2))return new NextResponse(null,{status:400});
    const {error}=await supabaseAdmin.rpc('ab3_record_free_session_event',{p_id:event.id,p_type:event.type,p_activity_index:index});
    if(error)return new NextResponse(null,{status:503});
    return new NextResponse(null,{status:204});
  } catch {return new NextResponse(null,{status:400});}
}
