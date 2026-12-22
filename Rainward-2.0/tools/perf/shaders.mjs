/** Headless CPU checks. No browser or GPU access. Run with
 * node --import tsx tools/lighting/check.mjs from the project. */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {WebGPUShaderProcessorGLSL} from '@babylonjs/core/Engines/WebGPU/webgpuShaderProcessorsGLSL.js'
import {WebGPUShaderProcessingContext} from '@babylonjs/core/Engines/WebGPU/webgpuShaderProcessingContext.js'
import {Process,Initialize,Finalize} from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
globalThis.location={protocol:'file:'}
const source=async (name,ids)=>{
 const file=await readFile('src/render/'+name+'.ts','utf8')
 return [name,...ids.map(id=>{
  const a=file.indexOf('const '+id+'=`')
  assert.ok(a>=0,'Shader missing '+id)
  return file.slice(a+('const '+id+'=`').length).split('`')[0]
 })]
}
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
let count=0
for(const [label,v,f] of [await source('standards',['vertexSource','fragmentSource']),await source('weather',['vert','frag'])]){
 for(const options of [['INSTANCES','THIN_INSTANCES']]){
   const defines=[...options,'IS_NDC_HALF_ZRANGE'].map(x=>'#define '+x)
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
       if(process.argv.includes('--dump'))console.log(label,stage,wgsl.slice(0,2200))
       assert.ok(wgsl.includes('@'+stage),wgsl.slice(0,320))
     }catch(e){console.error(label,stage,options);throw e}
     count++
   }
 }
}
console.log(count,'shader stages compiled to SPIR-V and translated to WGSL with the bundled toolchain.')
