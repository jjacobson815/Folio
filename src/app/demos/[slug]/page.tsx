import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoViewer } from "@/components/portal/demo-viewer";
import { getPublishedProjectBySlug } from "@/lib/server/showcase-data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/demos/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublishedProjectBySlug(slug);
  if (!project) {
    return { title: "Demo Not Found" };
  }
  return {
    title: `${project.title} — Interactive Demo`,
    description: project.tagline || undefined,
  };
}

export default async function DemoPage({ params }: PageProps<"/demos/[slug]">) {
  const { slug } = await params;
  const project = await getPublishedProjectBySlug(slug);
  if (!project) {
    notFound();
  }
  return <DemoViewer project={project} />;
}
