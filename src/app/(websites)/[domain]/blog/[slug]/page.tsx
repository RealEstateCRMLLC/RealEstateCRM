import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { SITE_URL, DEFAULT_OG_IMAGE } from '@/lib/site-url';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

// v0.67.108: per-post metadata + self-canonical (live-measured gap — the blog
// surfaces shipped the root layout's generic tags and zero canonical/og:url).
// Mirrors the page's own lookup; Next runs metadata and body as separate renders,
// so this is one extra cheap findFirst per view — accepted over a caching layer.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string; slug: string }>;
}): Promise<Metadata> {
  const { domain, slug } = await params;
  const tenantSite = await prisma.landingPage.findFirst({
    where: {
      OR: [{ customDomain: domain }, { subdomain: domain }, { slug: domain }],
    },
  });
  if (!tenantSite) return {};
  const post = await prisma.blogPost.findFirst({
    where: { slug, workspaceId: tenantSite.workspaceId, isPublished: true },
    select: { title: true, content: true, imageUrl: true },
  });
  if (!post) return {};
  const url = `${SITE_URL}/${domain}/blog/${slug}`;
  // No excerpt field in the schema — derive a plain-text description from content.
  const description = post.content.replace(/\s+/g, ' ').trim().slice(0, 160);
  return {
    title: `${post.title} — ${tenantSite.title}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: post.title,
      description,
      type: 'article',
      url,
      // Prefer the post's own image when it has one (schema: imageUrl); the
      // branded default keeps summary_large_image cards valid otherwise.
      images: [post.imageUrl || DEFAULT_OG_IMAGE],
    },
  };
}

export default async function TenantBlogPostPage({
  params,
}: {
  params: Promise<{ domain: string; slug: string }>;
}) {
  const { domain, slug } = await params;

  const tenantSite = await prisma.landingPage.findFirst({
    where: {
      OR: [{ customDomain: domain }, { subdomain: domain }, { slug: domain }],
    },
  });

  if (!tenantSite) {
    notFound();
  }

  const post = await prisma.blogPost.findFirst({
    where: {
      slug: slug,
      workspaceId: tenantSite.workspaceId,
      isPublished: true,
    },
    include: { author: { select: { name: true, image: true } } },
  });

  if (!post) {
    notFound();
  }

  return (
    <article className="max-w-4xl mx-auto py-16 px-6">
      <div className="mb-8">
        {/* Domain-scoped target: a bare /blog yanks the reader off their tenant
            site to the root (404 or another tenant's catch-all). This page runs
            under (websites)/[domain], so the index lives at /{domain}/blog. */}
        <Link
          href={`/${domain}/blog`}
          className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Blog
        </Link>
      </div>

      <header className="mb-12 text-center space-y-6">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight">{post.title}</h1>

        <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
              {post.author?.image ? (
                <img
                  src={post.author.image}
                  alt={post.author.name || 'Author'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-primary text-[10px] font-bold">
                  {post.author?.name?.charAt(0) || 'A'}
                </span>
              )}
            </div>
            <span className="font-semibold text-foreground">{post.author?.name || 'Agent'}</span>
          </div>
          <span>•</span>
          <time dateTime={post.createdAt.toISOString()}>
            {new Date(post.createdAt).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </time>
        </div>
      </header>

      {post.imageUrl && (
        <div className="aspect-[21/9] w-full bg-muted rounded-3xl overflow-hidden mb-12 border border-border shadow-xl">
          <img src={post.imageUrl} alt={post.title} className="w-full h-full object-cover" />
        </div>
      )}

      <div className="prose prose-lg dark:prose-invert prose-primary mx-auto max-w-3xl leading-relaxed">
        {/* In a production scenario, you would parse the markdown or HTML securely here. */}
        {/* For this MVP, we render raw text with simple line breaks. */}
        {post.content.split('\n').map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}
