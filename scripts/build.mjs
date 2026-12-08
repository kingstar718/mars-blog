/**
 * 构建包装器：量出本次构建耗时，并给 astro build 传递构建起点。
 *
 * 为什么不调 Cloudflare API 取部署信息：页脚要显示的"最后一次构建"
 * 就是当前部署的这一次——构建起点在渲染期就能静态注入，耗时用本命令
 * 的全程（typecheck + build，≈ CF 的 building 阶段，差安装产物上传那几秒）。
 * 走 API 需要 token 进 Function + 缓存，为一个页脚数字不值。
 *
 * 前置：package.json 的 build 脚本指向这里；CF Pages 的构建命令是
 * `npm run build`，线上与本地走同一条路。
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const BIN = "./node_modules/.bin/astro";
const started = new Date();

const run = args => {
  const r = spawnSync(BIN, args, { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

// astro.config 读取这个环境变量，把起点静态写进页脚
process.env.BUILD_STARTED = started.toISOString();

run(["check"]);
run(["build"]);

// build 完成后 dist 已就绪，补一个页脚小脚本要读的元信息文件
const durationMs = Date.now() - started.getTime();
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/build-info.json",
  JSON.stringify({ started: started.toISOString(), durationMs })
);
console.log(`构建耗时 ${Math.round(durationMs / 1000)}s（已写入 dist/build-info.json）`);
