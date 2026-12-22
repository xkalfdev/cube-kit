# cube-kit

To install dependencies:

```bash
bun install
```

To generate a scramble:

```ts
import { scramble } from "./src/index";

scramble("333"); // random-state scramble, at most 21 face turns
```

The first call also builds the solver's tables, which takes a few hundred milliseconds.

To run the tests:

```bash
bun test
```

To type check:

```bash
bun check
```

Run `bun lint` to find problems in the code and `bun fmt` to format it.

This project was created using `bun init` in bun v1.5.0. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.
