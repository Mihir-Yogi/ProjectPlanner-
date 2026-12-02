import type { SavedProjectDraft } from "@/lib/project-schema";

type WhatsAppShareProject = Pick<
  SavedProjectDraft,
  "title" | "brief" | "projectType" | "businessType" | "scope" | "stack" | "openQuestions"
>;

export function createWhatsAppShareUrl(project: WhatsAppShareProject) {
  const features = project.scope
    .map((feature) => feature.trim())
    .filter(Boolean);
  const openQuestions = project.openQuestions
    .map((question) => question.trim())
    .filter(Boolean);
  const sections = [
    "Project details from ProjectPlanner",
    `Project: ${project.title.trim()}`,
    project.brief.trim()
      ? `Description:\n${project.brief.trim()}`
      : "",
    project.projectType.trim()
      ? `Project type: ${project.projectType.trim()}`
      : "",
    project.businessType?.trim()
      ? `Business type: ${project.businessType.trim()}`
      : "",
    features.length > 0
      ? `First-version features:\n${features.map((feature) => `- ${feature}`).join("\n")}`
      : "",
    `Technology stack:\n- Frontend: ${project.stack.frontend}\n- Backend / API: ${project.stack.backend}\n- Database / storage: ${project.stack.database}\n- Other services: ${project.stack.services}`,
    openQuestions.length > 0
      ? `Open decisions:\n${openQuestions.map((question) => `- ${question}`).join("\n")}`
      : "",
  ].filter(Boolean);

  return `https://wa.me/?text=${encodeURIComponent(sections.join("\n\n"))}`;
}
