"use client";

import { lazy, Suspense } from "react";

const MeasuredArticleLink = lazy(() => import("./MeasuredArticleLink"));

// Only pages that render a measured link need its SDK. Keep the destination
// available from server HTML and during hydration of this boundary.
export default function ArticleLinkBoundary({ href, measurement, children }) {
  return <Suspense fallback={<a href={href}>{children}</a>}>
    <MeasuredArticleLink href={href} measurement={measurement}>{children}</MeasuredArticleLink>
  </Suspense>;
}
