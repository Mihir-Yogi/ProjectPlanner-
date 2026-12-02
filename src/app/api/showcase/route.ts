import {
  getAuthenticatedUserId,
  isRecord,
  projectApiResponse,
  readJsonBody,
  requireSameOrigin,
} from "@/lib/project-api-utils";
import {
  getUserShowcaseCollection,
  toShowcaseProject,
} from "@/lib/server-showcase";
import { isProjectId } from "@/lib/project-schema";
import {
  isShowcaseProjectDraft,
  normalizeShowcaseProjectDraft,
  type ShowcaseProject,
} from "@/lib/showcase-schema";

export async function GET() {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return projectApiResponse(
      { error: "Sign in to access synced showcase projects." },
      401,
    );
  }

  try {
    const collection = await getUserShowcaseCollection();
    const documents = await collection
      .find({ ownerId })
      .sort({ updatedAt: -1 })
      .toArray();

    return projectApiResponse({
      projects: documents.map(toShowcaseProject),
    });
  } catch (error) {
    console.error("Could not load the signed-in user's showcase projects.", error);
    return projectApiResponse(
      { error: "Your showcase projects could not be loaded." },
      500,
    );
  }
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) {
    return originError;
  }

  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return projectApiResponse(
      { error: "Sign in to save showcase projects to your account." },
      401,
    );
  }

  const body = await readJsonBody(request);
  if (!isRecord(body) || !isShowcaseProjectDraft(body.project)) {
    return projectApiResponse(
      {
        error:
          "The project details are invalid or the image is too large. Choose a smaller image and try again.",
      },
      400,
    );
  }

  if (body.projectId !== undefined && !isProjectId(body.projectId)) {
    return projectApiResponse(
      { error: "The showcase project ID is invalid." },
      400,
    );
  }

  const draft = normalizeShowcaseProjectDraft(body.project);
  const id =
    typeof body.projectId === "string" ? body.projectId : crypto.randomUUID();
  const updatedAt = new Date().toISOString();

  try {
    const collection = await getUserShowcaseCollection();
    const existing = await collection.findOne(
      { ownerId, id },
      { projection: { createdAt: 1 } },
    );
    const createdAt = existing?.createdAt ?? updatedAt;

    await collection.updateOne(
      { ownerId, id },
      {
        $set: { ...draft, updatedAt },
        $setOnInsert: { ownerId, id, createdAt },
      },
      { upsert: true },
    );

    const project: ShowcaseProject = {
      ...draft,
      id,
      createdAt,
      updatedAt,
    };
    return projectApiResponse({ project }, existing ? 200 : 201);
  } catch (error) {
    console.error("Could not save a showcase project for the signed-in user.", error);
    return projectApiResponse(
      { error: "Your showcase project could not be saved to your account." },
      500,
    );
  }
}
