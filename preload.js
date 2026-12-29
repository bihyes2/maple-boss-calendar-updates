const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('widget',{
 checkUpdate:()=>ipcRenderer.send('widget:update'),
 onUpdateStatus:fn=>ipcRenderer.on('widget:update-status',(_,label)=>fn(label)),
 settings:p=>ipcRenderer.invoke('widget:settings',p),
 layout:(weekly,top)=>ipcRenderer.send('widget:layout',weekly,top),
 closeApp:()=>ipcRenderer.send('widget:close'),
})
