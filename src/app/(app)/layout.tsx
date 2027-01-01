import { Nav } from "@/components/nav";

/** Páginas privadas: proxy.ts pide la sesión, y las que leen datos la comprueban. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <Nav />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-28 md:px-10 md:py-10">
        {children}
      </main>
    </div>
  );
}
