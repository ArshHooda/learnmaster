import { readStudy, updateStudy } from "@/src/server";

function storageError() {
	return Response.json({ error: "Cannot access study.json. Check permissions, file format and schema version before retrying." }, { status: 500 });
}

export function GET() {
	try { return Response.json(readStudy(), { headers: { "Cache-Control": "no-store" } }); }
	catch { return storageError(); }
}

export async function POST(request: Request) {
	if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
		return new Response(null, { status: 415 });
	const data = await request.json().catch(() => null);
	try {
		const result = updateStudy(data);
		return Response.json(result, { status: result.status });
	} catch { return storageError(); }
}
