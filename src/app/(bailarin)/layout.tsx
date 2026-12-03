export default function BailarinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh p-3 sm:p-6">
      <main className="mx-auto max-w-2xl bg-card rounded-[26px] px-5 py-6 sm:px-8">
        {children}
      </main>
    </div>
  );
}
