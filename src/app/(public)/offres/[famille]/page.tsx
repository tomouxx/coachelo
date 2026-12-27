export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ famille: string }> }) {
  const { famille } = await params;
  return <h1>Offres : {famille}</h1>;
}
