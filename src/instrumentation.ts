export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { verifyStartup } = await import("./data/startup");
    await verifyStartup();
  }
}
