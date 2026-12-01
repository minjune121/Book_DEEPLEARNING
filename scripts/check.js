// 정적 검사: index.html 안의 스크립트 문법, 필수 요소, 위험 패턴 확인
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const file = path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(file, 'utf8');
const errors = [];

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) errors.push('인라인 스크립트를 찾지 못했습니다.');
scripts.forEach((code, i) => {
  try { new vm.Script(code, { filename: `index.html#script${i + 1}` }); }
  catch (e) { errors.push(`script ${i + 1} 문법 오류: ${e.message}`); }
});

if (!/<title>[^<]+<\/title>/.test(html)) errors.push('<title>이 없습니다.');
if (!/name="viewport"/.test(html)) errors.push('viewport meta가 없습니다.');
if (/ANTHROPIC_API_KEY|sk-ant-/.test(html)) errors.push('프론트엔드에 API 키 흔적이 있습니다.');
if (/\beval\s*\(/.test(scripts.join('\n'))) errors.push('eval 사용이 감지되었습니다.');

try { require('../api/ai.js'); } catch (e) { errors.push('api/ai.js 로드 실패: ' + e.message); }

if (errors.length) {
  console.error('검사 실패\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log(`검사 통과: 스크립트 ${scripts.length}개, api/ai.js 정상`);
