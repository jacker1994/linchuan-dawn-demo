"use strict";
const cover = document.getElementById("cover");
const label = document.getElementById("label");
const bar = document.getElementById("fill");
const retry = document.getElementById("retry");
const canvas = document.getElementById("canvas");
retry.onclick = () => location.reload();

function failure(error) {
  console.error(error);
  label.textContent = error.message || "加载失败，请重新载入。";
  retry.hidden = false;
}

// Load each part from the same site and restore Godot's expected byte stream.
async function downloadPart(part) {
  for (let i=0; i<3; i++) {
    try {
      const res = await fetch(part, {cache:i ? "reload" : "default"});
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    } catch (error) {
      if (i === 2) throw new Error("游戏资源载入失败，请检查网络后重试。");
      await new Promise(resolve => setTimeout(resolve, (i+1) * 750));
    }
  }
}
async function loadGameStream(path) {
  const spec = gameFiles[path];
  if (!spec) return fetch(path);
  const slices = await Promise.all(spec.parts.map(async part => {
    const unpacked = await downloadPart(part);
    loaded += unpacked.byteLength;
    const percent = Math.min(100, Math.round(loaded / total * 100));
    bar.style.width = percent + "%";
    label.textContent = percent === 100 ? "正在准备街区与光影，首次进入可能需要一两分钟…" : "正在载入临川市　" + percent + "%";
    return unpacked;
  }));
  const blob = new Blob(slices, {type:path.endsWith(".wasm") ? "application/wasm" : "application/octet-stream"});
  if (blob.size !== spec.size) throw new Error("游戏资源不完整，请重新载入。");
  return new Response(blob);
}

let loaded = 0;
const total = gameFiles["index.wasm"].size + gameFiles["index.pck"].size;
async function start() {
  if (!window.DecompressionStream || Engine.getMissingFeatures({threads:false}).length) {
    throw new Error("请用支持 WebGL 2 的新版桌面浏览器打开。");
  }
  const engine = new Engine({
    canvas,
    executable:"index",
    canvasResizePolicy:2,
    ensureCrossOriginIsolationHeaders:false,
    fileSizes:{"index.pck":gameFiles["index.pck"].size,"index.wasm":gameFiles["index.wasm"].size},
    focusCanvas:true,
    gdextensionLibs:[],
    onExit: () => location.reload()
  });
  await engine.startGame();
  canvas.focus();
  requestAnimationFrame(() => requestAnimationFrame(() => cover.remove()));
}
start().catch(failure);
