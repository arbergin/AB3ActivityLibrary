import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin, getActiveAuthUser } from '@/lib/supabaseAdmin';

export async function POST(request: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return NextResponse.json({error:'Sign in required.'},{status:401,headers});
    const {data:{user},error} = await getActiveAuthUser(token);
    if(error || !user) return NextResponse.json({error:'Sign in required.'},{status:401,headers});
    const {data:profile,error:profileError} = await supabaseAdmin.from('profiles').select('role,must_change_password').eq('id',user.id).single();
    if(profileError || profile?.role !== 'admin' || profile.must_change_password) return NextResponse.json({error:'Administrator access required.'},{status:403,headers});
    return NextResponse.json({authorized:true},{headers});
  } catch {
    return NextResponse.json({error:'Could not verify administrator access.'},{status:500,headers});
  }
}
