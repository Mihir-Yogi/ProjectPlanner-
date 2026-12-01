import { Suspense } from "react";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { ProjectDetails } from "@/app/projects/[projectId]/project-details";

type ProjectPageProps = {
  params: Promise<{ projectId: string }>;
};

async function ProjectContent({ params }: ProjectPageProps) {
  const { projectId } = await params;
  return <ProjectDetails projectId={projectId} />;
}

export default function ProjectPage({ params }: ProjectPageProps) {
  return (
    <Suspense
      fallback={
        <WorkspaceLoading variant="project" includeShell={false} />
      }
    >
      <ProjectContent params={params} />
    </Suspense>
  );
}
