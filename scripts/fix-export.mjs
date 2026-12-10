// 정적 내보내기(out/) 후처리: GitHub Pages용
// Next가 만든 "__next.세그먼트/__PAGE__.txt" 파일을 브라우저가 요청하는 "__next.세그먼트.__PAGE__.txt" 이름으로도 복사한다.
// (Next 전용 호스팅은 이 경로를 자동으로 바꿔 주지만 GitHub Pages는 그렇지 않음)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "out");
let copied = 0;

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (!e.isDirectory()) continue;
    if (e.name.startsWith("__next.")) flatten(p, dir, e.name);
    else walk(p);
  }
}

function flatten(segDir, parent, prefix) {
  for (const e of fs.readdirSync(segDir, { withFileTypes: true })) {
    const p = path.join(segDir, e.name);
    const name = `${prefix}.${e.name}`;
    if (e.isDirectory()) flatten(p, parent, name);
    else { fs.copyFileSync(p, path.join(parent, name)); copied++; }
  }
}

walk(root);
// GitHub Pages가 _next 폴더를 무시하지 않도록
fs.writeFileSync(path.join(root, ".nojekyll"), "");
console.log(`fix-export: ${copied}개 파일 복사, .nojekyll 생성`);
