export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted">{text}</p>
    </>
  );
}
