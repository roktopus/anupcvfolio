import { defineCollection, type ImageFunction, z } from 'astro:content';
import { glob } from 'astro/loaders';

export const seoSchemaWithoutImage = z.object({
  title: z.string(),
  description: z.string(),
  type: z.string().optional(),
  keywords: z.string().optional(),
  canonicalUrl: z.string().optional(),
  twitter: z
    .object({
      creator: z.string().optional(),
    })
    .optional(),
  robots: z.string().optional(),
});

const seoSchema = (image: ImageFunction) =>
  z
    .object({
      image: image().optional(),
    })
    .merge(seoSchemaWithoutImage);

const pageCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/pages' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string().optional(),
      seo: seoSchema(image),
    }),
});

const linkCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.yml', base: './src/content/links' }),
  schema: z.object({
    label: z.string(),
    name: z.string(),
    url: z.string(),
  }),
});

const jobCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/jobs' }),
  schema: z.object({
    title: z.string(),
    company: z.string(),
    location: z.string(),
    from: z.number(),
    to: z.number().or(z.enum(['Now'])),
    url: z.string(),
  }),
});

const talkCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/talks' }),
  schema: z.object({
    title: z.string(),
    year: z.number(),
    event: z.string(),
    location: z.string(),
    url: z.string(),
  }),
});

const postTopicSchema = z.enum([
  'Engineering',
  'Product',
  'XR / 3D Web',
  'Music',
  'Travel',
  'Science',
  'Philosophy',
]);

const postCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/posts' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        date: z.coerce.date().optional(),
        category: postTopicSchema.optional(),
        image: image().optional(),
        hero: z.boolean().optional(),
        seo: seoSchema(image).optional(),
        // Alternate frontmatter keys (legacy / external posts)
        pubDate: z.coerce.date().optional(),
        heroImage: image().optional(),
        tags: z.array(z.string()).optional(),
        description: z.string().optional(),
        author: z.string().optional(),
        draft: z.boolean().optional(),
      })
      .transform((data) => {
        const resolvedDate = data.date ?? data.pubDate;
        if (!resolvedDate) {
          throw new Error(
            `Post "${data.title}" needs a \`date\` or \`pubDate\` field.`,
          );
        }
        const resolvedImage = data.image ?? data.heroImage;
        const resolvedSeo =
          data.seo ??
          ({
            title: data.title,
            description: data.description ?? '',
            type: 'article',
            keywords: data.tags?.join(', '),
            image: resolvedImage,
          } as any);

        return {
          ...data,
          date: resolvedDate,
          image: resolvedImage,
          seo: resolvedSeo,
        };
      }),
});

const companyCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.yml', base: './src/content/companies' }),
  schema: z.object({
    name: z.string(),
    url: z.string(),
    logo: z.string(),
    order: z.number(),
  }),
});

const skillCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.yml', base: './src/content/skills' }),
  schema: z.object({
    name: z.string(),
    category: z.string(),
    icon: z.string(),
    url: z.string().optional(),
    order: z.number(),
  }),
});

const certificationCollection = defineCollection({
  loader: glob({
    pattern: '**/[^_]*.yml',
    base: './src/content/certifications',
  }),
  schema: z.object({
    name: z.string(),
    icon: z.string(),
    order: z.number(),
  }),
});

export const collections = {
  pages: pageCollection,
  links: linkCollection,
  jobs: jobCollection,
  talks: talkCollection,
  posts: postCollection,
  companies: companyCollection,
  skills: skillCollection,
  certifications: certificationCollection,
};
