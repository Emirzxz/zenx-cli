import fs from 'node:fs/promises';
import path from 'node:path';
import { ZenxError } from '../utils/errors.js';
const IGNORED = new Set(['.git', 'node_modules', '.venv', 'vendor', 'dist', 'build', '.next', 'coverage']);
export class ProjectFilesystem {
  constructor(root = process.cwd()) { this.root = path.resolve(root); }
  async resolve(relative, { mustExist = false } = {}) {
    if (!relative || path.isAbsolute(relative)) throw new ZenxError('Use a relative path inside the project directory.');
    const target = path.resolve(this.root, relative);
    if (target !== this.root && !target.startsWith(this.root + path.sep)) throw new ZenxError('Path escapes the selected project directory.');
    let cursor = path.dirname(target);
    while (cursor !== path.dirname(cursor)) {
      try {
        const parent = await fs.realpath(cursor);
        if (parent !== this.root && !parent.startsWith(this.root + path.sep)) throw new ZenxError('Path resolves outside the selected project directory.');
        break;
      } catch (error) {
        if (error instanceof ZenxError) throw error;
        if (error.code !== 'ENOENT') throw error;
        cursor = path.dirname(cursor);
      }
    }
    if (mustExist) {
      const real = await fs.realpath(target);
      if (real !== this.root && !real.startsWith(this.root + path.sep)) throw new ZenxError('Path resolves outside the selected project directory.');
      return real;
    }
    return target;
  }
  async list(relative = '.') {
    const base = relative === '.' ? this.root : await this.resolve(relative, { mustExist: true });
    const entries = await fs.readdir(base, { withFileTypes: true });
    return entries.filter((entry) => !IGNORED.has(entry.name)).map((entry) => `${entry.isDirectory() ? 'd' : 'f'} ${path.relative(this.root, path.join(base, entry.name))}`).sort();
  }
  async inspect({ maxFiles = 80, maxBytes = 120000 } = {}) {
    const files = []; let bytes = 0;
    const visit = async (dir) => {
      if (files.length >= maxFiles || bytes >= maxBytes) return;
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        if (IGNORED.has(entry.name) || entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) await visit(full);
        else if (entry.isFile()) { const stat = await fs.stat(full); files.push({ path: path.relative(this.root, full), size: stat.size }); bytes += stat.size; }
        if (files.length >= maxFiles || bytes >= maxBytes) break;
      }
    };
    await visit(this.root); return files;
  }
  async read(relative, maxBytes = 50000) {
    const target = await this.resolve(relative, { mustExist: true });
    const stat = await fs.stat(target); if (!stat.isFile()) throw new ZenxError('The requested path is not a file.');
    if (stat.size > maxBytes) throw new ZenxError(`File exceeds ${maxBytes} bytes; inspect a smaller file.`);
    return fs.readFile(target, 'utf8');
  }
  async write(relative, content, { overwrite = false } = {}) {
    const target = await this.resolve(relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    // Re-check parent and existing target after directory creation to prevent symlink traversal.
    const realParent = await fs.realpath(path.dirname(target));
    if (realParent !== this.root && !realParent.startsWith(this.root + path.sep)) throw new ZenxError('Path resolves outside the selected project directory.');
    try {
      const stat = await fs.lstat(target);
      if (stat.isSymbolicLink()) throw new ZenxError('Refusing to write through a symbolic link.');
      if (!stat.isFile()) throw new ZenxError('The target is not a regular file.');
      if (!overwrite) throw new ZenxError('File already exists; explicit overwrite approval is required.');
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    await fs.writeFile(target, content, { encoding: 'utf8', flag: overwrite ? 'w' : 'wx' });
  }
}
