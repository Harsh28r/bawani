import { PersonView } from "@/components/PersonView";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PersonView id={id} />;
}
