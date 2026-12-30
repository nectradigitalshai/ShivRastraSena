module.exports = {
  apps: [
    {
      name: 'srs-backend',
      cwd: '/var/www/sena.aryanexplus.io/backend',
      script: 'src/server.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 4500,
      },
    },
    {
      name: 'srs-web',
      cwd: '/var/www/sena.aryanexplus.io/web',
      script: './node_modules/next/dist/bin/next',
      args: 'start -p 3000 -H 127.0.0.1',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '768M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        BACKEND_URL: 'http://127.0.0.1:4500',
      },
    },
  ],
};
