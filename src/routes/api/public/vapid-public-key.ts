import { createFileRoute } from "@tanstack/react-router";

/**
 * Returns the server's VAPID public key so the client and the Service
 * Worker subscribe with the exact same key the backend uses to sign push
 * JWTs. Public by design — VAPID public keys are not secret.
 */
export const Route = createFileRoute("/api/public/vapid-public-key")({
  server: {
    handlers: {
      GET: async () => {
        const key = process.env.VAPID_PUBLIC_KEY;
        if (!key) {
          return new Response(JSON.stringify({ ok: false, error: "vapid_missing" }), {
            status: 500,
            headers: { "content-type": "application/json" },
          });
        }
        return Response.json({ ok: true, key });
      },
    },
  },
});