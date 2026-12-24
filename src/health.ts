/** The commit the Worker was deployed from; `scripts/deploy.mjs` writes it in. */
declare const __COMMIT__: string | undefined;

/** Says the Worker answers, and which commit it runs when the deploy said. */
export function health(): Response {
  return Response.json(
    {
      status: "ok",
      ...(typeof __COMMIT__ === "string" ? { commit: __COMMIT__ } : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
