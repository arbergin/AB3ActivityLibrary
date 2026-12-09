import { supabase } from '@/lib/supabaseClient';
export function trackAnalytics(type:string, metadata:Record<string,unknown>={}, entity?:string) {
  // Free text can contain youth player identifiers. Store structured filters and recognized topics only.
  void (async()=>{try { const {error}=await supabase.rpc('ab3_record_analytics',{p_type:type,p_entity:entity&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entity)?entity:null,p_metadata:metadata,p_event_id:crypto.randomUUID()}); if(error) console.warn('Analytics unavailable',error.code); } catch { /* never block normal functionality */ }})();
}
