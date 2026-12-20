import test from "node:test";
import assert from "node:assert/strict";
import { validatePublication } from "./publications.js";

const post = {
  content_type: "post",
  title: "Protecting your home",
  summary: "A useful guide to organizing home protection information.",
  body: "Keep policy documents and property records together so your household can find them when needed.",
  status: "draft"
};

test("normalizes publication slugs and accepts secure cover images", () => {
  const result = validatePublication({ ...post, title: "Home Safety & Care", image_url: "https://images.example.com/home.jpg" });
  assert.equal(result.value.slug, "home-safety-care");
  assert.equal(result.value.image_url, "https://images.example.com/home.jpg");
});

test("requires valid HTTPS images and event dates", () => {
  assert.match(validatePublication({ ...post, image_url: "javascript:alert(1)" }).error, /https/i);
  assert.match(validatePublication({ ...post, content_type: "event" }).error, /start date/i);
  assert.match(
    validatePublication({
      ...post,
      content_type: "event",
      event_start_at: "2027-01-03T10:00:00.000Z",
      event_end_at: "2027-01-03T09:00:00.000Z"
    }).error,
    /after its start/i
  );
});

test("validates publication content and status", () => {
  assert.match(validatePublication({ ...post, title: "No" }).error, /title/i);
  assert.match(validatePublication({ ...post, status: "deleted" }).error, /status/i);
  assert.equal(validatePublication({ ...post }, { allowStatus: false }).value.status, "draft");
});
