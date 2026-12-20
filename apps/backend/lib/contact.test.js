import test from "node:test";
import assert from "node:assert/strict";
import { validateContactInquiry } from "./contact.js";

test("accepts a complete contact inquiry and trims whitespace", () => {
  const result = validateContactInquiry({
    name: "  Sam Homeowner ",
    email: " sam@example.com ",
    topic: "Help with a claim",
    message: "  I need help understanding my next step.  "
  });

  assert.deepEqual(result, {
    value: {
      name: "Sam Homeowner",
      email: "sam@example.com",
      topic: "Help with a claim",
      message: "I need help understanding my next step."
    }
  });
});

test("rejects malformed or out-of-range contact inquiries", () => {
  assert.match(validateContactInquiry(null).error, /valid contact request/i);
  assert.match(
    validateContactInquiry({
      name: "A",
      email: "not-an-email",
      topic: "Unlisted",
      message: "Too short"
    }).error,
    /name between/i
  );
  assert.match(
    validateContactInquiry({
      name: "Sam",
      email: "not-an-email",
      topic: "Help with a claim",
      message: "A sufficiently long message."
    }).error,
    /valid email/i
  );
});
