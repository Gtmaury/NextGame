import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.nextgame.arcade',
  appName: 'NextGame',
  webDir: 'dist',
  backgroundColor: '#0c0b0e',
  android: {
    backgroundColor: '#0c0b0e',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
}

export default config
