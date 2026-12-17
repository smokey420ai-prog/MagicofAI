import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "Projects" };

export default function Page() {
  return (
    <FeaturePage
      icon="📁"
      title="Project Library"
      sub="Every creation, in one place — up to 10 projects on Starter, uncapped on Creator"
      status={{ kind: "not-connected", endpoint: "/projects", detail: "the Project Library backend (projects, versions & assets) is not implemented yet, so nothing can be saved or listed." }}
      
      links={[{ href: "/create", label: "Create something", primary: true }, { href: "/studios", label: "Open Studios" }]}
    >
      
    </FeaturePage>
  );
}
