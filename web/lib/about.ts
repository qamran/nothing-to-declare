import type { Metadata } from "next";

export const SITE = "https://nothing-to-declare.vercel.app";
export const REPOSITORY = "https://github.com/qamran/nothing-to-declare";
const NAME = "Nothing to Declare";

/** The title, description and share image of a page. Without a page name, it is the home page. */
export function about(page: string | null, description: string): Metadata {
  const title = page ? `${page}, ${NAME}` : NAME;
  return {
    title,
    description,
    openGraph: { title, description, siteName: NAME, images: ["/opengraph-image"] },
    twitter: { card: "summary_large_image" },
  };
}
