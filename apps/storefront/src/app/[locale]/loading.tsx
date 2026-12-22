import { Spinner } from '../../components/Spinner';

export default function LocaleLoading() {
  return (
    <div className="flex-1 min-h-[60vh] flex flex-col items-center justify-center gap-3 text-brand-primary">
      <Spinner size="lg" />
      <span className="text-sm font-semibold text-slate-600">جاري التحميل...</span>
    </div>
  );
}
