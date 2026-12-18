// Dependency-free local preview when the npm registry is unavailable.
const fs=require('node:fs'),ts=require(process.env.TS_PATH||'typescript')
process.chdir('web')
const read=p=>fs.readFileSync(p,'utf8')
fs.mkdirSync('dist',{recursive:true})
const out=ts.transpileModule(read('app.tsx').replace("import React from 'react'","").replace('export async','async'),{
 compilerOptions:{jsx:ts.JsxEmit.React,jsxFactory:'h',jsxFragmentFactory:'Fragment',target:ts.ScriptTarget.ES2022},reportDiagnostics:true,fileName:'app.tsx'})
if(out.diagnostics.length)throw Error(JSON.stringify(out.diagnostics))
fs.writeFileSync('dist/index.html',read('index.html').replace('/main.tsx','/app.js').replace('</head>','<link rel="stylesheet" href="/style.css"></head>'))
fs.copyFileSync('style.css','dist/style.css')
fs.writeFileSync('dist/app.js','const dict={pl:'+read('locales/pl.json')+',en:'+read('locales/en.json')+'};\n'+out.outputText+'\n'+read('../scripts/dom.js'))
