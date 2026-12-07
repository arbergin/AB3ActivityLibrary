import AppHeader from "@/components/AppHeader";
import ProtectedPage from "@/components/ProtectedPage";
import CurriculumCatalogClient from "@/components/CurriculumCatalogClient";

export default function CurriculumPage() {
  return (
    <ProtectedPage>
      <main className="min-h-screen bg-slate-100 text-slate-900">
        <AppHeader />
        <section className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6 rounded-xl bg-[#0d2140] p-5 text-white sm:p-6">
            <h1 className="text-3xl font-bold">Curriculum</h1>
            <p className="mt-2 text-slate-200">Explore structured player and team development curricula.</p>
          </div>
          <CurriculumCatalogClient />
        </section>
      </main>
    </ProtectedPage>
  );
}
