/// <reference types="vitest/config" />
import { defineConfig, esmExternalRequirePlugin } from "vite";
import react from "@vitejs/plugin-react";

import path from "node:path";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";

const dirname = import.meta.dirname;

export default defineConfig({
  plugins: [react()],

  server: {
    allowedHosts: [
      "06f9-196-224-127-133.ngrok-free.app",
      // ".ngrok-free.app",
    ],
  },

  // React component library build
  build: {
    lib: {
      entry: path.resolve(dirname, "index.js"),
      formats: ["es"],
      fileName: "index",
      cssFileName: "styles",
    },
    rolldownOptions: {
      plugins: [
        // React is provided by the consuming application. This externalizes it and
        // turns require("react") calls into imports. Don't also list these in `external`.
        // .storybook/main.js removes this, because Storybook must bundle React.
        esmExternalRequirePlugin({
          external: ["react", "react-dom", "react-dom/client", "react/jsx-runtime"],
        }),
      ],
    },
  },

  // Existing Storybook component tests
  test: {
    projects: [
      {
        extends: true,
        plugins: [
          storybookTest({
            configDir: path.join(dirname, ".storybook"),
          }),
        ],
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});