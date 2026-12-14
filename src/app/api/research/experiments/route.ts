import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { getSessionUser } from '@/modules/auth/session';
import {
  createAndRunResearchExperiment,
  listResearchExperiments,
} from '@/modules/research-lab/service';

export async function GET() {
  try {
    const db = await getDb();
    const user = await getSessionUser(db);
    const items = await listResearchExperiments(db, user);
    return NextResponse.json({ experiments: items });
  } catch (error) {
    return handleApiError(error, 'research.experiments.get');
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await getSessionUser(db);
    const body = await request.json();
    const result = await createAndRunResearchExperiment(db, user, body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'research.experiments.post');
  }
}
