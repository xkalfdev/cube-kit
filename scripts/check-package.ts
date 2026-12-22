/** Packs the package, installs it in an empty project and uses it there as someone from npm would. */
import { $ } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const project = await mkdtemp(join(tmpdir(), "cube-kit-"));

/** Uses every type, in plain JavaScript so that any runtime can run it. */
const EVERY_TYPE = `
import { scramble, scramblers } from "@xkalfdev/cube-kit";
const required = {
  easyc: { length: 4 },
  easyxc: { length: 6 },
  "333custom": { pieces: { permute: ["UF", "UB", "UR"] } },
};
for (const type of Object.keys(scramblers)) {
  const moves = scramble(type, required[type]);
  if (!/^\\S+( \\S+)+$/.test(moves))
    throw new Error(type + " gave " + JSON.stringify(moves));
}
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
// @ts-expect-error a type without a drawing
drawScramble("clock", "UR3+");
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
