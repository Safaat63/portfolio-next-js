// A fresh scroll container for each dashboard section keeps navigation in place.
export default function DashboardContent({ children }: { children: React.ReactNode }) {
  return (
    <main
      tabIndex={0}
      aria-label="Dashboard content"
      className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-8 pt-1 focus-visible:outline-yellow-400 md:pr-3 has-[[aria-modal=true]]:overflow-hidden"
    >
      {children}
    </main>
  );
}
