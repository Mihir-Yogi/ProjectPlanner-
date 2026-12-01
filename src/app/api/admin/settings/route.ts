import { requireAdminApi, requireSameOrigin } from "@/lib/admin-api-utils";
import {
  finishAdminAction,
  startAdminAction,
} from "@/lib/admin-audit";
import { projectApiResponse, readJsonBody } from "@/lib/project-api-utils";
import {
  getSiteSettings,
  parseSiteSettings,
  saveSiteSettings,
} from "@/lib/site-settings";

export async function GET() {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  try {
    return projectApiResponse({
      settings: await getSiteSettings(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  } catch (error) {
    console.error("Could not load admin site settings.", error);
    return projectApiResponse(
      { error: "Site settings could not be loaded." },
      500,
    );
  }
}

export async function PUT(request: Request) {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  const originError = requireSameOrigin(request);
  if (originError) {
    return originError;
  }

  const body = await readJsonBody(request);
  const settings = parseSiteSettings(
    typeof body === "object" && body !== null && "settings" in body
      ? body.settings
      : null,
  );
  if (!settings) {
    return projectApiResponse({ error: "The site settings are invalid." }, 400);
  }

  let actionId: string;
  try {
    actionId = await startAdminAction(
      access.userId,
      "update_site_settings",
      "global",
    );
  } catch (error) {
    console.error("Could not record the admin settings action.", error);
    return projectApiResponse(
      { error: "Site settings cannot be changed because audit logging failed." },
      503,
    );
  }

  try {
    await saveSiteSettings(settings, access.userId);
  } catch (error) {
    try {
      await finishAdminAction(actionId, "failed");
    } catch (auditError) {
      console.error("Could not update the failed admin audit event.", auditError);
    }
    console.error("Could not save admin site settings.", error);
    return projectApiResponse(
      { error: "Site settings could not be saved." },
      500,
    );
  }

  try {
    await finishAdminAction(actionId, "succeeded");
  } catch (error) {
    console.error(
      "Site settings were saved, but their audit event could not be completed.",
      error,
    );
    return projectApiResponse(
      {
        error:
          "Site settings were saved, but audit logging could not be completed. Reload the page to confirm the saved values.",
      },
      503,
    );
  }

  return projectApiResponse({
    settings,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}
