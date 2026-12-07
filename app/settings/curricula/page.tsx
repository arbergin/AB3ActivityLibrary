import AppHeader from '@/components/AppHeader';
import ProtectedPage from '@/components/ProtectedPage';
import ManageCurricula from '@/components/ManageCurricula';
export default function Page(){return <ProtectedPage><main className="min-h-screen bg-slate-100 text-slate-900"><AppHeader/><section className="mx-auto max-w-7xl p-4 sm:p-8"><ManageCurricula/></section></main></ProtectedPage>}
