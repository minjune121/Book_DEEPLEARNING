// 빌드: 검사 후 dist/ 로 정적 파일 복사 (Vercel outputDirectory = dist)
const fs = require('fs');
const path = require('path');
require('./check.js');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.copyFileSync(path.join(root, 'index.html'), path.join(dist, 'index.html'));
console.log('빌드 완료: dist/index.html');
