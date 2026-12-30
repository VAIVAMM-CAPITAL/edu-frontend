import type { NextConfig } from "next";

const liveVideoEnabled = process.env.NEXT_PUBLIC_LIVE_CLASSES_ENABLED === "true";
const localLiveVideo = process.env.NODE_ENV === "development" && liveVideoEnabled;

const ContentSecurityPolicy = [
    "default-src 'self'",
    // Next.js inlines React hydration scripts; unsafe-inline is required without nonces.
    `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://accounts.google.com https://checkout.razorpay.com https://cdn.razorpay.com`,
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    // Google One Tap overlay, Razorpay checkout overlay, Bunny Stream video player.
    "frame-src 'self' https://accounts.google.com https://checkout.razorpay.com https://iframe.mediadelivery.net https://player.mediadelivery.net https://www.tradingview-widget.com https://www.youtube.com https://www.youtube-nocookie.com https://js.stripe.com https://api.razorpay.com",
    "frame-ancestors 'self'",
    // /api/* is same-origin via Next.js rewrites; Razorpay/Google need direct connect.
    `connect-src 'self' https://accounts.google.com https://*.razorpay.com https://*.bunnycdn.com https://video.bunnycdn.com https://vitals.vercel-insights.com wss:${localLiveVideo ? " ws://127.0.0.1:7880 http://127.0.0.1:7880" : ""}`,
    "media-src 'self' blob: https:",
    "worker-src 'self' blob:",
    "form-action 'self' https://checkout.razorpay.com https://api.razorpay.com https://checkout.stripe.com",
    "base-uri 'self'",
].join("; ");

const nextConfig: NextConfig = {
    experimental: {
        serverActions: {
            bodySizeLimit: "50mb",
        },
    },
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "**",
            },
        ],
    },
    async rewrites() {
        const backendBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
        return [
            {
                source: "/api/:path*",
                destination: `${backendBase}/:path*`,
            },
        ];
    },
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    {
                        key: "X-DNS-Prefetch-Control",
                        value: "on",
                    },
                    {
                        key: "Strict-Transport-Security",
                        value: "max-age=63072000; includeSubDomains; preload",
                    },
                    {
                        key: "X-Content-Type-Options",
                        value: "nosniff",
                    },
                    {
                        key: "X-Frame-Options",
                        value: "SAMEORIGIN",
                    },
                    {
                        key: "Content-Security-Policy",
                        value: ContentSecurityPolicy,
                    },
                    {
                        key: "Referrer-Policy",
                        value: process.env.NODE_ENV === "development" ? "no-referrer-when-downgrade" : "strict-origin-when-cross-origin",
                    },
                    {
                        key: "Permissions-Policy",
                        value: liveVideoEnabled
                            ? "camera=(self), microphone=(self), display-capture=(self), geolocation=()"
                            : "camera=(), microphone=(), geolocation=()",
                    },
                ],
            },
            {
                source: "/sitemap.xml",
                headers: [
                    {
                        key: "Content-Type",
                        value: "application/xml",
                    },
                    {
                        key: "Cache-Control",
                        value: "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
                    },
                ],
            },
            {
                source: "/robots.txt",
                headers: [
                    {
                        key: "Content-Type",
                        value: "text/plain",
                    },
                    {
                        key: "Cache-Control",
                        value: "public, max-age=86400",
                    },
                ],
            },
        ];
    },
    async redirects() {
        return [
            {
                source: "/home",
                destination: "/",
                permanent: true,
            },
            { source: "/leadership", destination: "/about", permanent: false },
            { source: "/events", destination: "/", permanent: false },
            { source: "/spotlight", destination: "/about", permanent: false },
        ];
    },
};
export default nextConfig;
