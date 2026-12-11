import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

rmSync('dist', { recursive: true, force: true });
mkdirSync(join('dist', 'src'), { recursive: true });
copyFileSync('index.html', join('dist', 'index.html'));
for (const file of ['app.js', 'tracker.js', 'styles.css']) {
  copyFileSync(join('src', file), join('dist', 'src', file));
}
