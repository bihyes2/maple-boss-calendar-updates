const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('widget',{
 settings:p=>ipcRenderer.invoke('widget:settings',p),
 layout:(height,top)=>ipcRenderer.send('widget:layout',height,top),
 hide:()=>ipcRenderer.send('widget:hide'),
 notify:msg=>ipcRenderer.send('widget:notify',msg)
})
