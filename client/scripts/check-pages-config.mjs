// Pages supplies this as a build environment variable.
try {
  const url = new URL(process.env.VITE_MEDIA_BASE_URL ?? "");
  if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash || url.username || url.password) throw new Error();
} catch {
  console.error("Set VITE_MEDIA_BASE_URL to the HTTPS origin of your R2 custom domain before building for Pages.");
  process.exit(1);
}
