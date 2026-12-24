/** Packs the package, installs it in an empty project and uses it there as someone from npm would. */
import { $ } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const project = await mkdtemp(join(tmpdir(), "cube-kit-"));

/** Uses every type, in plain JavaScript so that any runtime can run it. */
const EVERY_TYPE = `
import { drawScramble, scramble, scramblers } from "@xkalfdev/cube-kit";
const required = {
  easyc: { length: 4 },
  easyxc: { length: 6 },
  "333custom": { pieces: { permute: ["UF", "UB", "UR"] } },
};
/** Unofficial puzzles have no image. */
let images = 0;
for (const type of Object.keys(scramblers)) {
  const moves = scramble(type, required[type]);
  if (!/^\\S+( \\S+)+$/.test(moves))
    throw new Error(type + " gave " + JSON.stringify(moves));
  let image;
  try {
    image = drawScramble(type, moves);
  } catch (error) {
    if (/^No image/.test(error.message)) continue;
    throw error;
  }
  if (!/^<svg .*<\\/svg>$/.test(image)) throw new Error("No image of " + type);
  images++;
}
if (images !== 56) throw new Error("Drew " + images + " types");
`;

/** Imported tables must be the ones that the solvers would build, so they must not change a scramble. */
const WITH_TABLES = `
import { scramble } from "@xkalfdev/cube-kit";
const make = () => ["333", "444", "sq1"].map((type) => {
  let seed = 1;
  const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return scramble(type, { rng });
});
if (process.argv[2]) await Promise.all(["333", "444", "sq1"].map((name) => import("@xkalfdev/cube-kit/tables/" + name)));
console.log(make().join());
`;

const MISUSE = `
import { drawScramble, scramble, type OptionsFor } from "@xkalfdev/cube-kit";
const moves: string = scramble("coll", { cases: ["S1"], neutrality: "yz" });
export const options: OptionsFor<"easyc"> = { length: 3, rng: () => moves.length / 100 };
// @ts-expect-error unknown type
scramble("3x3");
// @ts-expect-error unknown option
scramble("pll", { case: ["T"] });
// @ts-expect-error a type without cases
scramble("333", { cases: ["T"] });
// @ts-expect-error unknown case
scramble("pll", { cases: ["Tt"] });
// @ts-expect-error a ZBLL case that isn't a COLL case
scramble("coll", { cases: ["Sune 12"] });
// @ts-expect-error length is required
scramble("easyc");
export const svg: string = drawScramble("333", "R U", { view: "net", colours: { U: "red" } });
drawScramble("clock", "UR3+", { colours: { pinUp: "red" } });
drawScramble("minx", "R++", { view: "3d" });
// @ts-expect-error a view that the puzzle doesn't have
drawScramble("clock", "UR3+", { view: "3d" });
// @ts-expect-error a colour of another puzzle
drawScramble("clock", "UR3+", { colours: { U: "red" } });
// @ts-expect-error unknown colour name
drawScramble("333", "R", { colours: { X: "red" } });
`;

try {
  await $`bun pm pack --destination ${project} --quiet`.cwd(root).quiet();
  const [tarball] = await Array.fromAsync(new Bun.Glob("*.tgz").scan(project));
  await $`tar -xzf ${tarball}`.cwd(project);
  const files = await Array.fromAsync(
    new Bun.Glob("**").scan({ cwd: join(project, "package"), dot: true }),
  );
  const unexpected = files.filter(
    (file) =>
      !/^(package\.json|README\.md|LICENSE|dist\/([\w-]+\/)?[\w-]+(\.d\.ts|\.js))$/.test(
        file,
      ),
  );
  if (unexpected.length > 0)
    throw new Error(
      `Unexpected files in the package: ${unexpected.join(", ")}`,
    );

  await Bun.write(join(project, "package.json"), '{ "type": "module" }');
  await $`bun add ./${tarball}`.cwd(project).quiet();
  await Bun.write(join(project, "every-type.js"), EVERY_TYPE);
  await $`bun every-type.js`.cwd(project);
  await $`node every-type.js`.cwd(project);

  await Bun.write(join(project, "with-tables.js"), WITH_TABLES);
  const built = await $`node with-tables.js`.cwd(project).text();
  const imported = await $`node with-tables.js yes`.cwd(project).text();
  if (built !== imported) throw new Error("Imported tables change scrambles");

  /** An app that uses a single function. */
  const bundle = async (name: string) => {
    const file = join(project, "app.js");
    await Bun.write(
      file,
      `import { ${name} } from "@xkalfdev/cube-kit"; console.log(${name});`,
    );
    return $`bun build --minify ${file}`.cwd(project).text();
  };
  const scrambles = await bundle("scramble");
  const images = await bundle("drawScramble");
  if (!images.includes("<svg") || scrambles.includes("<svg"))
    throw new Error("Only apps that draw should get the code for it");
  // The tables to import are much larger than everything else, so an app must only get them if it asks for them.
  if (scrambles.length > 200_000)
    throw new Error(`An app that scrambles gets ${scrambles.length} bytes`);
  for (const [name, size] of [
    ["333", 900_000],
    ["444", 450_000],
    ["sq1", 1_300_000],
  ] as const) {
    await Bun.write(
      join(project, "app.js"),
      `import "@xkalfdev/cube-kit/tables/${name}";`,
    );
    const tables = await $`bun build --minify app.js`.cwd(project).text();
    if (tables.length < size)
      throw new Error(`Bundlers drop the tables of ${name}`);
  }
  // The solvers and case tables are several times as large as all drawing code.
  if (images.length > 20_000)
    throw new Error(
      `An app that only draws gets ${images.length} bytes: more than the code for it`,
    );

  await Bun.write(join(project, "consumer/misuse.ts"), MISUSE);
  const readme = await Bun.file(join(root, "README.md")).text();
  const examples = [...readme.matchAll(/^```ts\n(.*?)^```$/gms)];
  for (const [i, [, code = ""]] of examples.entries()) {
    const file = join(project, `consumer/example-${i + 1}.ts`);
    await Bun.write(file, code);
    await $`bun ${file}`.cwd(project);
  }
  // Without the types of Bun, Node or the DOM.
  const strict = [
    ...["--noEmit", "--strict", "--noUncheckedIndexedAccess"],
    ...["--target", "es2023", "--lib", "es2023"],
  ];
  const sources = [...new Bun.Glob("consumer/*.ts").scanSync(project)];
  for (const [module, resolution] of [
    ["preserve", "bundler"],
    ["nodenext", "nodenext"],
  ])
    await $`${join(root, "node_modules/.bin/tsc")} ${strict} --module ${module} --moduleResolution ${resolution} ${sources}`.cwd(
      project,
    );

  console.log(
    `${files.length} files; works in Bun ${Bun.version} and Node ${(await $`node --version`.text()).trim()}, and type checks`,
  );
} finally {
  await rm(project, { recursive: true });
}
