import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.lyricalmiracle.studios",
  appName: "Lyrical Miricals",
  webDir: "android-shell",
  server: {
    // Beta build loads the live published web app.
    url: "https://lyrical-miracle-studios.lovable.app",
    cleartext: false,
    androidScheme: "https",
    iosScheme: "https",
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: "always",
  },
};

export default config;