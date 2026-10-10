/**
 * auth-sse.js
 *
 * Server-Sent Events (SSE) endpoint for server-driven auth logout.
 *
 * Responsibilities:
 *  - Accept and authenticate SSE connections from logged-in application users only.
 *  - Maintain a per-user map of active SSE response streams.
 *  - Expose a helper (broadcastLogoutToUser) for other route handlers to trigger
 *    forced logout for a specific user across all their open tabs.
 *
 * IMPORTANT — public-form users must NEVER connect here:
 *  - The frontend only calls this endpoint after a successful login.
 *  - This endpoint rejects requests with missing or invalid JWTs.
 *
 * Usage (integrate into your main Express app):
 *
 *   const { sseRouter, broadcastLogoutToUser } = require('./auth-sse');
 *   app.use('/auth', sseRouter);
 *
 *   // Trigger forced logout when tokenVersion changes or admin forces it:
 *   broadcastLogoutToUser(userId);
 */

'use strict';

const express = require('express');
const jwt = require('jsonwebtoken'); // npm install jsonwebtoken

const router = express.Router();

// ---------------------------------------------------------------------------
// In-memory connection registry: userId -> Set<ServerResponse>
// In production, replace with Redis pub/sub so multiple server instances share
// the registry.
// ---------------------------------------------------------------------------
/** @type {Map<string, Set<import('http').ServerResponse>>} */
const connections = new Map();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Validate the JWT passed as a query parameter.
 * Returns the decoded payload on success, or null on failure.
 *
 * @param {string|undefined} token
 * @returns {{ userId: string, [key: string]: unknown } | null}
 */
function validateToken(token) {
  if (!token) return null;

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      console.error('[auth-sse] JWT_SECRET environment variable is not set.');
      return null;
    }
    const decoded = jwt.verify(token, secret);
    // Expect the JWT payload to contain a userId field.
    if (!decoded || typeof decoded !== 'object' || !decoded.userId) return null;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Register an SSE response stream for a user.
 *
 * @param {string} userId
 * @param {import('http').ServerResponse} res
 */
function registerConnection(userId, res) {
  if (!connections.has(userId)) {
    connections.set(userId, new Set());
  }
  connections.get(userId).add(res);
}

/**
 * Remove an SSE response stream for a user.
 *
 * @param {string} userId
 * @param {import('http').ServerResponse} res
 */
function removeConnection(userId, res) {
  const userConnections = connections.get(userId);
  if (!userConnections) return;
  userConnections.delete(res);
  if (userConnections.size === 0) {
    connections.delete(userId);
  }
}

/**
 * Send an SSE event to a single response stream.
 *
 * @param {import('http').ServerResponse} res
 * @param {string} eventName
 * @param {unknown} data
 */
function sendEvent(res, eventName, data) {
  try {
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Client already disconnected; ignore.
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Broadcast a "logout" SSE event to all active connections for the given user.
 * Call this when:
 *  - The user logs out manually from another session
 *  - The user's tokenVersion increments (password change, admin revocation, etc.)
 *  - An admin forces logout for this user
 *
 * @param {string} userId
 */
function broadcastLogoutToUser(userId) {
  const userConnections = connections.get(userId);
  if (!userConnections || userConnections.size === 0) return;

  for (const res of [...userConnections]) {
    sendEvent(res, 'logout', {});
  }
}

// ---------------------------------------------------------------------------
// SSE route:  GET /auth/events?token=<jwt>
// ---------------------------------------------------------------------------

router.get('/events', (req, res) => {
  const token = req.query.token;
  const decoded = validateToken(token);

  if (!decoded) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const userId = String(decoded.userId);

  // Set SSE headers.
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  // Allow cross-origin if your API is on a different origin from the SPA.
  // Tighten this to your actual frontend origin in production.
  res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_ORIGIN || '*');
  res.flushHeaders();

  registerConnection(userId, res);

  // Send an initial "connected" comment to confirm the stream is open.
  res.write(': connected\n\n');

  // Keep the connection alive with a heartbeat every 25 seconds.
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25_000);

  // Cleanup when the client disconnects.
  req.on('close', () => {
    clearInterval(heartbeat);
    removeConnection(userId, res);
  });
});

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

module.exports = { sseRouter: router, broadcastLogoutToUser };
