const fs=require('fs')
for(const n of ['position.exe'])fs.writeFileSync(n,Buffer.from(require('./assets.json')[n],'base64'))
let h=fs.readFileSync('template.html','utf8').replace(/\r\n/g,'\n').replace('__CATALOG__',()=>JSON.stringify(require('./assets.json').icons))
const js=h.split('<script>')[1].split('</script>')[0]
new (require('vm').Script)(js)
const hash=require('crypto').createHash('sha256').update(js).digest('base64')
fs.writeFileSync('calendar.html',h.replace('<title>',`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>`))
const sizes=Object.entries(require('./app-icon.json')).map(([size,data])=>[Number(size),Buffer.from(data,'base64')])
const header=Buffer.alloc(6+16*sizes.length)
header.writeUInt16LE(1,2)
header.writeUInt16LE(sizes.length,4)
let offset=header.length
sizes.forEach(([n,png],i)=>{
 if(png.readUInt32BE(16)!==n||png.readUInt32BE(20)!==n)throw Error('Invalid icon size')
 const k=6+i*16
 header[k]=header[k+1]=n%256
 header.writeUInt16LE(1,k+4)
 header.writeUInt16LE(32,k+6)
 header.writeUInt32LE(png.length,k+8)
 header.writeUInt32LE(offset,k+12)
 offset+=png.length
 if(n===256)fs.writeFileSync('calendar.png',png)
})
fs.writeFileSync('app.ico',Buffer.concat([header,...sizes.map(pair=>pair[1])]))
