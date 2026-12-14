import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { evaluateAndRecordMuhurta } from '@/modules/muhurta/service';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const date = url.searchParams.get('date') ?? new Date().toISOString().slice(0, 10);
    const latitudeParam = url.searchParams.get('latitude');
    const longitudeParam = url.searchParams.get('longitude');
    const timezone = url.searchParams.get('timezone') ?? 'Asia/Kolkata';
    const ruleSetVersion = url.searchParams.get('ruleSetVersion') ?? 'v1.1.0-extended-choghadiya';

    const db = await getDb();
    const evaluation = await evaluateAndRecordMuhurta(db, {
      date,
      latitude: latitudeParam !== null ? Number(latitudeParam) : 19.076,
      longitude: longitudeParam !== null ? Number(longitudeParam) : 72.8777,
      timezone,
      ruleSetVersion,
    });

    return NextResponse.json({ evaluation });
  } catch (error) {
    return handleApiError(error, 'muhurta.evaluate');
  }
}
