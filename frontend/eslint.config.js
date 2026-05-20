import vue from "eslint-plugin-vue";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";

export default [
  ...vue.configs["flat/recommended"],
  ...tseslint.configs.recommended,
  prettier,
  {
    rules: {
      "vue/multi-word-component-names": "off"
    },
  },
  {
    files: ["**/*.vue"],
    languageOptions: {
      parserOptions: { parser: tseslint.parser },
    },
  },
];

