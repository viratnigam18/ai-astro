import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { generateAndPersistExplanation } from '@/modules/ai-explanations/service';
import { requireSessionUser } from '@/modules/auth/session';

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const body = await request.json();
    const result = await generateAndPersistExplanation(db, user.id, body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'ai.explain');
  }
}
