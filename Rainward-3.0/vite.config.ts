import {defineConfig} from 'vite'
export default defineConfig({
  build:{target:'es2022',sourcemap:false,chunkSizeWarningLimit:2100,assetsInlineLimit:2048},
  server:{host:'127.0.0.1',strictPort:true,hmr:false,fs:{strict:true,allow:['.','../node_modules/@fontsource/cinzel/files','../node_modules/@fontsource/barlow-semi-condensed/files']}},
  optimizeDeps:{exclude:['@babylonjs/core']}
})

