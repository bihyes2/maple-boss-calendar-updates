'use strict'
const {app,BrowserWindow,Tray,Menu,screen,ipcMain,dialog,shell,nativeImage}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const {execFile}=require('node:child_process')
const title='보스 일정 캘린더'
app.setName(title)
fs.mkdirSync(path.join(app.getPath('appData'),'MapleBossWidget'),{recursive:true})
app.setPath('userData',path.join(app.getPath('appData'),'MapleBossWidget'))
app.setAppUserModelId('com.bihyes.bosswidget')
const config=path.join(app.getPath('userData'),'widget.json')
let win,tray,quitting=false,loaded=false,dragging=false,timer,shrink,desired=0,viewWeek=null
let pref={width:980,height:760,hideTask:true,opacity:97,desktop:true}
try{Object.assign(pref,JSON.parse(fs.readFileSync(config,'utf8')))}catch{}
function persist(){
 if(!win||win.isDestroyed()||win.isMinimized())return
 Object.assign(pref,win.getBounds())
 if(viewWeek!==null)pref[viewWeek?'weekHeight':'monthHeight']=pref.height
 try{fs.mkdirSync(path.dirname(config),{recursive:true});fs.writeFileSync(config+'.tmp',JSON.stringify(pref));fs.renameSync(config+'.tmp',config)}catch{}
}
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
function fit(bounds){
 const saved=Number.isInteger(bounds.x)&&Number.isInteger(bounds.y)
 const area=(saved?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay()).workArea
 const width=clamp(bounds.width,760,area.width),height=clamp(bounds.height,560,area.height)
 const x=clamp(saved?bounds.x:area.x+area.width-width-24,area.x,area.x+area.width-width)
 const y=clamp(saved?bounds.y:area.y+22,area.y,area.y+area.height-height)
 return {x,y,width,height}
}
function bottom(){
 if(!pref.desktop||!win||!win.isVisible()||win.isAlwaysOnTop()||win.isFocused())return
 const handle=win.getNativeWindowHandle().readBigUInt64LE().toString()
 execFile(path.join(process.resourcesPath,'position.exe'),[handle,String(process.pid)],{windowsHide:true},()=>{})
}
function reveal(){
 if(!win||win.isDestroyed())return
 if(win.isMinimized())win.restore()
 win.setBounds(fit(win.getBounds()))
 win.show();win.focus()
}
function schedule(){
 clearTimeout(timer);timer=setTimeout(persist,300)
}
function resize(){
 if(!win||win.isDestroyed()||win.isMinimized()||dragging)return
 const before=win.getBounds()
 const area=screen.getDisplayMatching(before).workArea
 const height=clamp(desired||before.height,560,area.height)
 const width=clamp(before.width,760,area.width)
 const after=fit({width,height,x:before.x+before.width-width,y:before.y+before.height-height})
 desired=0
 if(Object.keys(after).some(k=>after[k]!==before[k]))win.setBounds(after)
}
function roundWindow(){
 if(process.platform!=='win32'||!win||win.isDestroyed()||win.isMinimized())return
 const [width,height]=win.getSize()
 if(width<40||height<40)return
 const r=18,rects=[{x:0,y:r,width,height:height-2*r}]
 for(let y=0;y<r;y++){
   const x=Math.round(r-Math.sqrt(r*r-(r-y-.5)**2))
   const band={x,y,width:width-2*x,height:1}
   rects.push(band,{...band,y:height-1-y})
 }
 win.setShape(rects)
}
function syncWindow(){
 win.setSkipTaskbar(pref.hideTask&&!!tray)
 win.setOpacity(pref.opacity/100)
 roundWindow()
}
function settings(){
 return {...pref,startup:app.getLoginItemSettings({path:process.execPath}).openAtLogin}
}
function migrateDesktop(){
 if(process.platform!=='win32'||!app.isPackaged)return
 const desktop=app.getPath('desktop'),current=path.join(desktop,title+'.lnk')
 const old=path.join(desktop,'Maple Boss Calendar.lnk')
 const oldExe=path.join(path.dirname(process.execPath),'Maple Boss Calendar.exe')
 const icon=path.join(process.resourcesPath,'calendar-124.ico')
 const equal=(a,b)=>path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase()
 function ours(file){
   if(!fs.existsSync(file))return false
   const link=shell.readShortcutLink(file)
   return equal(link.target,oldExe)||equal(link.target,process.execPath)
 }
 if(app.getLoginItemSettings({path:oldExe}).openAtLogin){
   app.setLoginItemSettings({openAtLogin:true,path:process.execPath})
 }
 if(!fs.existsSync(icon))return
 const previous=ours(old)
 if(fs.existsSync(current)){
   if(!ours(current))return
   const link=shell.readShortcutLink(current)
   if(link.icon&&equal(link.icon,icon)&&equal(link.target,process.execPath)&&!previous)return
 }else if(!previous)return
 const ok=shell.writeShortcutLink(current,fs.existsSync(current)?'update':'create',{
   target:process.execPath,cwd:path.dirname(process.execPath),icon,iconIndex:0,
   description:title+' · X @S2_Bihye',appUserModelId:'com.bihyes.bosswidget'
 })
 if(ok&&previous&&ours(current)&&ours(old))shell.trashItem(old).catch(console.warn)
}
function setup(){
 try{migrateDesktop()}catch(e){console.warn(e.message)}
 const image=nativeImage.createFromPath(path.join(__dirname,'calendar.png'))
 win=new BrowserWindow({...fit(pref),title,icon:image,show:false,frame:false,hasShadow:false,transparent:true,backgroundColor:'#00000000',resizable:true,minWidth:760,minHeight:560,maximizable:false,fullscreenable:false,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}})
 win.setMenu(null)
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.on('page-title-updated',e=>e.preventDefault())
 try{
   tray=new Tray(image)
   tray.setToolTip(title)
   tray.on('click',openCalendar)
   tray.setContextMenu(Menu.buildFromTemplate([
    {label:'달력 열기',click:openCalendar},{label:'업데이트 확인',click:()=>{reveal();checkUpdate('manual')}},{label:'숨기기',click:()=>win.hide()},
    {label:'위치 초기화',click:()=>{win.setBounds(fit({width:980,height:desired||760}));reveal()}},
    {type:'separator'},{label:'종료',click:()=>app.quit()}
   ]))
 }catch{tray=null}
 syncWindow()
 win.on('move',schedule);win.on('resize',()=>{roundWindow();schedule()})
 win.on('show',roundWindow);win.on('restore',roundWindow)
 screen.on('display-metrics-changed',roundWindow)
 win.on('will-resize',()=>{dragging=true;clearTimeout(shrink);shrink=setTimeout(()=>{dragging=false;resize()},400)})
 win.on('resized',()=>{dragging=false;resize()})
 win.on('blur',()=>{if(!quitting)bottom()})
 win.on('close',e=>{persist();if(!quitting&&tray){e.preventDefault();win.hide()}})
 screen.on('display-metrics-changed',resize);screen.on('display-removed',resize)
 win.once('ready-to-show',()=>{loaded=true;resize();roundWindow();win.showInactive();bottom();setTimeout(()=>checkUpdate('open'),1200)})
 win.loadFile(path.join(__dirname,'calendar.html')).catch(err=>{dialog.showErrorBox(title,err.message);app.quit()})
}
function from(e){return win&&!win.isDestroyed()&&e.senderFrame===win.webContents.mainFrame}
ipcMain.handle('widget:settings',(e,patch)=>{
 if(!from(e))return
 if(patch){
   if(typeof patch.startup==='boolean')app.setLoginItemSettings({openAtLogin:patch.startup,path:process.execPath})
   for(const k of ['hideTask','desktop'])if(typeof patch[k]==='boolean')pref[k]=patch[k]
   if(Number.isFinite(patch.opacity))pref.opacity=clamp(patch.opacity,45,100)
   syncWindow();persist();bottom()
 }
 return settings()
})
ipcMain.on('widget:layout',(e,weekly,pin)=>{
 if(!from(e)||typeof weekly!=='boolean')return
 if(viewWeek!==weekly){
   const current=win.getBounds().height
   if(viewWeek!==null)pref[viewWeek?'weekHeight':'monthHeight']=current
   const target=pref[weekly?'weekHeight':'monthHeight']
   desired=Number.isInteger(target)?target:weekly?560:Math.max(current,viewWeek===null?current:760)
   viewWeek=weekly
   if(loaded)resize()
 }
 if(win.isAlwaysOnTop()!==!!pin)win.setAlwaysOnTop(!!pin)
 if(loaded)bottom()
})
ipcMain.on('widget:close',e=>{if(from(e))app.quit()})

if(!app.requestSingleInstanceLock())app.quit()
else{
 app.on('second-instance',()=>{reveal();checkUpdate('open')})
 app.on('before-quit',()=>{quitting=true;persist()})
 app.whenReady().then(setup).catch(e=>{dialog.showErrorBox(title,e.message);app.quit()})
}


const releases='https://github.com/bihyes2/maple-boss-calendar-updates/releases/latest/download/'
let updater,busy=false,readyVersion='',lastOpen=0,manual=false
function openCalendar(){reveal();checkUpdate('open')}
function updateLabel(label){
 if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('widget:update-status',label)
}
async function ask(message,detail,buttons){
 const options={title:title+' · 업데이트',message,detail,buttons,cancelId:buttons.length-1,defaultId:0,noLink:true}
 return (await (win&&!win.isDestroyed()&&win.isVisible()?dialog.showMessageBox(win,options):dialog.showMessageBox(options))).response
}
function getUpdater(){
 if(updater)return updater
 const u=require('electron-updater').autoUpdater
 u.autoDownload=false
 u.autoInstallOnAppQuit=false
 u.disableDifferentialDownload=true
 u.setFeedURL({provider:'generic',url:releases,useMultipleRangeRequest:false})
 u.on('error',e=>console.warn(e.message))
 u.on('download-progress',p=>updateLabel('다운로드 '+Math.floor(p.percent)+'%'))
 u.on('before-quit-for-update',()=>{quitting=true;persist()})
 updater=u
 return u
}
async function checkUpdate(source){
 if(!app.isPackaged||!loaded||quitting)return
 if(source==='manual')manual=true
 if(busy)return
 if(source==='open'&&Date.now()-lastOpen<5000)return
 busy=true;lastOpen=Date.now()
 let retry=false
 const current=app.getVersion()
 try{
   const u=getUpdater()
   if(!readyVersion){
     updateLabel('확인 중…')
     const result=await u.checkForUpdates()
     if(!result)throw Error('업데이트 정보를 받지 못했습니다.')
     if(!result.isUpdateAvailable){
       if(manual)await ask('최신 버전입니다.','현재 버전 v'+current,['확인'])
       return
     }
     const latest=result.updateInfo.version
     updateLabel('업데이트하기')
     const choice=await ask('새 버전이 있어요.','현재 v'+current+' → 최신 v'+latest+'\n설치가 끝나면 달력이 다시 열립니다.',['업데이트하기','나중에'])
     if(choice!==0)return
     updateLabel('다운로드 중…')
     await u.downloadUpdate()
     readyVersion=latest
   }
   if(await ask('업데이트를 설치할까요?','v'+readyVersion+' 다운로드 완료 · 편집 중인 일정은 먼저 저장해 주세요.',['설치 후 다시 시작','나중에'])===0){
     persist();quitting=true;u.quitAndInstall(false,true)
   }
 }catch(e){
   quitting=false
   if(source!=='timer'||manual){
     const choice=await ask('업데이트를 완료하지 못했어요.','현재 v'+current+' · '+String(e.message).split('\n')[0].split('?')[0].slice(0,140),['다시 시도','설치 파일 받기','닫기'])
     if(choice===0)retry=true
     if(choice===1)await shell.openExternal(releases+'BossCalendarSetup.exe').catch(()=>dialog.showErrorBox(title,'GitHub Releases에서 BossCalendarSetup.exe를 받아 주세요.'))
   }
 }finally{
   busy=false;manual=false;updateLabel(readyVersion?'설치하기':'업데이트 확인')
   if(retry)setTimeout(()=>checkUpdate('manual'),100)
 }
}
ipcMain.on('widget:update',e=>{if(from(e))checkUpdate('manual')})
if(app.isPackaged&&app.hasSingleInstanceLock())setInterval(()=>checkUpdate('timer'),6*3600000)
