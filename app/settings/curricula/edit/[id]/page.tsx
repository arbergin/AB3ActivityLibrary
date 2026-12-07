import OfficialActivityEditor from '@/components/OfficialActivityEditor';
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;return <OfficialActivityEditor id={id}/>;}
