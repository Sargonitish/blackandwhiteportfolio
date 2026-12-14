import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    year: z.string(),
    date: z.coerce.date(),
    role: z.string(),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    repoUrl: z.string().optional(),
    liveUrl: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects };
