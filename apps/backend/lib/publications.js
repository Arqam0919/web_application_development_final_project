const contentTypes = new Set(["post", "event"]);
const publicationStatuses = new Set(["draft", "published", "archived"]);

function slugify(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 200);
}

function normalizeDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return undefined;
  return date.toISOString().slice(0, 19).replace("T", " ");
}

export function validatePublication(input, { allowStatus = true } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Provide a valid post or event." };
  }

  const contentType = String(input.content_type || "");
  const title = String(input.title || "").trim();
  const slug = slugify(input.slug || title);
  const summary = String(input.summary || "").trim();
  const body = String(input.body || "").trim();
  const imageUrl = String(input.image_url || "").trim();
  const status = allowStatus ? String(input.status || "draft") : "draft";
  const eventStart = normalizeDateTime(input.event_start_at);
  const eventEnd = normalizeDateTime(input.event_end_at);

  if (!contentTypes.has(contentType)) return { error: "Choose either a post or an event." };
  if (title.length < 3 || title.length > 180) return { error: "Title must be between 3 and 180 characters." };
  if (!slug || slug.length > 200) return { error: "Enter a valid URL slug." };
  if (summary.length < 10 || summary.length > 500) return { error: "Summary must be between 10 and 500 characters." };
  if (body.length < 20 || body.length > 20000) return { error: "Body must be between 20 and 20,000 characters." };
  if (!publicationStatuses.has(status)) return { error: "Choose draft, published, or archived status." };
  if (imageUrl) {
    try {
      if (new URL(imageUrl).protocol !== "https:" || imageUrl.length > 2048) {
        return { error: "Cover image must use a secure HTTPS URL." };
      }
    } catch {
      return { error: "Enter a valid cover image URL." };
    }
  }
  if (eventStart === undefined || eventEnd === undefined) {
    return { error: "Enter valid event start and end dates." };
  }
  if (contentType === "event" && !eventStart) {
    return { error: "An event start date is required." };
  }
  if (eventEnd && eventStart && new Date(eventEnd).getTime() <= new Date(eventStart).getTime()) {
    return { error: "Event end date must be after its start date." };
  }

  return {
    value: {
      content_type: contentType,
      title,
      slug,
      summary,
      body,
      image_url: imageUrl || null,
      status,
      event_start_at: contentType === "event" ? eventStart : null,
      event_end_at: contentType === "event" ? eventEnd : null
    }
  };
}
