import {build} from 'esbuild'
import fs from 'node:fs'
const b=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',platform:'browser',target:'es2021',minify:true,legalComments:'none',write:false,charset:'utf8'})
const read=p=>fs.readFileSync(p,'utf8')
const title=process.argv[2]||'PineconeBay.html'
const textures=Object.fromEntries(['canopy','bark','loam','moss','dunes','sand'].map(k=>[k,'data:image/jpeg;base64,'+fs.readFileSync('assets/'+k+'.jpg').toString('base64')]))
const thumbs=Object.fromEntries(fs.readdirSync('assets/thumbs').filter(n=>n.endsWith('.png')).sort().map(n=>[n.slice(0,-4),'data:image/png;base64,'+fs.readFileSync('assets/thumbs/'+n).toString('base64')]))
if(Object.keys(thumbs).length!==39)throw new Error('Build the vehicle thumbnails with node render-thumbs.mjs first.')
const content=read('index.html').replace('/*STYLE*/',()=>read('src/ui.css')).replace('/*GAME*/',()=>'const GAME_ASSETS='+JSON.stringify(textures)+';const THUMBNAILS='+JSON.stringify(thumbs)+';'+b.outputFiles[0].text.replaceAll('</script','<\\/script')).replace('<head><meta charset="UTF-8">',()=>'<head><meta charset="UTF-8">\n<!-- Built with Three.js r160\n'+read('node_modules/three/LICENSE')+'\n-->')
fs.writeFileSync(title,content)
console.log(title,fs.statSync(title).size,'bytes')
