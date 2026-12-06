import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../public',import.meta.url));
const types = {
  '.html':'text/html;charset=utf-8',
  '.js':'text/javascript;charset=utf-8',
  '.css':'text/css;charset=utf-8',
  '.svg':'image/svg+xml',
  '.woff2':'font/woff2',
  '.txt':'text/plain;charset=utf-8'
};
const server = createServer(async (request,response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    const file = resolve(root,'.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) throw new Error('Not found');
    response.writeHead(200,{'Content-Type':types[extname(file)] ?? 'application/octet-stream'});
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
});
const port = Number(process.env.PORT || 3000);
server.listen(port,'0.0.0.0',() => console.log(`Museum listening at http://localhost:${port}`));
