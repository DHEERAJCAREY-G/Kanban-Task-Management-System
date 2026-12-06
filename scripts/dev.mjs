import { spawn } from 'node:child_process';

const extraViteArgs = process.argv.slice(2);
const viteCmd = extraViteArgs.length
  ? `npm run dev -- ${extraViteArgs.join(' ')}`
  : 'npm run dev';

const children = [
  spawn('npm --prefix backend run dev', { stdio: 'inherit', shell: true }),
  spawn(viteCmd, { stdio: 'inherit', shell: true }),
];

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

for (const child of children) {
  child.on('exit', (code) => {
    if (code && code !== 0) {
      shutdown();
    }
  });
}
