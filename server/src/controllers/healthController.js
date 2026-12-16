import { checkDbHealth } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getHealth = asyncHandler(async (_req, res) => {
  let dbConnected = false;
  try {
    dbConnected = await checkDbHealth();
  } catch {
    dbConnected = false;
  }

  const status = dbConnected ? 'ok' : 'degraded';
  const statusCode = dbConnected ? 200 : 503;

  return res.status(statusCode).json({
    status,
    ok: dbConnected,
    service: 'nemo-api',
    database: dbConnected ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});
