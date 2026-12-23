// ESLint checks the code for mistakes, like using a name that was never defined. Run: npm run lint
import js from "@eslint/js";
import globals from "globals";

export default [
  {ignores: ["dist/", "node_modules/", "tests/.build/"]},
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: {...globals.browser, __WIZ_DB__: "readonly"}
    },
    rules: {
      "no-unused-vars": ["warn", {args: "none", caughtErrors: "none"}],
      "no-empty": ["error", {allowEmptyCatch: true}]
    }
  },
  {
    files: ["tests/mock-global.js"],
    languageOptions: {ecmaVersion: 2024, sourceType: "module", globals: globals.browser}
  },
  {
    files: ["public/sw.js"],
    languageOptions: {ecmaVersion: 2024, sourceType: "script", globals: globals.serviceworker}
  },
  {
    files: ["*.config.js", "tests/**/*.js", "scripts/**/*.js", "tools/**/*.js"],
    ignores: ["tests/mock-global.js"],
    languageOptions: {ecmaVersion: 2024, sourceType: "module", globals: globals.node}
  }
];
