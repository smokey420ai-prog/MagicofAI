import SheetView from "@/components/SheetView";

export const metadata = { title: "Character Sheet" };

export default function Page({ params }: { params: { id: string } }) {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <SheetView id={params.id} />
    </div>
  );
}
