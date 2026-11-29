// The one node API a UI test uses (reading world.css); the project doesn't install @types/node.
declare module "node:fs" {
  export function readFileSync(path: URL, encoding: "utf8"): string;
}
