const { spawn } = require('child_process');
const path = require('path');
const axios = require('axios');

// Start multiple node instances
const instances = [
  { name: 'node1', port: 4001 },
  { name: 'node2', port: 4002 },
  { name: 'node3', port: 4003 }
];

console.log('Starting multiple node instances...');

instances.forEach((instance) => {
  const child = spawn('node', ['server/index-with-db.js'], {
    env: {
      ...process.env,
      INSTANCE_NAME: instance.name,
      PORT: instance.port
    },
    stdio: 'inherit'
  });

  child.on('error', (error) => {
    console.error(`Error starting ${instance.name}:`, error);
  });

  child.on('exit', (code) => {
    console.log(`${instance.name} exited with code ${code}`);
  });

  console.log(`Started ${instance.name} on port ${instance.port}`);
});

console.log('All instances started. Press Ctrl+C to stop all instances.');

// --- Live monitor: DB connectivity, node status, and active serving node via Nginx ---
const LB_URL = process.env.LB_URL || process.env.REACT_APP_API_URL || 'http://localhost:8080';
const DIRECT_NODES = instances.map(i => ({ name: i.name, url: `http://localhost:${i.port}` }));

let lastServingKey = null; // e.g., node2:4002
let lastNodesSnapshot = null; // cache of nodes up/down

function color(text, fg) {
  const map = { red: 31, green: 32, yellow: 33, blue: 34, magenta: 35, cyan: 36, gray: 90 };
  return `\u001b[${map[fg] || 37}m${text}\u001b[0m`;
}

async function checkDbStatus() {
  try {
    const { data } = await axios.get(`${LB_URL}/db-status`, { timeout: 2000 });
    const master = data?.master?.status || 'unknown';
    const slaves = Array.isArray(data?.slaves) ? data.slaves.map(s => s.status).join(',') : 'unknown';
    console.log(`${color('DB', 'blue')} master=${master} slaves=[${slaves}]`);
  } catch (e) {
    console.log(color(`DB STATUS ERROR: ${e.message}`, 'red'));
  }
}

async function checkNodes() {
  const results = await Promise.all(DIRECT_NODES.map(async n => {
    try {
      const { data } = await axios.get(`${n.url}/health`, { timeout: 1000 });
      return { name: n.name, port: data?.port, up: true };
    } catch (e) {
      return { name: n.name, port: n.url.split(':').pop(), up: false };
    }
  }));
  const line = results.map(r => r.up ? color(`${r.name}:${r.port}=UP`, 'green') : color(`${r.name}:${r.port}=DOWN`, 'red')).join('  ');
  console.log(`${color('NODES', 'magenta')} ${line}`);
  lastNodesSnapshot = results;
}

async function checkLoadBalancer() {
  try {
    const { data } = await axios.get(`${LB_URL}/health`, { timeout: 2000 });
    const key = `${data?.instance}:${data?.port}`;
    if (lastServingKey && key !== lastServingKey) {
      // Determine reason for change: failover vs normal balancing
      const anyDown = Array.isArray(lastNodesSnapshot) && lastNodesSnapshot.some(n => !n.up);
      const label = anyDown ? 'FAILOVER' : 'BALANCED';
      const colorName = anyDown ? 'red' : 'yellow';
      console.log(color(`${label} → now serving via ${key}`, colorName));
    }
    lastServingKey = key;
    console.log(`${color('LB', 'cyan')} OK via ${data?.instance} on port ${data?.port}`);
  } catch (e) {
    console.log(color(`LB ERROR: ${e.message}`, 'red'));
  }
}

async function monitorTick() {
  await Promise.all([checkDbStatus(), checkNodes(), checkLoadBalancer()]);
}

// Staggered first run, then interval
setTimeout(monitorTick, 1500);
const interval = setInterval(monitorTick, 3000);

// Graceful shutdown: stop interval when parent exits
process.on('SIGINT', () => {
  clearInterval(interval);
  process.exit(0);
});
