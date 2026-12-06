// Instrumentação de diagnóstico (fora do repositório), carregada por NODE_OPTIONS=--require. Só observa:
// registra o início e o fim de cada `docker rm|ps` e de cada requisição HTTP DELETE, com erro quando houver.
const cp = require('node:child_process');
const http = require('node:http');
const { appendFileSync } = require('node:fs');
const { syncBuiltinESMExports } = require('node:module');

const log = (entry) => appendFileSync(process.env.CERNE_TRACE, `${JSON.stringify({ t: Date.now(), pid: process.pid, ...entry })}\n`);

const spawn = cp.spawn;
cp.spawn = function (command, args, options) {
  const child = spawn.apply(this, arguments);
  const list = Array.isArray(args) ? args : [];
  const verb = /docker/i.test(String(command)) ? list.find((a) => a === 'rm' || a === 'ps') : undefined;
  if (verb) {
    let out = '';
    let err = '';
    child.stdout?.on('data', (d) => (out += d));
    child.stderr?.on('data', (d) => (err += d));
    log({ docker: verb, phase: 'start', child: child.pid, target: verb === 'rm' ? list.at(-1) : undefined });
    child.on('close', (code) => log({ docker: verb, phase: 'end', child: child.pid, code, err: err.trim().slice(0, 400), debugNames: verb === 'ps' ? out.match(/cerne-sbx-[0-9a-f]+-debug-[0-9a-f]+/g) ?? [] : undefined }));
  }
  return child;
};

const request = http.request;
http.request = function (options) {
  const req = request.apply(this, arguments);
  if (options?.method === 'DELETE') {
    log({ http: 'DELETE', phase: 'start', path: options.path });
    req.on('response', (res) => log({ http: 'DELETE', phase: 'response', path: options.path, status: res.statusCode, reused: req.reusedSocket }));
    req.on('error', (e) => log({ http: 'DELETE', phase: 'error', path: options.path, error: e.code ?? e.message, reused: req.reusedSocket }));
  }
  return req;
};
syncBuiltinESMExports();
