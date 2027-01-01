import { readStudy, updateStudy } from "@/src/server";

export function GET() {
	return Response.json(readStudy(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
	if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
		return new Response(null, { status: 415 });
	const result = updateStudy(await request.json().catch(() => null));
	return Response.json(result, { status: result.status });
}
