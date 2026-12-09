/**
 * PM2 config for empireone.pro on 13.140.168.178 (next to the other sites on the server).
 *
 * Its own app name and port (127.0.0.1, PORT in .env, picked by scripts/server/setup.sh), so it never touches the
 * other sites. The public reaches it through nginx (scripts/server/setup.sh).
 *
 *   pm2 logs empireone            # live logs
 *
 * Deploys: bash scripts/deploy.sh
 */
module.exports = {
  apps: [
    {
      name: "empireone",
      // Express + EJS. Settings come from .env in this folder (dotenv).
      cwd: __dirname,
      script: "server.js",
      node_args: `--max-old-space-size=${Number(process.env.NODE_HEAP_MB) || 512}`,
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      max_memory_restart: process.env.PM2_MAX_MEMORY || "768M",
      exp_backoff_restart_delay: 200,
      kill_timeout: 8000,
      merge_logs: true,
      time: true,
      env: {
        NODE_ENV: "production",
        HOST: "127.0.0.1",
      },
    },
  ],
};
