import arcjet, { createMiddleware, detectBot, shield } from "@arcjet/next";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/account(.*)",
  "/accounts(.*)",
  "/transaction(.*)",
  "/transactions(.*)",
  "/budget(.*)",
  "/chat(.*)",
  "/api/chat(.*)",
  "/api/voice(.*)",
]);

// Create Arcjet middleware only if API key is provided
let aj = null;
if (process.env.ARCJET_KEY && process.env.ARCJET_KEY !== "placeholder") {
  aj = arcjet({
    key: process.env.ARCJET_KEY,
    rules: [
      shield({
        mode: "LIVE",
      }),
      detectBot({
        mode: "LIVE",
        allow: [
          "CATEGORY:SEARCH_ENGINE",
          "GO_HTTP",
        ],
      }),
    ],
  });
}

// Create base Clerk middleware - now that we have proper API keys
const clerk = clerkMiddleware(async (auth, req) => {
  const { userId } = await auth();

  if (!userId && isProtectedRoute(req)) {
    return NextResponse.redirect(new URL("/sign-in", req.url));
  }

  return NextResponse.next();
});

// Export middleware based on what's available
let middleware;
if (aj && clerk) {
  middleware = createMiddleware(aj, clerk);
} else if (clerk) {
  middleware = clerk;
} else if (aj) {
  middleware = aj;
} else {
  // No middleware - just pass through
  middleware = function middleware(req) {
    return NextResponse.next();
  };
}

export default middleware;

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
