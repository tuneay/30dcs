// electron-builder'ın indirdiği NSIS ile kurulum dosyasını üretir; Wine gerekmez.
import { execFileSync } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'; import { homedir } from 'node:os'; import { dirname, join, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), cache = join(homedir(), '.cache/electron-builder');
const walk = (d, f) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { const r = walk(p, f); if (r) return r; } else if (f(p)) return p; } return null; };
const tool = walk(cache, (p) => p.endsWith(process.platform === 'darwin' ? '/mac/makensis' : '/linux/makensis')), shell = walk(cache, (p) => /x86-unicode\/WinShell\.dll$/.test(p));
if (!tool || !shell) throw new Error(`NSIS bulunamadı (${tool}, ${shell})`);
const { version } = JSON.parse(readFileSync(join(root, 'package.json'))), out = join(root, 'dist', `30Dcs-Kurulum-${version}.exe`);
if (!existsSync(join(root, 'dist/win-unpacked/30Dcs.exe'))) throw new Error('Önce electron-builder --win çalışmalı'); mkdirSync(dirname(out), { recursive: true });
execFileSync(tool, ['-V2', `-DROOT=${root}`, `-DOUT=${out}`, `-DVERSION=${version}`, `-DPLUGINS=${dirname(shell)}`, join(root, 'scripts/installer.nsi')], { stdio: 'inherit', env: { ...process.env, NSISDIR: dirname(dirname(tool)) } });
console.log(out, `${(statSync(out).size / 1048576).toFixed(1)} MB`);
