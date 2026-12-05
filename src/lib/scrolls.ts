import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import { formatDate } from '@/lib/utils';
import {
    getPostCategory,
    extractYouTubeId,
    extractFirstYouTubeUrl,
    type Topic,
} from '@/lib/post-meta';

export type Scroll = {
    id: string;
    title: string;
    url: string;
    date: Date;
    iso: string;
    year: number;
    dateText: string;
    minutes: number;
    readingText: string;
    excerpt: string;
    category: Topic;
    type: 'article' | 'video';
    youtubeId: string | null;
    thumbSrc: string | null;
    thumbSrcSet: string | null;
    portraitSrc: string | null;
    /** 0 is the oldest scroll; the ridge runs west to east in this order. */
    order: number;
};

/** MDX source inlined at build time (no runtime fs, safe for static + CI). */
const mdxSources = import.meta.glob('../content/posts/**/index.mdx', {
    eager: true,
    query: '?raw',
    import: 'default',
}) as Record<string, string>;

const mdxById: Record<string, string> = {};
for (const [key, source] of Object.entries(mdxSources)) {
    const m = key.replace(/\\/g, '/').match(/content\/posts\/(.+)\/index\.mdx$/);
    if (m?.[1]) mdxById[m[1]] = source;
}

function estimateMinutes(mdx: string): number {
    if (!mdx) return 1;
    const text = mdx
        .replace(/^---[\s\S]*?---/, ' ')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/~~~[\s\S]*?~~~/g, ' ')
        .replace(/`[^`]*`/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/<[^>]+>/g, ' ')
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/[#>*_~\-|`]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const words = text ? text.split(' ').filter(Boolean).length : 0;
    return Math.max(1, Math.round(words / 200));
}

function makeExcerpt(raw: string | undefined, max = 160): string {
    if (!raw) return '';
    let text = raw.replace(/https?:\/\/\S+/g, '').trim();
    if (text.length > max) text = text.slice(0, max).replace(/\s+\S*$/, '') + '…';
    return text;
}

let cache: Promise<Scroll[]> | null = null;

async function build(): Promise<Scroll[]> {
    const posts = (await getCollection('posts')).sort(
        (a, b) => a.data.date.getTime() - b.data.date.getTime()
    );

    return Promise.all(
        posts.map(async (post, order) => {
            const mdx = mdxById[post.id] ?? '';
            const ytUrl = extractFirstYouTubeUrl(mdx);
            const youtubeId = ytUrl ? extractYouTubeId(ytUrl) : null;
            const type: Scroll['type'] = youtubeId ? 'video' : 'article';
            const minutes = estimateMinutes(mdx);

            let thumbSrc: string | null = null;
            let thumbSrcSet: string | null = null;
            let portraitSrc: string | null = null;
            if (post.data.image) {
                const [w480, w960, tiny] = await Promise.all([
                    getImage({ src: post.data.image, format: 'webp', width: 480, height: 270, quality: 78 }),
                    getImage({ src: post.data.image, format: 'webp', width: 960, height: 540, quality: 78 }),
                    getImage({ src: post.data.image, format: 'png', width: 80, height: 45 }),
                ]);
                thumbSrc = w960.src;
                thumbSrcSet = `${w480.src} 480w, ${w960.src} 960w`;
                portraitSrc = tiny.src;
            } else if (youtubeId) {
                thumbSrc = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
                portraitSrc = `https://img.youtube.com/vi/${youtubeId}/default.jpg`;
            }

            return {
                id: post.id,
                title: post.data.title,
                url: `/writing/${post.id}/`,
                date: post.data.date,
                iso: post.data.date.toISOString(),
                year: post.data.date.getUTCFullYear(),
                dateText: formatDate(post.data.date),
                minutes,
                readingText: type === 'video' ? 'Video' : `${minutes} min read`,
                excerpt: makeExcerpt(post.data.seo?.description),
                category: getPostCategory(post),
                type,
                youtubeId,
                thumbSrc,
                thumbSrcSet,
                portraitSrc,
                order,
            } satisfies Scroll;
        })
    );
}

/** Every scroll, oldest first. */
export function getScrolls(): Promise<Scroll[]> {
    cache ??= build();
    return cache;
}
