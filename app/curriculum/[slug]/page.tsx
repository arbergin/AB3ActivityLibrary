import ProtectedPage from '@/components/ProtectedPage';
import AppHeader from '@/components/AppHeader';
import GenericCurriculumClient from '@/components/GenericCurriculumClient';
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;return <ProtectedPage><main className="min-h-screen bg-slate-100"><AppHeader/><section className="mx-auto max-w-7xl p-4"><GenericCurriculumClient slug={slug}/></section></main></ProtectedPage>}
