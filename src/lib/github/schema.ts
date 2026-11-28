import { z } from "zod";

/** Shared (client + server) GitHub username validation. */
export const usernameSchema = z
  .string()
  .trim()
  .min(1, "Enter a GitHub username")
  .max(39, "GitHub usernames are at most 39 characters")
  .regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/, "Not a valid GitHub username");
