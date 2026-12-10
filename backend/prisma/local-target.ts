export function localDatabaseUrl(
  kind: "dev" | "test",
  value: string | undefined,
) {
  const url = URL.parse(value ?? "");
  if (
    process.env.NODE_ENV === "production" ||
    !url ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.pathname !== `/eventcraft_${kind}` ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      `Expected a loopback PostgreSQL URL for eventcraft_${kind} with no query or fragment in a non-production environment.`,
    );
  }
  return url.toString();
}
