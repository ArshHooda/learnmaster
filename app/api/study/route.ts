import { readStudy, updateStudy } from "@/src/server";

const headers = { "Cache-Control": "no-store" };

function storageError() {
	return Response.json({ error: "Cannot access study.json. Check permissions, file format and schema version before retrying." }, { status: 500, headers });
}

export function GET() {
	try { return Response.json(readStudy(), { headers }); }
	catch { return storageError(); }
}

export async function POST(request: Request) {
	if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
		return Response.json({ error: "Send study changes as application/json." }, { status: 415, headers });
	const data = await request.json().catch(() => null);
	try {
		const result = updateStudy(data);
		return Response.json(result, { status: result.status, headers });
	} catch { return storageError(); }
}
