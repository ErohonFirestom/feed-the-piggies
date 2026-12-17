// eslint.config.js: lint for the browser game code (src/) and Node tests/scripts
import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/", "dist/", ".claude/snapshots/", ".claude/worktrees/"] },
  js.configs.recommended,
  {
    files: ["src/**/*.js", "prototypes/**/*.js"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: globals.browser },
  },
  {
    files: ["tests/**/*.js", "*.config.js", "scripts/**/*.js"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: globals.node },
  },
];
