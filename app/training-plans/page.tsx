import AppHeader from "@/components/AppHeader";
import ProtectedPage from "@/components/ProtectedPage";
import TrainingPlansClient from "@/components/TrainingPlansClient";

export default function TrainingPlansPage() {
  return <ProtectedPage><main className="min-h-screen min-w-0 bg-slate-100 text-slate-900"><AppHeader/><section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10"><TrainingPlansClient/></section></main></ProtectedPage>;
}
