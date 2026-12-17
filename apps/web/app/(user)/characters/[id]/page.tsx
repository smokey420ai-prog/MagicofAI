import ForgeEdit from "@/components/ForgeEdit";

export const metadata = { title: "Edit Character" };

export default function Page({ params }: { params: { id: string } }) {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="page-title">Edit character</h1>
        <p className="page-sub">Change any detail — the preview, avatar and character sheet all update from the same saved appearance.</p>
      </div>
      <ForgeEdit id={params.id} />
    </div>
  );
}
