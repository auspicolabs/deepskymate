import eslint from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: [
      ".expo/**",
      "node_modules/**",
      "dist/**",
      "babel.config.js",
      "metro.config.js",
      "eslint.config.js",
    ],
  },
  {
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      // Classic hooks rules only — newer React Compiler extras are too noisy for current Expo code.
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-require-imports": "off",
    },
  },
);
