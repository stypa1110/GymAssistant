package pl.gymassistant.mobile

import android.app.Application
import android.os.Bundle
import android.util.AtomicFile
import android.net.Uri
import android.widget.Toast
import androidx.activity.*
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.*
import java.io.File
import java.time.*
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.*
import org.json.JSONArray

class MainActivity:ComponentActivity(){
    private val vm:Gym by viewModels()
    override fun onCreate(savedInstanceState:Bundle?){
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { App(vm) }
    }
}

class Gym(val app:Application):AndroidViewModel(app){
    val catalog=Obj(app.assets.open("catalog.json").bufferedReader().use{it.readText()})
    private val file=AtomicFile(File(app.filesDir,"gym.json"))
    private val backup=AtomicFile(File(app.filesDir,"previous.json"))
    var data by mutableStateOf(emptyData())
    var index by mutableIntStateOf(0)
    var tab by mutableIntStateOf(0)
    var date by mutableStateOf(LocalDate.now())
    var busy by mutableStateOf(false)
    var imported by mutableStateOf<Obj?>(null)
    var editor by mutableStateOf<Editor?>(null)
    var confirm by mutableStateOf<Pair<String,()->Unit>?>(null)
    var damaged by mutableStateOf(false)
    val person get()=data.rows("People").getOrNull(index)
    val en get()=data.str("Language")=="en" || (data.str("Language")=="auto" && Locale.getDefault().language!="pl")
    val locale get()=if(en)Locale.ENGLISH else Locale.forLanguageTag("pl")
    fun t(pl:String,eng:String)=if(en)eng else pl
    fun label(raw:String)=if(raw.startsWith("@"))catalog.getJSONObject(t("pl","en")).optString(raw.drop(1),raw.drop(1)) else raw.removePrefix("~")
    fun name(o:Obj)=label(o.str("Name"))
    fun muscles(ids:List<String>)=person?.rows("Muscles").orEmpty().filter{it.str("Id") in ids}.joinToString(" · "){name(it)}
    fun fmt(d:LocalDate,pattern:String="d MMM yyyy")=d.format(DateTimeFormatter.ofPattern(pattern,locale))
    fun message(s:String){ Toast.makeText(app,s,Toast.LENGTH_LONG).show() }
    fun task(block:suspend ()->Unit){
        if(busy)return
        busy=true
        viewModelScope.launch {
            try{block()}catch(e:Exception){message(t("Operacja nie powiodła się. Sprawdź dane i dostęp do pliku.","Operation failed. Check data and file access."))}
            finally{busy=false}
        }
    }
    init {
        index=app.getSharedPreferences("prefs",0).getInt("user",0)
        if(file.baseFile.exists() || File(file.baseFile.path+".bak").exists())task {
            damaged=true
            data=withContext(Dispatchers.IO){validate(Obj(String(file.readFully(),Charsets.UTF_8)))}
            if(person==null)index=0
            damaged=false
        }
    }
    fun select(i:Int){
        index=i
        app.getSharedPreferences("prefs",0).edit().putInt("user",i).apply()
        tab=0
    }
    private fun write(dest:AtomicFile,bytes:ByteArray){
        val stream=dest.startWrite()
        try{stream.write(bytes);dest.finishWrite(stream)} catch(e:Exception){dest.failWrite(stream);throw e}
    }
    fun save(next:Obj,after:()->Unit={}){
        task{
            withContext(Dispatchers.IO){
                val bytes=validate(next).toString().toByteArray()
                if(!damaged && file.baseFile.exists())write(backup,file.readFully())
                write(file,bytes)
            }
            data=next
            damaged=false
            editor=null
            after()
        }
    }
    fun update(block:(Obj)->Unit){
        val next=data.copyJson()
        block(next.rows("People")[index])
        save(next)
    }
    fun read(uri:Uri?)=task{
        imported=withContext(Dispatchers.IO){
            val bytes=if(uri==null)backup.readFully() else requireNotNull(app.contentResolver.openInputStream(uri)).use { input ->
                val out=java.io.ByteArrayOutputStream()
                val buf=ByteArray(8192)
                while(true){val n=input.read(buf);if(n<0)break;require(out.size()+n<=32*1024*1024);out.write(buf,0,n)}
                out.toByteArray()
            }
            validate(Obj(String(bytes,Charsets.UTF_8).removePrefix("\uFEFF")))
        }
    }
    fun export(uri:Uri)=task{
        withContext(Dispatchers.IO){requireNotNull(app.contentResolver.openOutputStream(uri,"wt")).use{it.write(data.toString().toByteArray())}}
        message(t("Zapisano kopię","Backup saved"))
    }
}
class Editor(val kind:String,val row:Obj,val i:Int=-1){
    var draft:Obj?=null
    var revision by mutableIntStateOf(0)
    var until by mutableLongStateOf(0)
}
val lime=Color(0xFFC1F66D)
val ink=Color(0xFF101A20)
val aqua=Color(0xFF66DECD)
val soft=RoundedCornerShape(22.dp)
val colors:ColorScheme @Composable get()=MaterialTheme.colorScheme
@Composable fun Title(s:String){Text(s,fontWeight=FontWeight.Bold,fontSize=20.sp,letterSpacing=(-0.5).sp)}
@Composable fun Hint(s:String){Text(s,color=colors.onSurfaceVariant,fontSize=13.sp,lineHeight=18.sp)}
@Composable fun Panel(body:@Composable ColumnScope.()->Unit){
    Surface(shape=soft,color=colors.surface,modifier=Modifier.fillMaxWidth()){
        Column(Modifier.padding(17.dp),verticalArrangement=Arrangement.spacedBy(10.dp),content=body)
    }
}
@Composable fun Action(label:String,enabled:Boolean=true,go:()->Unit){
    Button(onClick=go,enabled=enabled,shape=RoundedCornerShape(16.dp),modifier=Modifier.fillMaxWidth().heightIn(min=52.dp)){
        Text(label,fontWeight=FontWeight.Bold,fontSize=16.sp)
    }
}
@Composable fun Line(title:String,sub:String="",icon:ImageVector=Icons.Default.KeyboardArrowRight,go:()->Unit){
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable(onClick=go).heightIn(min=52.dp).padding(5.dp),verticalAlignment=Alignment.CenterVertically){
        Column(Modifier.weight(1f)){Text(title,fontWeight=FontWeight.SemiBold);if(sub.isNotBlank())Hint(sub)}
        Icon(icon,null,tint=colors.primary)
    }
}
@Composable fun Ask(title:String,g:Gym,close:()->Unit,accept:()->Unit){
    AlertDialog(onDismissRequest=close,title={Text(title)},confirmButton={TextButton(onClick=accept){Text(g.t("Potwierdź","Confirm"))}},
        dismissButton={TextButton(onClick=close){Text(g.t("Anuluj","Cancel"))}})
}
@Composable fun App(g:Gym){
    val dark=when(g.data.str("Theme")){"light"->false;"auto"->isSystemInDarkTheme();else->true}
    val scheme=if(dark) darkColorScheme(primary=lime,onPrimary=ink,background=Color(0xFF0B1118),surface=Color(0xFF15202B),
        surfaceContainer=Color(0xFF15202B),onSurfaceVariant=Color(0xFFADBDC9),secondaryContainer=Color(0xFF304338),onSecondaryContainer=lime)
    else lightColorScheme(primary=Color(0xFF28644A),background=Color(0xFFF0F4F5),surface=Color.White,secondaryContainer=Color(0xFFCCF5DC))
    val input=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){it?.let{u->g.read(u)}}
    val output=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")){it?.let{u->g.export(u)}}
    val load={input.launch(arrayOf("application/json","text/plain","application/octet-stream"))}
    val tabs=listOf(g.t("Dzisiaj","Today"),g.t("Plany","Plans"),g.t("Dziennik","Log"),g.t("Postępy","Trends"),g.t("Profil","Profile"))
    val icons=listOf(Icons.Default.Home,Icons.Default.List,Icons.Default.DateRange,Icons.Default.Star,Icons.Default.Person)
    MaterialTheme(colorScheme=scheme){
        val p=g.person
        val edit=g.editor
        BackHandler(edit==null && g.tab!=0){g.tab=0}
        Scaffold(bottomBar={
            if(p!=null && edit==null) NavigationBar(containerColor=colors.surface){
                tabs.forEachIndexed{i,title->NavigationBarItem(selected=g.tab==i,onClick={g.tab=i;if(i==0)g.date=LocalDate.now()},
                    icon={Icon(icons[i],null)},label={Text(title,maxLines=1,fontSize=11.sp)})}
            }
        }) { inset->
            Box(Modifier.fillMaxSize().padding(inset).imePadding(),contentAlignment=Alignment.TopCenter){
                if(edit!=null)key(edit){EditorScreen(g,edit)}
                else key(g.tab,g.index){
                    Column(Modifier.widthIn(max=640.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(18.dp),
                        verticalArrangement=Arrangement.spacedBy(14.dp)){
                        Row(verticalAlignment=Alignment.CenterVertically){
                            Column(Modifier.weight(1f)){
                                Text("GYM  /  ASSISTANT",color=colors.primary,letterSpacing=2.sp,fontSize=11.sp,fontWeight=FontWeight.Black)
                                Text(if(p==null)g.t("Zaczynamy","Get started") else tabs[g.tab],fontSize=31.sp,fontWeight=FontWeight.Bold,letterSpacing=(-1).sp)
                            }
                            if(p!=null)Surface(onClick={g.tab=4},shape=CircleShape,color=colors.secondaryContainer,modifier=Modifier.size(48.dp)){
                                Box(contentAlignment=Alignment.Center){Title(p.str("Name").take(2).uppercase())}
                            }
                        }
                        if(p==null || g.tab==4)ProfileScreen(g,load,{output.launch("gym.json")})
                        else when(g.tab){
                            0,2->Dashboard(g,p)
                            1->Plans(g,p)
                            3->Progress(g,p)
                        }
                        Spacer(Modifier.height(20.dp))
                    }
                }
                if(g.busy)Surface(Modifier.fillMaxSize().clickable{},color=Color.Black.copy(alpha=.35f)){
                    Box(contentAlignment=Alignment.Center){CircularProgressIndicator()}
                }
            }
        }
        g.confirm?.let{(s,f)->Ask(s,g,{g.confirm=null}){g.confirm=null;f()}}
        g.imported?.let{d->Ask(g.t("Zastąpić wszystkie profile? Liczba profili w kopii: ","Replace all profiles? Profiles in backup: ")+d.rows("People").size,g,{g.imported=null}){
            g.imported=null;g.save(d){g.select(0)}
        }}
    }
}
