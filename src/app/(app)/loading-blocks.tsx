/** Lo que se ve mientras cargan los datos: bloques con el alto de cada parte. */
export function LoadingBlocks({
  label,
  heights,
}: {
  label: string;
  heights: string[];
}) {
  return (
    <div aria-busy="true" className="mt-6 flex flex-col gap-4">
      <p className="sr-only">{label}</p>
      {heights.map((height, index) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: la lista no cambia.
          key={index}
          className={`${height} animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none`}
        />
      ))}
    </div>
  );
}
