import type {Metadata} from 'next';
import SharedActivityViewer from '@/components/SharedActivityViewer';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Shared Activity | AB3 Activity Library',description:'Read-only shared activity.',robots:{index:false,follow:false,nocache:true},referrer:'no-referrer'};
export default async function SharedActivityPage({params}:{params:Promise<{token:string}>}){const {token}=await params;return <SharedActivityViewer token={token}/>;}
