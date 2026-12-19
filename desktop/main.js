const {app,BrowserWindow,session}=require('electron');
app.whenReady().then(()=>{
  session.defaultSession.setPermissionRequestHandler((w,p,cb)=>cb(true));
  session.defaultSession.setPermissionCheckHandler(()=>true);
  const win=new BrowserWindow({width:1000,height:780,backgroundColor:'#04060c',autoHideMenuBar:true});
  win.loadFile('index.html');
});
app.on('window-all-closed',()=>app.quit());
