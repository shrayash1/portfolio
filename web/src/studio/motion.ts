// The site's one motion setting (shared/motion.ts), as this page reads it.
import { MOTION } from "../shared/motion";
export { setMotion } from "../shared/motion";
export const STILL = !MOTION.on;
