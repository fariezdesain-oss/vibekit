import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/schemas/auth";

describe("Auth schemas", () => {
  it("rejects password shorter than 8 characters on register", () => {
    const result = registerSchema.safeParse({
      name: "Budi",
      email: "budi@example.com",
      password: "1234567",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid email on login", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "password123",
    });
    expect(result.success).toBe(false);
  });

  it("accepts valid register input", () => {
    const result = registerSchema.safeParse({
      name: "Budi Santoso",
      email: "budi@example.com",
      password: "password123",
    });
    expect(result.success).toBe(true);
  });
});

