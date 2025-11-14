/**
 * Server-Sent Events (SSE) utilities
 */

/**
 * Initialize SSE connection
 */
function initSSE(res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();
}

/**
 * Send SSE message
 */
function sendSSE(res, event, data) {
  const payload = typeof data === 'string' ? data : JSON.stringify(data);
  res.write(`event: ${event}\n`);
  res.write(`data: ${payload}\n\n`);
}

/**
 * Send SSE data chunk
 */
function sendSSEData(res, data) {
  const payload = typeof data === 'string' ? data : JSON.stringify(data);
  res.write(`data: ${payload}\n\n`);
}

/**
 * Close SSE connection
 */
function closeSSE(res) {
  res.write('event: close\n');
  res.write('data: Connection closed\n\n');
  res.end();
}

module.exports = {
  initSSE,
  sendSSE,
  sendSSEData,
  closeSSE
};
