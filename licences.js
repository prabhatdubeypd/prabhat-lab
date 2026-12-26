// Writes licences.txt: every free part that Pip Lab is made of, who made it and under which licence. The licences ask for this.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Parts that do not come from npm. [name, licence, by, where]
const OTHERS = [
  ["Qwen3 0.6B (Pip's AI)", "Apache-2.0", "Copyright 2025 Alibaba Cloud, ONNX version by onnx-community", "https://huggingface.co/Qwen/Qwen3-0.6B"],
  ["TrOCR small handwritten (handwriting reader)", "MIT", "Copyright (c) Microsoft Corporation", "https://huggingface.co/microsoft/trocr-small-handwritten"],
  ["PP-OCRv5 mobile detection (finds lines of writing)", "Apache-2.0", "Copyright (c) PaddlePaddle Authors", "https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx"],
  ["BiRefNet lite and its ONNX version (background remover)", "MIT", "Copyright (c) 2024 ZhengPeng", "https://huggingface.co/ZhengPeng7/BiRefNet_lite"],
  ["MODNet and ormbg, ONNX versions (background remover on small devices)", "Apache-2.0", "By Zhanghan Ke and others, and by Maxwell Meyer", "https://huggingface.co/Xenova/modnet and https://huggingface.co/onnx-community/ormbg-ONNX"],
  ["YuNet (finds faces)", "MIT", "Copyright (c) 2020 Shiqi Yu", "https://huggingface.co/opencv/face_detection_yunet"],
  ["Whisper (subtitles from speech)", "Apache-2.0", "By OpenAI, ONNX version by onnx-community", "https://huggingface.co/onnx-community"],
  ["Kitten TTS Nano (reads notes aloud)", "Apache-2.0", "By KittenML", "https://huggingface.co/KittenML/kitten-tts-nano-0.2"],
  ["The CMU Pronouncing Dictionary, packed (how English words are said)", "BSD-2-Clause", "Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.", "http://www.speech.cs.cmu.edu/cgi-bin/cmudict"],
  ["MI-GAN (fills the place of what is erased)", "MIT", "Copyright (c) 2024 Picsart AI Research (PAIR)", "https://github.com/Picsart-AI-Research/MI-GAN"],
  ["D-FINE small, ONNX version (finds the people in a photo)", "Apache-2.0", "By Yansong Peng and others, ONNX version by onnx-community", "https://huggingface.co/ustc-community/dfine_s_obj2coco"],
  ["SlimSAM, ONNX version (finds the thing under a tap)", "Apache-2.0", "By Zigeng Chen and others, ONNX version by Xenova", "https://huggingface.co/Xenova/slimsam-77-uniform"],
  ["DDColor tiny, ONNX version (colors for old photos)", "Apache-2.0", "By Xiaoyang Kang and others", "https://huggingface.co/edgetools/ddcolor"],
  ["Depth Anything V2 small, ONNX version (how far away things are)", "Apache-2.0", "By Lihe Yang and others, ONNX version by onnx-community", "https://huggingface.co/onnx-community/depth-anything-v2-small"],
  ["Spleeter, ONNX version (voice and music apart)", "MIT", "Copyright (c) 2019-present, Deezer SA.", "https://huggingface.co/csukuangfj/sherpa-onnx-spleeter-2stems-fp16"],
  ["docx-preview, changed", "Apache-2.0", "Two faults are put right while Pip Lab is built: tab stops in hanging lines, and the places of floating pictures", "https://github.com/VolodymyrBaydalka/docxjs"],
  ["Fluent UI System Icons (icons in Word, Excel, PowerPoint and PDF)", "MIT", "Copyright (c) 2020 Microsoft Corporation", "https://github.com/microsoft/fluentui-system-icons"],
];
export function licences() {
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8")).packages, texts = new Map(), rows = [];
  for (const [path, p] of Object.entries(lock)) {
    if (!path.startsWith("node_modules/") || p.dev || !existsSync(path)) continue;
    const name = path.slice(path.lastIndexOf("node_modules/") + 13), file = readdirSync(path).filter((f) => /^(licen[cs]e|copying|notice)([.-].*)?$/i.test(f) && !/\.(js|ts|json)$/i.test(f)), info = JSON.parse(readFileSync(join(path, "package.json"), "utf8")), kind = p.license || info.license?.type || info.license || "see its page";
    const words = file.map((f) => { try { return readFileSync(join(path, f), "utf8").replace(/\r/g, "").trim(); } catch { return ""; } }).filter(Boolean).join("\n\n"), who = [...new Set(words.split("\n").map((l) => l.trim()).filter((l) => /^(copyright|\(c\)|©)/i.test(l) && l.length < 200 && !/copyright (notice|owner|holder|license)|\[yyyy\]|\{yyyy\}|you must retain/i.test(l)))];
    const body = words.split("\n").filter((l) => !/^\s*(copyright|\(c\)|©)/i.test(l) || /copyright (notice|owner|holder|license)/i.test(l)).join("\n").replace(/^\s+|\s+$/g, ""), key = body.replace(/\s+/g, " ").toLowerCase();
    let n = 0; if (key) { if (!texts.has(key)) texts.set(key, { n: texts.size + 1, body }); n = texts.get(key).n; }
    const author = typeof info.author === "string" ? info.author.replace(/\s*<[^>]*>/, "") : info.author?.name;
    rows.push(`${name} ${p.version}\n  ${kind}${n ? `, text ${n}` : ""}${(who.length ? who : author ? [`By ${author}`] : []).map((w) => `\n  ${w}`).join("")}`);
  }
  return `Pip Lab is built with the free parts below. Thank you to everyone who made them.\nEach part belongs to its makers and is used under its own licence. The texts of the licences follow the list.\n\n${OTHERS.map(([n, l, by, at]) => `${n}\n  ${l}\n  ${by}\n  ${at}`).join("\n")}\n${[...new Set(rows)].sort((a, b) => a.localeCompare(b)).join("\n")}\n\n${[...texts.values()].map((t) => `${"=".repeat(20)} text ${t.n} ${"=".repeat(20)}\n\n${t.body}`).join("\n\n")}\n`;
}
