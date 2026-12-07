import Link from "next/link";
import { developmentCurriculum } from "@/lib/curriculumCatalog";
import AppHeader from "@/components/AppHeader";
import ProtectedPage from "@/components/ProtectedPage";
import CurriculumClient from "@/components/CurriculumClient";

export default function DevelopmentCurriculumPage() {
  return (
    <ProtectedPage>
      <main className="min-h-screen bg-slate-100 text-slate-900">
        <AppHeader />
        <section className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Link href="/curriculum" className="mb-4 inline-flex items-center gap-2 rounded-md text-sm font-semibold text-[#0d2140] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">
            <span aria-hidden="true">←</span> Back to Curricula
          </Link>
          <div className="mb-6 rounded-xl bg-[#0d2140] p-5 text-white sm:p-6">
            <h1 className="text-3xl font-bold">{developmentCurriculum.title}</h1>
            <p className="mt-2 text-slate-200">Technical and game intelligence development • U8–U13</p>
            <p className="mt-1 text-sm text-slate-300">Develop perception, decision-making and technical execution together.</p>
          </div>
          <CurriculumClient />
        </section>
      </main>
    </ProtectedPage>
  );
}
