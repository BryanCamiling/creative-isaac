import fs from 'fs';
const file = process.argv[2], wfId = process.argv[3], wfName = process.argv[4];
const R = globalThis.__R = { nodes: [], wf: '' };
const pre = `
const __R = globalThis.__R;
const expr = (s) => ({ __expr: s });
class Sym { constructor(s){ this.s = s } toString(){ return this.s } to(x){ return new Sym(this.s + '.to(' + x + ')') } onTrue(x){ return new Sym(this.s + '.onTrue(' + x + ')') } onFalse(x){ return new Sym(this.s + '.onFalse(' + x + ')') } }
const mk = (kind, o) => { const id = 'n' + __R.nodes.length; __R.nodes.push({ id, kind, o }); return new Sym(id); };
const node = (o) => mk('node', o), trigger = (o) => mk('trigger', o), ifElse = (o) => mk('ifElse', o), switchCase = (o) => mk('switchCase', o), merge = (o) => mk('merge', o);
const W = { s: '', add(x){ this.s += '\\n  .add(' + x + ')'; return this }, to(x){ this.s += '\\n  .to(' + x + ')'; return this } };
const workflow = () => W;
`;
let src = fs.readFileSync(file, 'utf8').replace(/import \{[^}]*\} from '@n8n\/workflow-sdk';/, pre).replace(/export default /, 'globalThis.__R.wfo = ');
const tmp = file + '.ev.mjs'; fs.writeFileSync(tmp, src); await import('./' + tmp.split('/').pop());
const lit = (v) => {
  if (v && typeof v === 'object' && '__expr' in v) return 'expr(' + JSON.stringify(v.__expr) + ')';
  if (Array.isArray(v)) return '[' + v.map(lit).join(', ') + ']';
  if (v && typeof v === 'object') return '{ ' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + lit(x)).join(', ') + ' }';
  return JSON.stringify(v);
};
const kinds = [...new Set(R.nodes.map(n => n.kind))];
let out = `import { workflow, ${kinds.join(', ')}, expr } from '@n8n/workflow-sdk';\n\n`;
for (const n of R.nodes) out += `const ${n.id} = ${n.kind}(${lit(n.o)});\n\n`;
out += `export default workflow(${JSON.stringify(wfId)}, ${JSON.stringify(wfName)})${R.wfo.s};\n`;
process.stdout.write(out);
