import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    status: 'ok',
    app: process.env.CBT_APP_NAME || 'sistlabum-cbt',
    environment: process.env.CBT_APP_ENV || process.env.NODE_ENV || 'unknown',
  });
}
