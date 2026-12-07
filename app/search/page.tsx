import AppHeader from "@/components/AppHeader";
import ProtectedPage from "@/components/ProtectedPage";
import SearchPageClient from "@/components/SearchPageClient";

export default function SearchPage() {
  return (
    <ProtectedPage>
      <main className="ab3-search-page flex w-full min-w-0 min-h-screen flex-col text-slate-900">
        <AppHeader />

        <div
          className="flex-1 min-w-0"
          style={{
            backgroundColor: "#e8eef7",
            backgroundImage:
              "linear-gradient(135deg, #c5d3e5 0%, #d9e3f0 42%, #f4f7fb 100%)",
          }}
        >
          <section className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
            <div className="mb-6">
              <h2 className="text-3xl font-bold">Search Activities</h2>
              <p className="mt-2 text-slate-600">
                Search and filter the activity library to find the right
                training activity.
              </p>
            </div>

            <SearchPageClient />
          </section>
        </div>
      </main>
    </ProtectedPage>
  );
}
