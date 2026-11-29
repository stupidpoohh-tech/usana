import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const DATA_FILE = fileURLToPath(new URL('./src/data/tour.json', import.meta.url));

/**
 * 개발 서버 전용: 핫스팟 에디터가 보낸 JSON을 src/data/tour.json에 기록한다.
 * `vite build` 결과물에는 포함되지 않는다.
 */
function editorSave(): Plugin {
  return {
    name: 'usana-editor-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__usana/save', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', async () => {
          try {
            const parsed = JSON.parse(body);
            if (!Array.isArray(parsed.floors) || !Array.isArray(parsed.spaces)) throw new Error('floors/spaces 필드가 없습니다.');
            await writeFile(DATA_FILE, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
            res.setHeader('content-type', 'application/json');
            res.end(JSON.stringify({ ok: true }));
          } catch (e) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: String(e) }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), editorSave()],
});
