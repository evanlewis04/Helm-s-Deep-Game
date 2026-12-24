/** Headless CPU checks. No browser or GPU access. Run with
 * node --import tsx tools/lighting/check.mjs from the project. */
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {WebGPUShaderProcessorGLSL} from '@babylonjs/core/Engines/WebGPU/webgpuShaderProcessorsGLSL.js'
import {WebGPUShaderProcessingContext} from '@babylonjs/core/Engines/WebGPU/webgpuShaderProcessingContext.js'
import {Process,Initialize,Finalize} from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import * as S from '../../src/render/shaders.ts'
globalThis.location={protocol:'file:'}
const {studyStone}=await import('./variants.ts')

// Exercise the same Babylon preprocessor and bundled GLSLang WebAssembly
// as the WebGPU backend, without opening a browser or a graphics device.
Object.assign(globalThis,{window:{},document:{},GPUShaderStage:{VERTEX:1,FRAGMENT:2,COMPUTE:4}})
await import('../../public/gpu/glslang.js')
const compiler=await globalThis.glslang('data:application/wasm;base64,'+(await readFile('public/gpu/glslang.wasm')).toString('base64'))
// The bundled converter uses CommonJS names inside its Node-specific
// Emscripten loader. Supply them only inside this short-lived checker.
Object.assign(globalThis,{self:globalThis,require:createRequire(import.meta.url),__dirname:process.cwd()})
await import('../../public/gpu/twgsl.js')
const converter=await globalThis.twgsl('data:application/wasm;base64,'+(await readFile('public/gpu/twgsl.wasm')).toString('base64'))
const convert=(code,opts)=>new Promise(resolve=>Process(code,opts,resolve))
const emit=process.argv.includes('--browser-stages'),stages=[]
let count=0
for(const [label,v,f] of [
 ['stone',S.stoneVert,S.stoneFrag],['figures',S.artVert,S.artFrag],['hidden player',S.veilVert,S.veilFrag],
 ['sky',S.skyVert,S.skyFrag],['grass',S.grassVert,S.grassFrag],['solid shadows',S.castSolid,S.castFrag],
 ['actor shadows',S.castMan,S.castFrag],['needles and hides',S.stoneVert,S.leafFrag],['wall depth',S.massVert,S.massFrag],
 ['parallax study',S.stoneVert,studyStone(S.stoneFrag,'pom')],
 ['planar study',S.stoneVert,studyStone(S.stoneFrag,'planar')]
]){
 const near=label==='stone'?['CLOSE_DETAIL']:[]
 if(label==='figures')near.push('FADES')
 const variants=label==='stone'||label==='figures'?[[],['RAIN_RINGS',...near],['RAIN_RINGS','VOLUME_MIST',...near],['MANUAL_SRGB']]:[[]]
 if(label==='stone')for(const kind of ['EARTH','SHALE','MASONRY']){
   for(const q of [[],['RAIN_RINGS','CLOSE_DETAIL'],['RAIN_RINGS','VOLUME_MIST','CLOSE_DETAIL'],['MANUAL_SRGB']])variants.push([...q,kind])
 }
 for(const options of variants){
   const defines=[...options,'SPAN 4.3','IS_NDC_HALF_ZRANGE'].map(x=>'#define '+x)
   const context=new WebGPUShaderProcessingContext(0)
   const opts={defines,indexParameters:{},isFragment:false,shouldUseHighPrecisionShader:true,supportsUniformBuffers:true,
     shadersRepository:'',includesShadersStore:{},processor:new WebGPUShaderProcessorGLSL(),version:'100',platformName:'WEBGPU',
     processingContext:context,isNDCHalfZRange:true,useReverseDepthBuffer:false}
   Initialize(opts)
   const vert=await convert(v,opts)
   opts.isFragment=true
   const frag=await convert(f,opts)
   const {vertexCode,fragmentCode}=Finalize(vert,frag,opts)
   for(const [stage,code] of [['vertex',vertexCode],['fragment',fragmentCode]]){
     const src='#version 450\n'+defines.join('\n')+'\n'+code
     try{
       const binary=compiler.compileGLSL(src,stage)
       assert.ok(binary.length>10)
       const wgsl=converter.convertSpirV2WGSL(binary)
       assert.ok(wgsl.includes('@'+stage),wgsl.slice(0,320))
       if(emit)stages.push({label:[label,...options,stage].join(' '),code:wgsl})
     }catch(e){console.error(label,stage,options);throw e}
     count++
   }
 }
}
export const stageCount=count
if(emit){
 await mkdir('work/lighting',{recursive:true})
 await writeFile('work/lighting/stages.json',JSON.stringify(stages))
}
console.log(count,'shader stages compiled to SPIR-V and translated to WGSL with the bundled toolchain.')
