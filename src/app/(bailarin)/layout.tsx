export default function BailarinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh p-2 sm:p-4">
      <main className="min-h-[calc(100dvh-1rem)] rounded-[26px] bg-card px-4 py-5 sm:min-h-[calc(100dvh-2rem)] sm:px-8 sm:py-7">
        {children}
      </main>
    </div>
  );
}
