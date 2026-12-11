/**
 * electron/wait-for-vite.cjs
 * Waits for Vite's dev server to be ready on port 7777, then launches Electron.
 * Uses require('electron') to get the correct binary path rather than shell: true.
 */

const { spawn } = require('child_process');
const http = require('http');

const VITE_PORT = 7777;
const MAX_WAIT_MS = 30000;
const POLL_INTERVAL_MS = 400;

function checkViteReady(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}`, () => {
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(300, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForVite() {
  const start = Date.now();
  console.log(`[electron-wait-vite] Waiting for Vite on port ${VITE_PORT}...`);

  while (Date.now() - start < MAX_WAIT_MS) {
    const ready = await checkViteReady(VITE_PORT);
    if (ready) {
      console.log(`[electron-wait-vite] Vite is ready on port ${VITE_PORT}! Launching Electron...`);
      return;
    }
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }

  throw new Error(`Vite dev server did not start on port ${VITE_PORT} within ${MAX_WAIT_MS}ms`);
}

// Get Electron binary path from the installed package
const electronPath = require('electron');

waitForVite().then(() => {
  const electronProcess = spawn(
    electronPath,
    ['.'],
    {
      shell: false,
      env: {
        ...process.env,
        VITE_DEV_SERVER_URL: `http://localhost:${VITE_PORT}`,
        NODE_ENV: 'development',
      },
      stdio: 'inherit',
    }
  );

  electronProcess.on('close', (code) => {
    process.exit(code ?? 0);
  });
}).catch((err) => {
  console.error('[electron-wait-vite]', err.message);
  process.exit(1);
});
