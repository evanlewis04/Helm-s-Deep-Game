import assert from 'node:assert/strict'
import test from 'node:test'
import {chip} from '../src/ui/chip'
test('the options name the graphics chip in plain words and know the small ones',()=>{
 const cases:[string,string,boolean][]=[
  ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)','Intel Iris Xe Graphics',true],
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU (0x000025A2) Direct3D11 vs_5_0 ps_5_0, D3D11)','NVIDIA GeForce RTX 3050',false],
  ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)','AMD Radeon Graphics',true],
  ['ANGLE (AMD, AMD Radeon RX 6700 XT (0x000073DF) Direct3D11 vs_5_0 ps_5_0, D3D11)','AMD Radeon RX 6700 XT',false],
  ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11 vs_5_0 ps_5_0, D3D11)','Intel Arc A770 Graphics',false],
  ['intel','Intel',true],['nvidia','NVIDIA',false],['WebGPU adapter','WebGPU adapter',false],['','',false]]
 for(const [raw,name,shared] of cases)assert.deepEqual(chip(raw),{name,shared},raw)
})
