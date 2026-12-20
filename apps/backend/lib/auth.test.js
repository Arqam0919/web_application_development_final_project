import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, isAllowedOrigin, validateCredentials, verifyPassword } from "./auth.js";

test("validates and normalizes registration data", () => {
  const result = validateCredentials({
    username: "  Home_User ",
    email: " OWNER@EXAMPLE.COM ",
    displayName: " Home Owner ",
    password: "A-unique-password-123"
  });

  assert.deepEqual(result.value, {
    username: "home_user",
    email: "owner@example.com",
    displayName: "Home Owner",
    password: "A-unique-password-123"
  });
});

test("rejects weak or malformed registration credentials", () => {
  assert.match(validateCredentials({
    username: "x",
    email: "invalid",
    displayName: "A",
    password: "short"
  }).error, /username/i);

  assert.match(validateCredentials({
    username: "homeowner",
    email: "owner@example.com",
    displayName: "Home Owner",
    password: "short"
  }).error, /password/i);
});

test("password hashes verify only the original password", async () => {
  const encoded = await hashPassword("A-unique-password-123");

  assert.equal(await verifyPassword("A-unique-password-123", encoded), true);
  assert.equal(await verifyPassword("another-password", encoded), false);
  assert.equal(await verifyPassword("password", "invalid"), false);
});

test("mutating request origin must match the configured frontend", () => {
  const previous = process.env.FRONTEND_ORIGIN, previousNodeEnv = process.env.NODE_ENV;
  process.env.FRONTEND_ORIGIN = "https://gharshield.example";
  process.env.NODE_ENV = "development";
  try {
    assert.equal(isAllowedOrigin(new Request("https://api.example", {
      headers: { origin: "https://gharshield.example" }
    })), true);
    assert.equal(isAllowedOrigin(new Request("https://api.example", {
      headers: { origin: "https://attacker.example" }
    })), false);
    assert.equal(isAllowedOrigin(new Request("https://api.example")), false);
    process.env.FRONTEND_ORIGIN = "http://localhost:5173";
    assert.equal(isAllowedOrigin(new Request("http://api.example", {
      headers: { origin: "http://127.0.0.1:5173" }
    })), true);
  } finally {
    if (previous === undefined) delete process.env.FRONTEND_ORIGIN;
    else process.env.FRONTEND_ORIGIN = previous;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});
