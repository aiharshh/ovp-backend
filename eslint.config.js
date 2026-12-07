import globals from "globals";

export default [
    {
        files: ["src/**/*.js"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: {
                ...globals.node
            }
        },
        rules: {
            "no-undef": "error",
            "no-dupe-keys": "error",
            "no-unreachable": "error",
            "no-unused-vars": ["warn", { argsIgnorePattern: "^_|^next$" }]
        }
    }
];
// If you put eslint in your ci.yml alongside npm test, 
// GitHub Actions catches both runtime route/security 
// regressions and missing imports/typos 
// automatically on every push!