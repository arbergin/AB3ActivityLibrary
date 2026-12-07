import Image from "next/image";
import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import ProtectedPage from "@/components/ProtectedPage";
import { curriculumCatalog, curriculumHref } from "@/lib/curriculumCatalog";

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
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            {curriculumCatalog.map((curriculum) => (
              <Link key={curriculum.slug} href={curriculumHref(curriculum.slug)} className="group block min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#0d2140] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d2140] sm:p-6">
                <div className="flex items-start gap-3 sm:gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 sm:h-14 sm:w-14">
                    <Image src={curriculum.icon} alt="" width={40} height={40} className="h-9 w-9 object-contain sm:h-10 sm:w-10" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold text-[#0d2140] sm:text-xl">{curriculum.title}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{curriculum.description}</p>
                  </div>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-1 h-5 w-5 shrink-0 text-slate-500 transition group-hover:translate-x-0.5"><path d="m9 18 6-6-6-6" /></svg>
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-200 pt-4 sm:gap-4">
                  {curriculum.stats.map(({label,value}) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-xs text-slate-500 sm:text-sm">{label}</dt>
                      <dd className="mt-1 text-xl font-bold tabular-nums text-[#0d2140]">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </ProtectedPage>
  );
}
