"use client";

import Image from "next/image";
import { useUser } from "@clerk/nextjs";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { WorkspaceLoading } from "@/components/workspace-loading";
import {
  isHttpUrl,
  isShowcaseProjectDraft,
  type ShowcaseLink,
  type ShowcaseProject,
  type ShowcaseProjectDraft,
} from "@/lib/showcase-schema";
import {
  deleteShowcaseProject,
  getShowcaseProjects,
  saveShowcaseProject,
} from "@/lib/showcase-storage";
import {
  deleteSyncedShowcaseProject,
  getSyncedShowcaseProjects,
  saveSyncedShowcaseProject,
} from "@/lib/showcase-sync";
import styles from "./page.module.css";

type ShowcaseFormLink = ShowcaseLink;

type ShowcaseFormState = {
  title: string;
  description: string;
  imageDataUrl: string | null;
  liveUrl: string;
  links: ShowcaseFormLink[];
};

const MAX_LINKS = 8;
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const MAX_COMPRESSED_IMAGE_BYTES = 750 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function createEmptyForm(): ShowcaseFormState {
  return {
    title: "",
    description: "",
    imageDataUrl: null,
    liveUrl: "",
    links: [],
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong while managing sample projects.";
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("The project image could not be prepared."));
      }
    };
    reader.onerror = () =>
      reject(new Error("The project image could not be read."));
    reader.readAsDataURL(blob);
  });
}

async function compressProjectImage(file: File): Promise<string> {
  if (!SUPPORTED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP image.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Choose an image smaller than 12 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const loadedImage = new window.Image();
      loadedImage.onload = () => resolve(loadedImage);
      loadedImage.onerror = () =>
        reject(new Error("The selected image could not be opened."));
      loadedImage.src = objectUrl;
    });
    if (image.naturalWidth === 0 || image.naturalHeight === 0) {
      throw new Error("The selected image has no usable dimensions.");
    }
    const canvas = document.createElement("canvas");

    for (const maximumEdge of [1600, 1200, 960]) {
      const scale = Math.min(
        1,
        maximumEdge / Math.max(image.naturalWidth, image.naturalHeight),
      );
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Image resizing is not available in this browser.");
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.8, 0.68, 0.56]) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, "image/jpeg", quality);
        });
        if (!blob) {
          throw new Error("The selected image could not be compressed.");
        }
        if (blob.size <= MAX_COMPRESSED_IMAGE_BYTES) {
          return readBlobAsDataUrl(blob);
        }
      }
    }

    throw new Error(
      "This image is still too large after resizing. Choose a smaller image.",
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function ShowcasePage() {
  const { isLoaded, isSignedIn } = useUser();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [projects, setProjects] = useState<ShowcaseProject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [form, setForm] = useState<ShowcaseFormState>(createEmptyForm);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let active = true;
    async function loadProjects() {
      setIsLoading(true);
      setPageError("");
      try {
        const savedProjects = isSignedIn
          ? await getSyncedShowcaseProjects()
          : getShowcaseProjects();
        if (active) {
          setProjects(savedProjects);
        }
      } catch (loadError) {
        if (active) {
          setProjects([]);
          setPageError(getErrorMessage(loadError));
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadProjects();
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn]);

  function resetForm() {
    setForm(createEmptyForm());
    setEditingProjectId(null);
    setFormError("");
    setIsFormOpen(false);
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  }

  function startNewProject() {
    setForm(createEmptyForm());
    setEditingProjectId(null);
    setFormError("");
    setNotice("");
    setIsFormOpen(true);
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  }

  function editProject(project: ShowcaseProject) {
    setForm({
      title: project.title,
      description: project.description,
      imageDataUrl: project.imageDataUrl,
      liveUrl: project.liveUrl,
      links: project.links.map((link) => ({ ...link })),
    });
    setEditingProjectId(project.id);
    setFormError("");
    setNotice("");
    setIsFormOpen(true);
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  }

  async function handleImageChange(file: File | undefined) {
    if (!file) {
      return;
    }

    setIsProcessingImage(true);
    setFormError("");
    try {
      const imageDataUrl = await compressProjectImage(file);
      setForm((current) => ({ ...current, imageDataUrl }));
    } catch (imageError) {
      setFormError(getErrorMessage(imageError));
    } finally {
      setIsProcessingImage(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const incompleteLink = form.links.some(
      (link) => (link.label.trim() || link.url.trim()) && (
        !link.label.trim() || !isHttpUrl(link.url.trim())
      ),
    );
    if (incompleteLink) {
      setFormError("Give each extra link a label and a valid http or https URL.");
      return;
    }

    const draft: ShowcaseProjectDraft = {
      title: form.title.trim(),
      description: form.description.trim(),
      imageDataUrl: form.imageDataUrl,
      liveUrl: form.liveUrl.trim(),
      links: form.links
        .filter((link) => link.label.trim() && link.url.trim())
        .map((link) => ({
          label: link.label.trim(),
          url: link.url.trim(),
        })),
    };
    if (!isShowcaseProjectDraft(draft)) {
      setFormError(
        "Check the project title, description, live URL, and extra links.",
      );
      return;
    }

    setIsSaving(true);
    try {
      const savedProject = isSignedIn
        ? await saveSyncedShowcaseProject(
            draft,
            editingProjectId ?? undefined,
          )
        : saveShowcaseProject(draft, editingProjectId ?? undefined);
      setProjects((current) =>
        [savedProject, ...current.filter((project) => project.id !== savedProject.id)]
          .sort(
            (first, second) =>
              Date.parse(second.updatedAt) - Date.parse(first.updatedAt),
          ),
      );
      setNotice(
        editingProjectId ? "Showcase project updated." : "Showcase project added.",
      );
      resetForm();
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  }

  async function removeProject(project: ShowcaseProject) {
    const confirmed = window.confirm(
      `Remove "${project.title}" from your sample projects?`,
    );
    if (!confirmed) {
      return;
    }

    setDeletingProjectId(project.id);
    setPageError("");
    try {
      if (isSignedIn) {
        await deleteSyncedShowcaseProject(project.id);
      } else {
        deleteShowcaseProject(project.id);
      }
      setProjects((current) =>
        current.filter((savedProject) => savedProject.id !== project.id),
      );
      if (editingProjectId === project.id) {
        resetForm();
      }
      setNotice("Showcase project removed.");
    } catch (deleteError) {
      setPageError(getErrorMessage(deleteError));
    } finally {
      setDeletingProjectId(null);
    }
  }

  function updateLink(
    index: number,
    field: keyof ShowcaseFormLink,
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      links: current.links.map((link, linkIndex) =>
        linkIndex === index ? { ...link, [field]: value } : link,
      ),
    }));
  }

  if (!isLoaded || isLoading) {
    return <WorkspaceLoading variant="showcase" includeShell={false} />;
  }

  return (
    <div className={styles.content}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Your work</p>
          <h1>Sample projects</h1>
          <p className={styles.pageDescription}>
            Add projects you have built and share their live demos and links.
          </p>
        </div>
        <button
          className={styles.createButton}
          type="button"
          disabled={isSaving || isProcessingImage}
          aria-expanded={isFormOpen}
          aria-controls="showcase-project-form"
          onClick={isFormOpen ? resetForm : startNewProject}
        >
          <span aria-hidden="true">{isFormOpen ? "−" : "+"}</span>
          {isFormOpen ? "Close form" : "Add a project"}
        </button>
      </header>

      <div className={styles.listHeading}>
        <div>
          <p className={styles.eyebrow}>Project gallery</p>
          <h2>Projects you have made</h2>
        </div>
        <span className={styles.projectCount}>
          {projects.length} {projects.length === 1 ? "project" : "projects"}
        </span>
      </div>

      {pageError && (
        <p className={styles.errorMessage} role="alert">
          {pageError}
        </p>
      )}
      {notice && (
        <p className={styles.successMessage} role="status">
          {notice}
        </p>
      )}

      {isFormOpen && (
        <section
          className={styles.formPanel}
          id="showcase-project-form"
          aria-labelledby="showcase-form-title"
        >
          <div className={styles.formHeading}>
            <p className={styles.eyebrow}>
              {editingProjectId ? "Edit project" : "New project"}
            </p>
            <h2 id="showcase-form-title">
              {editingProjectId ? "Update your project" : "Add to your showcase"}
            </h2>
          </div>
          <form className={styles.projectForm} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span>Project title</span>
              <input
                autoComplete="off"
                maxLength={120}
                name="title"
                placeholder="e.g. Local market ordering app"
                required
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
              />
            </label>

            <label className={styles.field}>
              <span>Description</span>
              <textarea
                maxLength={2000}
                name="description"
                placeholder="What did you build, and what does it do?"
                required
                rows={4}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </label>

            <label className={styles.field}>
              <span>Live project link</span>
              <input
                autoComplete="url"
                maxLength={2048}
                name="liveUrl"
                placeholder="https://your-project.com"
                required
                type="url"
                value={form.liveUrl}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    liveUrl: event.target.value,
                  }))
                }
              />
              <small>Cards open this link in a new tab.</small>
            </label>

            <div className={styles.imageField}>
              <div className={styles.imageFieldHeading}>
                <label htmlFor="project-image">Project image</label>
                <span>Optional cover image</span>
              </div>
              <input
                accept="image/jpeg,image/png,image/webp"
                disabled={isProcessingImage || isSaving}
                id="project-image"
                ref={imageInputRef}
                type="file"
                onChange={(event) =>
                  void handleImageChange(event.currentTarget.files?.[0])
                }
              />
              <p className={styles.fieldHint}>
                JPEG, PNG, or WebP. Images are resized before saving.
              </p>
              {isProcessingImage && (
                <p className={styles.fieldHint} role="status">
                  Preparing image...
                </p>
              )}
              {form.imageDataUrl && (
                <div className={styles.imagePreview}>
                  <Image
                    alt="Selected project preview"
                    fill
                    sizes="(max-width: 720px) 100vw, 520px"
                    src={form.imageDataUrl}
                    unoptimized
                  />
                  <button
                    className={styles.removeImageButton}
                    type="button"
                    disabled={isSaving || isProcessingImage}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        imageDataUrl: null,
                      }))
                    }
                  >
                    Remove image
                  </button>
                </div>
              )}
            </div>

            <fieldset className={styles.linksFieldset}>
              <legend>Other links</legend>
              <p className={styles.fieldHint}>
                Add GitHub, a case study, or any other useful project link.
              </p>
              {form.links.map((link, index) => (
                <div className={styles.extraLinkRow} key={index}>
                  <label className={styles.field}>
                    <span>Link label</span>
                    <input
                      maxLength={60}
                      placeholder="GitHub"
                      value={link.label}
                      onChange={(event) =>
                        updateLink(index, "label", event.target.value)
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span>URL</span>
                    <input
                      maxLength={2048}
                      placeholder="https://github.com/..."
                      type="url"
                      value={link.url}
                      onChange={(event) =>
                        updateLink(index, "url", event.target.value)
                      }
                    />
                  </label>
                  <button
                    className={styles.removeLinkButton}
                    type="button"
                    aria-label={`Remove link ${index + 1}`}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        links: current.links.filter(
                          (_, linkIndex) => linkIndex !== index,
                        ),
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                className={styles.addLinkButton}
                disabled={form.links.length >= MAX_LINKS}
                type="button"
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    links: [...current.links, { label: "", url: "" }],
                  }))
                }
              >
                + Add another link
              </button>
            </fieldset>

            {formError && (
              <p className={styles.errorMessage} role="alert">
                {formError}
              </p>
            )}
            <div className={styles.formActions}>
              <button
                className={styles.cancelButton}
                type="button"
                disabled={isSaving || isProcessingImage}
                onClick={resetForm}
              >
                Cancel
              </button>
              <button
                className={styles.saveButton}
                disabled={isSaving || isProcessingImage}
                type="submit"
              >
                {isSaving
                  ? "Saving..."
                  : editingProjectId
                    ? "Save changes"
                    : "Add project"}
              </button>
            </div>
          </form>
        </section>
      )}

      {projects.length === 0 && !pageError && !isFormOpen ? (
        <section className={styles.emptyState}>
          <p className={styles.eyebrow}>Your gallery starts here</p>
          <h2>No sample projects yet</h2>
          <p>
            Add a project you have built, include its live link, and keep your
            GitHub or other project links together.
          </p>
          {!isFormOpen && (
            <button
              className={styles.saveButton}
              type="button"
              onClick={startNewProject}
            >
              Add your first project
            </button>
          )}
        </section>
      ) : projects.length > 0 ? (
        <section className={styles.projectGrid} aria-label="Sample project cards">
          {projects.map((project) => (
            <article className={styles.projectCard} key={project.id}>
              <a
                className={styles.projectMainLink}
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${project.title} in a new tab`}
              >
                <div
                  className={`${styles.cardImage} ${
                    project.imageDataUrl ? "" : styles.cardImagePlaceholder
                  }`}
                >
                  {project.imageDataUrl ? (
                    <Image
                      alt={`${project.title} preview`}
                      fill
                      sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 33vw"
                      src={project.imageDataUrl}
                      unoptimized
                    />
                  ) : (
                    <div className={styles.imagePlaceholder}>
                      <span aria-hidden="true">Project</span>
                      <small>No image added</small>
                    </div>
                  )}
                </div>
                <div className={styles.cardCopy}>
                  <div className={styles.cardTitleRow}>
                    <h3>{project.title}</h3>
                    <span aria-hidden="true">↗</span>
                  </div>
                  <p>{project.description}</p>
                  <span className={styles.liveLinkLabel}>Open live project</span>
                </div>
              </a>
              {project.links.length > 0 && (
                <div className={styles.cardLinks} aria-label="Other project links">
                  {project.links.map((link) => (
                    <a
                      href={link.url}
                      key={`${project.id}-${link.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.label}
                      <span aria-hidden="true">↗</span>
                    </a>
                  ))}
                </div>
              )}
              <div className={styles.cardActions}>
                <button
                  type="button"
                  onClick={() => editProject(project)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={deletingProjectId === project.id}
                  onClick={() => void removeProject(project)}
                >
                  {deletingProjectId === project.id ? "Removing..." : "Remove"}
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      <p className={styles.storageNote}>
        {isSignedIn
          ? "Your sample projects are synced with your account."
          : "Guest sample projects stay in this browser. Signed-in projects sync with your account."}
      </p>
    </div>
  );
}
