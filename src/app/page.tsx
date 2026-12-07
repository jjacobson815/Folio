import { PortalShowcase } from "@/components/portal/portal-showcase";
import { getPublishedShowcaseData } from "@/lib/server/showcase-data";

export const dynamic = "force-dynamic";

export default async function Home() {
  const data = await getPublishedShowcaseData();
  return <PortalShowcase data={data} />;
}
