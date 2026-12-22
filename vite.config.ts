import {defineConfig} from 'vite'
export default defineConfig({
  build:{target:'es2022',sourcemap:false,chunkSizeWarningLimit:2100,assetsInlineLimit:2048},
  server:{host:'127.0.0.1',strictPort:true,hmr:false,fs:{strict:true}},
  optimizeDeps:{exclude:['@babylonjs/core']}
})

