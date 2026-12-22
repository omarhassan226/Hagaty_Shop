import { Spinner } from '../components/Spinner';

export default function AdminLoading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-teal-700">
      <Spinner size="lg" />
      <span className="text-sm font-semibold text-slate-600">جاري التحميل...</span>
    </div>
  );
}
