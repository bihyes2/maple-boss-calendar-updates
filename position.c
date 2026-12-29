typedef unsigned short W;
typedef unsigned long long U;
typedef unsigned int D;
extern W *GetCommandLineW(void);
extern void ExitProcess(D);
extern D GetWindowThreadProcessId(U,D*);
extern U GetForegroundWindow(void);
extern int SetWindowPos(U,U,int,int,int,int,D);
extern U GetCurrentProcess(void);
extern int CloseHandle(U);
extern U CreateToolhelp32Snapshot(D,D);
typedef struct{D size,usage,pid;U heap;D module,threads,parent,priority,flags;W exe[260];} Proc;
extern int Process32FirstW(U,Proc*);
extern int Process32NextW(U,Proc*);
extern D GetCurrentProcessId(void);
static D parent(void){
 U s=CreateToolhelp32Snapshot(2,0);Proc p={.size=sizeof(Proc)};
 D me=GetCurrentProcessId(),result=0;
 for(int ok=Process32FirstW(s,&p);ok;ok=Process32NextW(s,&p))if(p.pid==me){result=p.parent;break;}
 CloseHandle(s);return result;
}
static U number(W**s){U v=0;while(**s==' ')(*s)++;while(**s>='0'&&**s<='9')v=v*10+*(*s)++-'0';return v;}
void start(void){
 W *p=GetCommandLineW();int quoted=0;
 while(*p){if(*p=='"')quoted=!quoted;else if(!quoted&&*p==' ')break;p++;}
 U h=number(&p),pid=number(&p);D actual=0;
 if(h&&pid&&GetWindowThreadProcessId(h,&actual)&&actual==pid&&pid==parent()&&GetForegroundWindow()!=h)
 SetWindowPos(h,1,0,0,0,0,19);
 ExitProcess(0);
}
