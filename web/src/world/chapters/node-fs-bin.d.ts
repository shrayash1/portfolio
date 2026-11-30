// Reading a binary file in a test (the car GLBs); see ui/node-fs.d.ts for the text form.
declare module "node:fs" {
  export function readFileSync(path: URL): Uint8Array;
}
