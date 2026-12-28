// Reads a robot program before it runs and rejects anything that could reach outside the simulated hub,
// for example to rewrite the score. The program is only parsed here, never executed.
import { readFile } from 'node:fs/promises';
import { loadPyodide } from 'pyodide';

const CHECK = `
import ast, json

ALLOWED = {"pybricks", "umath", "math", "urandom", "random", "ustruct", "uselect", "usys", "uerrno", "micropython", "equipo", "team"}
NAMES = {"eval", "exec", "compile", "open", "globals", "locals", "vars", "getattr", "setattr", "delattr", "breakpoint", "help", "memoryview", "constructor"}
FRAMES = ("gi_", "cr_", "ag_", "tb_", "f_")

def check(code, filename):
    try:
        tree = ast.parse(code)
    except (SyntaxError, ValueError, RecursionError, MemoryError):
        return "[]"  # it cannot run either; the simulator reports the error to the student
    out = []
    def bad(node, what):
        out.append({"file": filename, "line": getattr(node, "lineno", 0), "what": what})
    def name(node, n):
        if n in NAMES or n.startswith("__") and n != "__name__":
            bad(node, n)
    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            for a in n.names:
                if a.name.split(".")[0] not in ALLOWED: bad(n, "import " + a.name)
        elif isinstance(n, ast.ImportFrom):
            root = (n.module or "").split(".")[0]
            if n.level or root not in ALLOWED: bad(n, "import " + (n.module or "."))
            for a in n.names:
                if a.name.startswith("_"): bad(n, "import " + a.name)
        elif isinstance(n, ast.Name):
            name(n, n.id)
        elif isinstance(n, ast.Attribute):
            # students may use self._name in their own classes, unless the simulator has a private part with that name
            mine = isinstance(n.value, ast.Name) and n.value.id == "self" and not n.attr.startswith("__") and n.attr not in PRIVATE
            init = n.attr == "__init__" and isinstance(n.value, ast.Call) and isinstance(n.value.func, ast.Name) and n.value.func.id == "super"
            if n.attr.startswith("_") and not mine and not init or n.attr.startswith(FRAMES) or n.attr in NAMES: bad(n, n.attr)
        elif isinstance(n, ast.ClassDef):
            # inheriting from a simulator class would give "self" access to its private parts
            own = {c.name for c in ast.walk(tree) if isinstance(c, ast.ClassDef)} | {"object", "Exception"}
            for b in n.bases + [k.value for k in n.keywords]:
                if not (isinstance(b, ast.Name) and b.id in own): bad(n, "class " + n.name)
        elif isinstance(n, (ast.MatchClass,)):
            for k in n.kwd_attrs:
                if k.startswith("_"): bad(n, k)
    return json.dumps(out)
`;

let ready;
const boot = () => (ready ??= (async () => {
  const py = await loadPyodide();
  const api = await readFile(new URL('../vendor/pistalibre/py/pybricks_sim.py', import.meta.url), 'utf8');
  py.globals.set('PRIVATE', py.toPy([...new Set(api.match(/(?<=\.)_[a-z]\w*/gi))]));
  py.runPython(CHECK);
  return py.globals.get('check');
})());

/** @returns {Promise<{file:string,line:number,what:string}[]>} what is not allowed; empty if the program is fine */
export async function inspect(code, team = '') {
  const check = await boot();
  return [...JSON.parse(check(code, 'main.py')), ...(team ? JSON.parse(check(team, 'team.py')) : [])];
}
