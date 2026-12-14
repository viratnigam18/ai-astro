import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { getServerConfig } from '@/lib/env';
import { handleApiError } from '@/lib/http';
import { requireSessionUser } from '@/modules/auth/session';
import {
  createMockBrokerConnection,
  getBrokerAdapter,
  listUserBrokerConnections,
} from '@/modules/broker-adapter/service';

export async function GET() {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const config = getServerConfig();
    const adapter = getBrokerAdapter();
    const connections = await listUserBrokerConnections(db, user.id);

    return NextResponse.json({
      liveBrokerEnabled: config.flags.liveBrokerEnabled,
      autoTradingEnabled: config.flags.autoTradingEnabled,
      capabilities: adapter.getCapabilities(),
      connections,
    });
  } catch (error) {
    return handleApiError(error, 'broker.discovery.get');
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const body = await request.json();
    const connection = await createMockBrokerConnection(db, user.id, body);
    return NextResponse.json({ connection }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'broker.discovery.post');
  }
}
