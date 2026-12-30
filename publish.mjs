import {copyFileSync, readdirSync, mkdirSync, writeFileSync, unlinkSync} from 'node:fs'
import {join} from 'node:path'
// Publish only Vite output to the Pages root. Keep source and local files intact.
const assets=readdirSync('dist/assets')
mkdirSync('assets',{recursive:true})
for(const file of assets)copyFileSync(join('dist/assets',file),join('assets',file))
for(const file of readdirSync('dist',{withFileTypes:true})){
 if(file.isFile())copyFileSync(join('dist',file.name),file.name)
}
writeFileSync('.nojekyll','')
for(const file of readdirSync('assets')){
 if(/^(index|main|ocean)-[a-zA-Z0-9_-]{8}\.(js|css)$/.test(file)&&!assets.includes(file))unlinkSync(join('assets',file))
}

