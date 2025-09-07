import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  sourcemap: true,
  clean: true,
  target: "es2020",
  splitting: false,
  treeshake: true,
  external: ["react", "react-dom"],
  // Copy CSS files to dist and leave the import in place
  loader: {
    ".css": "copy"
  }
});
