import { checkDatabaseConnection } from "../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await checkDatabaseConnection();

    return Response.json({
      api: "online",
      database: "online",
      engine: "mysql",
      checkedAt: new Date().toISOString()
    });
  } catch (error) {
    const configured = error.code !== "DB_CONFIG_MISSING";
    console.error(
      `[health] MySQL probe failed (${error.code || "unknown error"}).`
    );

    return Response.json(
      {
        api: "online",
        database: configured ? "offline" : "unconfigured",
        engine: "mysql",
        message: configured
          ? "MySQL is unavailable or its connection settings are invalid."
          : "Copy apps/backend/.env.example to apps/backend/.env.local and configure the MySQL settings.",
        checkedAt: new Date().toISOString()
      },
      { status: 503 }
    );
  }
}
