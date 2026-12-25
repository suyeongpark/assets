import { existsSync, renameSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
// 화면을 만들 때 쓰는 모델은 용량이 커서 Releases에 있다. 폴더에 없을 때만 내려받는다.
//   node get-model.js <릴리스 태그> <저장할 경로>
const [tag, file] = process.argv.slice(2);
if (!existsSync(file)) {
  const url = `https://github.com/suyeongpark/assets/releases/download/${tag}/${basename(file)}`; console.log('모델을 내려받는 중:', url);
  const r = await fetch(url); if (!r.ok) throw new Error(`내려받지 못했습니다 (${r.status}): ${url}`);
  writeFileSync(file + '.part', Buffer.from(await r.arrayBuffer())); renameSync(file + '.part', file);
}
