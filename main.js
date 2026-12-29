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
let win,tray,quitting=false,loaded=false,dragging=false,timer,shrink,desired=0
let pref={width:980,height:760,hideTask:true,opacity:97,desktop:true}
try{Object.assign(pref,JSON.parse(fs.readFileSync(config,'utf8')))}catch{}
function persist(){
 if(!win||win.isDestroyed()||win.isMinimized())return
 Object.assign(pref,win.getBounds())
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
 const after=fit({...before,height:desired||before.height})
 if(Object.keys(after).some(k=>after[k]!==before[k]))win.setBounds(after)
}
function syncWindow(){
 win.setSkipTaskbar(pref.hideTask&&!!tray)
 win.setOpacity(pref.opacity/100)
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
 win=new BrowserWindow({...fit(pref),title,icon:image,show:false,frame:false,transparent:true,backgroundColor:'#00000000',resizable:true,minWidth:760,minHeight:560,maximizable:false,fullscreenable:false,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}})
 win.setMenu(null)
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.on('page-title-updated',e=>e.preventDefault())
 try{
   tray=new Tray(image)
   tray.setToolTip(title)
   tray.on('click',reveal)
   tray.setContextMenu(Menu.buildFromTemplate([
    {label:'달력 열기',click:reveal},{label:'숨기기',click:()=>win.hide()},
    {label:'위치 초기화',click:()=>{win.setBounds(fit({width:980,height:desired||760}));reveal()}},
    {type:'separator'},{label:'종료',click:()=>app.quit()}
   ]))
 }catch{tray=null}
 syncWindow()
 win.on('move',schedule);win.on('resize',schedule)
 win.on('will-resize',()=>{dragging=true;clearTimeout(shrink);shrink=setTimeout(()=>{dragging=false;resize()},400)})
 win.on('resized',()=>{dragging=false;resize()})
 win.on('blur',()=>{if(!quitting)bottom()})
 win.on('close',e=>{persist();if(!quitting&&tray){e.preventDefault();win.hide()}})
 screen.on('display-metrics-changed',resize);screen.on('display-removed',resize)
 win.once('ready-to-show',()=>{loaded=true;resize();win.showInactive();bottom()})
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
ipcMain.on('widget:layout',(e,h,pin)=>{
 if(!from(e)||!Number.isFinite(h))return
 desired=0
 if(win.isAlwaysOnTop()!==!!pin)win.setAlwaysOnTop(!!pin)
 if(loaded)bottom()
})
ipcMain.on('widget:hide',e=>{if(from(e)){if(tray)win.hide();else win.minimize()}})

if(!app.requestSingleInstanceLock())app.quit()
else{
 app.on('second-instance',reveal)
 app.on('before-quit',()=>{quitting=true;persist()})
 app.whenReady().then(setup).catch(e=>{dialog.showErrorBox(title,e.message);app.quit()})
}

if(app.isPackaged&&app.hasSingleInstanceLock())app.whenReady().then(()=>{
 const {autoUpdater:u}=require('electron-updater')
 u.on('error',e=>console.warn(e.message))
 u.on('before-quit-for-update',()=>{quitting=true;persist()})
 u.on('update-downloaded',async()=>{
   const choice=await dialog.showMessageBox({message:'새 버전을 설치할까요?',detail:'설치 시 달력을 다시 시작합니다. 나중에 선택하면 종료 시 설치합니다.',buttons:['지금 설치','나중에'],cancelId:1})
   if(!choice.response){quitting=true;persist();u.quitAndInstall()}
 })
 const check=()=>u.checkForUpdates().catch(e=>console.warn(e.message))
 setTimeout(check,10000)
 setInterval(check,6*3600000)
})
