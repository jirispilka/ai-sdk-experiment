import { spawn } from 'node:child_process';
import path from 'node:path';

import { Actor } from 'apify';

const resolvePort = () => {
  if (Actor.isAtHome()) {
    const standby = Actor.getEnv().metaOrigin === 'STANDBY';
    return standby ? process.env.ACTOR_STANDBY_PORT : process.env.ACTOR_WEB_SERVER_PORT;
  }
  return process.env.PORT ?? '3001';
};

const resolveHost = () => {
  if (Actor.isAtHome()) {
    return '0.0.0.0';
  }
  return process.env.HOST ?? '127.0.0.1';
};

const startServer = (port: string, host: string) => {
  const nextBin = path.join(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next');
  const args = ['start', '-p', port, '-H', host];

  return spawn('node', [nextBin, ...args], {
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: port,
      HOST: host,
    },
  });
};

const main = async () => {
  await Actor.init();

  const port = resolvePort();
  if (!port) {
    throw new Error('Missing server port configuration.');
  }

  const host = resolveHost();
  const child = startServer(port, host);

  const shutdown = async () => {
    child.kill('SIGTERM');
    await Actor.exit();
  };

  Actor.on('migrating', shutdown);
  Actor.on('aborting', shutdown);

  child.on('exit', (code) => {
    process.exitCode = code ?? 0;
  });
};

void main();
