const fs=require('fs')
for(const n of ['position.exe','calendar.png'])fs.writeFileSync(n,Buffer.from(require('./assets.json')[n],'base64'))
let h=fs.readFileSync('template.html','utf8').replace(/\r\n/g,'\n').replace('__CATALOG__',()=>JSON.stringify(require('./assets.json').icons))
const js=h.split('<script>')[1].split('</script>')[0]
new (require('vm').Script)(js)
const hash=require('crypto').createHash('sha256').update(js).digest('base64')
fs.writeFileSync('calendar.html',h.replace('<title>',`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>`))