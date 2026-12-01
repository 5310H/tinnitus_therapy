const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname);
const host = '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const contentTypes = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.ico': 'image/x-icon',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.mp3': 'audio/mpeg',
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain; charset=utf-8',
    '.wasm': 'application/wasm'
};

const server = http.createServer((request, response) => {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(request.url, `http://${host}:${port}`).pathname);
    } catch {
        response.writeHead(400).end('Bad request');
        return;
    }

    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.resolve(root, relativePath);
    if (!filePath.startsWith(root + path.sep) || path.basename(filePath).startsWith('.')) {
        response.writeHead(404).end('Not found');
        return;
    }

    const type = contentTypes[path.extname(filePath).toLowerCase()];
    if (!type) {
        response.writeHead(404).end('Not found');
        return;
    }

    fs.stat(filePath, (error, stats) => {
        if (error) {
            response.writeHead(error.code === 'ENOENT' ? 404 : 500).end('File unavailable');
            return;
        }

        const headers = {
            'Content-Type': type,
            'Content-Length': stats.size,
            'Cache-Control': 'no-cache',
            'Accept-Ranges': 'bytes',
            'X-Content-Type-Options': 'nosniff'
        };

        const range = request.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
        if (range) {
            const start = range[1] ? Number(range[1]) : Math.max(0, stats.size - Number(range[2]));
            const requestedEnd = range[1] ? (range[2] ? Number(range[2]) : stats.size - 1) : stats.size - 1;
            const end = Math.min(requestedEnd, stats.size - 1);
            if (start > end || start >= stats.size) {
                response.writeHead(416, { 'Content-Range': `bytes */${stats.size}` }).end();
                return;
            }
            headers['Content-Length'] = end - start + 1;
            headers['Content-Range'] = `bytes ${start}-${end}/${stats.size}`;
            response.writeHead(206, headers);
            if (request.method === 'HEAD') return response.end();
            fs.createReadStream(filePath, { start, end }).pipe(response);
            return;
        }

        response.writeHead(200, headers);
        if (request.method === 'HEAD') return response.end();
        fs.createReadStream(filePath).pipe(response);
    });
});

server.listen(port, host, () => {
    console.log(`Trahreg PWA test server: http://${host}:${port}`);
    console.log('Open this address in a browser to install and test the local PWA.');
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
